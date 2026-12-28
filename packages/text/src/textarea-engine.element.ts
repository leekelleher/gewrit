import { css, html, LitElement } from 'lit';
import { ContextConsumer, GW_TEXT_INPUT_CONTEXT, GwLocalizeController, GwObserveController, State } from '@gewrit/core';
import type { GwTextInputApi, GwTextInputContext } from '@gewrit/core';

/** Keys that do not enter edit mode: Tab moves the focus, and the modifiers come before a shortcut. */
const NEUTRAL_KEYS = new Set(['Tab', 'Shift', 'Control', 'Alt', 'Meta']);

/**
 * The editor engine for plain text. It publishes itself as the active editor (`GW_TEXT_INPUT_CONTEXT`) and takes the focus.
 *
 * Edits made through the editor API go through `execCommand('insertText')`, so that the browser's undo and redo keep
 * working. Escape leaves edit mode and any other key (not Tab or a modifier) or a click enters it again (see `GwTextInputApi.editing`).
 */
export class GwTextareaEngineElement extends LitElement {
	static override styles = css`
		:host {
			flex: 1;
			min-width: 0;
			display: flex;
		}

		textarea {
			flex: 1;
			min-width: 0;
			box-sizing: border-box;
			/* Centres the text on a wide window. */
			padding: 0 max(2em, calc(50% - 37em)) 2em;
			border: 0;
			outline: 0;
			resize: none;
			color: inherit;
			background: transparent;
			font: inherit;
			line-height: 1.5;
			tab-size: 2;
			scrollbar-width: thin;
			/* Inside a workspace that sets these, the textarea grows with its text, and the workspace scrolls. */
			field-sizing: var(--gw-editor-engine-field-sizing, fixed);
			min-height: var(--gw-editor-engine-min-height, 0);
		}
	`;

	readonly #localize = new GwLocalizeController(this);
	readonly #text = new State('');
	#textarea!: HTMLTextAreaElement;
	readonly #editing = new State(true);
	#holder?: GwTextInputContext;
	readonly #readOnly = new GwObserveController<boolean>(this);

	readonly #api: GwTextInputApi = {
		text: this.#text,
		getText: () => this.#textarea.value,
		setText: (text) => {
			// A new text is not an edit: assigning the value also clears the undo history.
			this.#textarea.value = text;
			this.#textarea.setSelectionRange(0, 0);
			this.#textarea.scrollTop = 0;
			this.#text.set(text);
		},
		getSelection: () => ({ start: this.#textarea.selectionStart, end: this.#textarea.selectionEnd }),
		setSelection: (start, end) => this.#textarea.setSelectionRange(start, end),
		replaceSelection: (text) => this.#insert(text),
		focus: () => this.#textarea.focus(),
		element: this,
		editing: this.#editing,
	};

	constructor() {
		super();
		new ContextConsumer(this, {
			context: GW_TEXT_INPUT_CONTEXT,
			callback: (holder) => {
				this.#holder = holder;
				if (holder.readOnly) this.#readOnly.observe(holder.readOnly);
				this.#publish();
			},
		});
	}

	// The context consumer only reports the holder once, so a reconnected editor publishes itself again here.
	override connectedCallback(): void {
		super.connectedCallback();
		this.#publish();
	}

	override disconnectedCallback(): void {
		super.disconnectedCallback();
		if (this.#holder?.current.get() === this.#api) this.#holder.current.set(undefined);
	}

	protected override firstUpdated(): void {
		this.#textarea = this.renderRoot.querySelector('textarea') as HTMLTextAreaElement;
		this.#publish();
		this.#textarea.focus();
	}

	/** Tell the app that this is the active editor. It needs both the app's holder and the rendered textarea. */
	#publish(): void {
		if (this.#holder && this.#textarea) this.#holder.current.set(this.#api);
	}

	#insert(text: string): void {
		const area = this.#textarea;
		// setRangeText() below would change a read-only textarea.
		if (area.readOnly) return;
		area.focus();
		let done: boolean;
		try {
			done = document.execCommand('insertText', false, text);
		} catch {
			done = false;
		}
		if (!done) {
			// No undo history this time, but the text is right.
			area.setRangeText(text, area.selectionStart, area.selectionEnd, 'end');
			this.#text.set(area.value);
		}
	}

	#onKeydown(event: KeyboardEvent): void {
		if (event.key === 'Escape') this.#editing.set(false);
		// Tab and a modifier on its own (the Shift of Shift+Tab) are not typing.
		else if (!NEUTRAL_KEYS.has(event.key)) this.#editing.set(true);
	}

	override render() {
		return html`<textarea
			name="text"
			?readonly=${this.#readOnly.value}
			aria-label=${this.#localize.term('textarea_label')}
			placeholder=${this.#localize.term('textarea_placeholder')}
			autocorrect="off"
			autocapitalize="off"
			spellcheck="false"
			@input=${(event: Event) => this.#text.set((event.target as HTMLTextAreaElement).value)}
			@keydown=${this.#onKeydown}
			@click=${() => this.#editing.set(true)}
		></textarea>`;
	}
}

customElements.define('gw-textarea-engine', GwTextareaEngineElement);

declare global {
	interface HTMLElementTagNameMap {
		'gw-textarea-engine': GwTextareaEngineElement;
	}
}
