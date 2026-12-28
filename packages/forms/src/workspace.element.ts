import {
	ContextConsumer,
	GW_TEXT_INPUT_CONTEXT,
	GW_EXTENSION_REGISTRY_CONTEXT,
	GwLocalizeController,
	peek,
} from '@gewrit/core';
import type { GwTextInputApi, GwTextInputContext, GwExtensionRegistry, Unsubscribe } from '@gewrit/core';
import { GW_DOCUMENT_CONTEXT } from '@gewrit/documents';
import type { GwDocumentManager, GwDocumentView } from '@gewrit/documents';
import { css, html, LitElement, nothing } from 'lit';
import { repeat } from 'lit/directives/repeat.js';
import './field.element.ts';
import type { GwFormFieldElement } from './field.element.ts';
import { fileName } from './filename.ts';
import { GW_FORMS_CONTEXT } from './forms.context.ts';
import type { GwForms } from './forms.context.ts';
import { readFrontMatter, setBody, setField } from './front-matter.ts';
import type { FrontMatter } from './front-matter.ts';
import type {
	GwContentTypeProperty,
	GwContentTypeManifest,
	GwPropertyEditorElement,
	GwPropertyEditorManifest,
} from './types.ts';
import { contentTypeOf, valueFor } from './values.ts';

/** A field of the form: its element, once its module loaded. */
interface Editor {
	field: GwContentTypeProperty;
	manifest?: GwPropertyEditorManifest;
	element?: GwPropertyEditorElement;
}

/**
 * The form workspace: the fields of the content type, and the body below them. It is a view of the document manager:
 * it shows the text, and writes what the user changes back into it, one field at a time.
 */
export class GwFormWorkspaceElement extends LitElement {
	static override properties = {
		_editors: { state: true },
		_read: { state: true },
		_body: { state: true },
	};

	static override styles = css`
		:host {
			flex: 1;
			min-width: 0;
			display: flex;
		}

		.form {
			flex: 1;
			min-width: 0;
			overflow: auto;
			scrollbar-width: thin;
		}

		.fields {
			display: grid;
			gap: 1rem;
			padding: 1rem max(2em, calc(50% - 37em));
		}

		.body {
			--gw-editor-engine-field-sizing: content;
			--gw-editor-engine-min-height: 12em;
		}

		.fields + .body {
			border-top: 1px solid var(--gw-border);
			padding-top: 1rem;
		}

		pre {
			margin: 0 0 0.25rem;
			white-space: pre-wrap;
		}

		p {
			margin: 0 0 0.25rem;
			color: var(--gw-warning);
			font-size: 0.75rem;
		}
	`;

	declare _editors: Editor[];
	declare _read: FrontMatter;
	/** Is the body shown? It stays while the same text is open, also when the user empties it. */
	declare _body: boolean;

	readonly #localize = new GwLocalizeController(this);
	#documents?: GwDocumentManager;
	#forms?: GwForms;
	#registry?: GwExtensionRegistry;
	#app?: GwTextInputContext;
	#type?: GwContentTypeManifest;
	#text = '';
	#detach?: () => void;
	#stops: Unsubscribe[] = [];
	/** The engine of the body. */
	#engine?: GwTextInputApi;
	#stopEngine?: Unsubscribe;

	readonly #view: GwDocumentView = {
		element: this,
		focus: () => this.#focus(),
		setText: (text, options) => this.#show(text, options?.keep),
		suggestId: () => {
			const pattern = this.#type?.meta.filename;
			return pattern ? fileName(pattern, this._read.values) : '';
		},
	};

	constructor() {
		super();
		this._editors = [];
		this._body = false;
		this._read = { values: {}, raw: {}, body: '' };
		new ContextConsumer(this, {
			context: GW_EXTENSION_REGISTRY_CONTEXT,
			callback: (value) => (this.#registry = value),
		});
		new ContextConsumer(this, { context: GW_TEXT_INPUT_CONTEXT, callback: (value) => (this.#app = value) });
		new ContextConsumer(this, {
			context: GW_FORMS_CONTEXT,
			subscribe: true,
			callback: (value) => (this.#forms = value),
		});
		// Last: it starts the view, which needs the others.
		new ContextConsumer(this, {
			context: GW_DOCUMENT_CONTEXT,
			subscribe: true,
			callback: (value) => {
				this.#documents = value;
				this.#attach();
			},
		});
	}

	override connectedCallback(): void {
		super.connectedCallback();
		this.#attach();
	}

	override disconnectedCallback(): void {
		super.disconnectedCallback();
		for (const stop of this.#stops.splice(0)) stop();
		this.#stopEngine?.();
		// Before the view goes: the manager must not take an input of this form for the editor of the document.
		const active = this.#app?.current.get();
		if (active && this.#fields().some((field) => field.editor.get() === active)) this.#app!.current.set(undefined);
		this.#detach?.();
		this.#detach = undefined;
		this.#engine = undefined;
	}

	#fields(): GwFormFieldElement[] {
		return [...this.renderRoot.querySelectorAll('gw-form-field')];
	}

	#attach(): void {
		const documents = this.#documents;
		if (!documents || !this.isConnected || this.#detach) return;
		this.#detach = documents.attach(this.#view);
		this.#stops = [
			documents.state.subscribe(() => this.#follow()),
			this.#registry!.byType('contentType').subscribe(() => this.#follow()),
		];
		void this.#start();
	}

	/** Make the fields of the content type of the open document. */
	#follow(): void {
		const collection = this.#documents!.state.get().collection;
		const type = contentTypeOf(this.#registry!.byType('contentType').get(), collection);
		if (type === this.#type) return;
		this.#type = type;
		const editors: Editor[] = (type?.meta.properties ?? []).map((field) => ({
			field,
			manifest: this.#registry!.byType('propertyEditor')
				.get()
				.find((candidate) => candidate.alias === field.propertyEditor),
		}));
		this._editors = editors;
		this._body = false;
		this.#read();
		for (const editor of editors) void this.#create(editor);
	}

	async #create(editor: Editor): Promise<void> {
		const { manifest, field } = editor;
		if (!manifest) return;
		try {
			await manifest.element?.();
		} catch (error) {
			console.error(`Could not load the element of extension "${manifest.alias}".`, error);
			return;
		}
		const element = document.createElement(manifest.elementName) as GwPropertyEditorElement;
		element.property = field;
		element.addEventListener('change', () => this.#change(field.key, element.value));
		editor.element = element;
		this.#fill(editor);
		this.requestUpdate();
		// A new document starts in its first field, also one that has no body.
		if (editor === this._editors[0] && this.#documents!.state.get().id === undefined) {
			void this.updateComplete.then(() => element.focus());
		}
	}

	#valueOf({ field, manifest }: Editor): { value: unknown; odd?: true } {
		return valueFor(manifest?.meta?.accepts, field, this._read.values[field.key]);
	}

	#fill(editor: Editor): void {
		if (!editor.element) return;
		const { value } = this.#valueOf(editor);
		// The same value stays, so that the caret does not move.
		if (JSON.stringify(editor.element.value) !== JSON.stringify(value)) editor.element.value = value;
	}

	#show(text: string, keep = false): void {
		this.#text = text;
		this.#read(keep);
		// After the manager is done: what it chose just now ends an earlier "as text".
		queueMicrotask(() => this.#check());
	}

	/** Front matter that cannot be read shows as text, so that the user can repair it. */
	#check(): void {
		if (!this.isConnected || readFrontMatter(this.#text)) return;
		peek(this, { message: '#forms_broken', color: 'warning' });
		this.#forms!.asText.set(true);
	}

	#read(keep = false): void {
		const read = readFrontMatter(this.#text);
		if (!read) return;
		this._read = read;
		this._body = this.#type?.meta.body !== false || read.body !== '';
		for (const editor of this._editors) this.#fill(editor);
		this.#fillEngine(keep);
	}

	#fillEngine(keep: boolean): void {
		const engine = this.#engine;
		const { body } = this._read;
		if (!engine || engine.getText() === body.replace(/\r\n/g, '\n')) return;
		const { start, end } = engine.getSelection();
		engine.setText(body);
		if (keep) engine.setSelection(Math.min(start, body.length), Math.min(end, body.length));
	}

	#write(text: string): void {
		this.#text = text;
		// A field wrote it, so it reads.
		this._read = readFrontMatter(text)!;
		this.#documents!.edit(text);
	}

	#change(key: string, value: unknown): void {
		const next = setField(this.#text, key, value);
		// A change that the text cannot take: the field shows its value again.
		if (next === this.#text) for (const editor of this._editors) this.#fill(editor);
		else this.#write(next);
		this.requestUpdate();
	}

	/** Take the key of an odd value out, so that the field can be filled in. */
	#replace(editor: Editor): void {
		this.#change(editor.field.key, undefined);
		this.#fill(editor);
	}

	/** The body field is there: follow the engine that publishes itself in it. */
	async #start(): Promise<void> {
		await this.updateComplete;
		this.#bindBody();
	}

	protected override updated(): void {
		this.#bindBody();
	}

	#bound?: GwFormFieldElement;

	#bindBody(): void {
		const field = this.renderRoot.querySelector<GwFormFieldElement>('gw-form-field.body') ?? undefined;
		if (field === this.#bound) return;
		this.#bound = field;
		this.#stopEngine?.();
		let stopText: Unsubscribe | undefined;
		const stopHolder = field?.editor.subscribe((engine) => {
			stopText?.();
			this.#engine = engine;
			if (!engine) return;
			this.#fillEngine(false);
			stopText = engine.text.subscribe((body) => this.#write(setBody(this.#text, body)), { immediate: false });
			// A new document starts in its first field. The engine takes the focus just after it publishes itself.
			if (this.#documents!.state.get().id === undefined) queueMicrotask(() => this.#focus());
		});
		this.#stopEngine = () => {
			stopText?.();
			stopHolder?.();
		};
	}

	#focus(): void {
		const first = this._editors.find((editor) => editor.element)?.element;
		if (first && (this.#documents!.state.get().id === undefined || !this.#engine)) first.focus();
		else this.#engine?.focus();
	}

	#renderEditor(editor: Editor) {
		if (editor.manifest && !this.#valueOf(editor).odd) return editor.element ?? nothing;
		const raw = this._read.raw[editor.field.key];
		return html`<div class="odd">
			<p>${this.#localize.term('forms_odd')}</p>
			${
				raw === undefined
					? nothing
					: html`<pre>${raw}</pre>
							<button type="button" @click=${() => this.#replace(editor)}>
								${this.#localize.term('forms_replace')}
							</button>`
			}
		</div>`;
	}

	protected override render() {
		return html`<gw-workspace-layout>
			<div class="form">
				<div class="fields">
					${repeat(
						this._editors,
						(editor) => editor,
						(editor) =>
							html`<gw-form-field .label=${editor.field.label} .app=${this.#app}
								>${this.#renderEditor(editor)}</gw-form-field
							>`,
					)}
				</div>
				${
					this._body
						? html`<gw-form-field class="body" body .app=${this.#app}
								><gw-extension-slot type="editorEngine" single></gw-extension-slot
							></gw-form-field>`
						: nothing
				}
			</div>
		</gw-workspace-layout>`;
	}
}

customElements.define('gw-form-workspace', GwFormWorkspaceElement);

declare global {
	interface HTMLElementTagNameMap {
		'gw-form-workspace': GwFormWorkspaceElement;
		'gw-form-field': GwFormFieldElement;
	}
}
