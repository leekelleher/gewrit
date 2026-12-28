import { ContextProvider, GW_TEXT_INPUT_CONTEXT, State } from '@gewrit/core';
import type { GwTextInputApi, GwTextInputContext, Unsubscribe } from '@gewrit/core';
import { css, html, LitElement, nothing } from 'lit';

/**
 * One row of a form. It gives what is inside it a text input holder of its own, and makes that text input the one of the app
 * while the focus is here: so commands act on the focused input.
 */
export class GwFormFieldElement extends LitElement {
	static override properties = {
		label: { type: String },
		body: { type: Boolean },
		app: { attribute: false },
	};

	static override styles = css`
		:host {
			display: block;
		}

		span {
			display: block;
			margin-bottom: 0.25rem;
			font-size: 0.75rem;
			opacity: 0.7;
		}
	`;

	declare label: string;
	/** The body of the document: Tab and Enter keep the meaning that they have in the editor. */
	declare body: boolean;
	declare app?: GwTextInputContext;

	/** The text input of this field. */
	readonly editor = new State<GwTextInputApi | undefined>(undefined);
	#stop?: Unsubscribe;

	constructor() {
		super();
		this.label = '';
		this.body = false;
		new ContextProvider(this, { context: GW_TEXT_INPUT_CONTEXT, initialValue: { current: this.editor } });
		this.addEventListener('focusin', () => this.app?.current.set(this.editor.get()));
		this.addEventListener('keydown', (event) => this.#keydown(event));
	}

	override connectedCallback(): void {
		super.connectedCallback();
		// An engine can publish itself after it took the focus.
		this.#stop = this.editor.subscribe(
			(editor) => {
				if (this.matches(':focus-within')) this.app?.current.set(editor);
			},
			{ immediate: false },
		);
	}

	override disconnectedCallback(): void {
		super.disconnectedCallback();
		this.#stop?.();
		const own = this.editor.get();
		if (own && this.app?.current.get() === own) this.app.current.set(undefined);
	}

	// In a field, Tab moves on, and Enter in one line is not a new line of Markdown: the keybindings do not get them.
	#keydown(event: KeyboardEvent): void {
		if (this.body) return;
		if (event.key === 'Tab' || (event.key === 'Enter' && event.composedPath()[0] instanceof HTMLInputElement)) {
			event.stopPropagation();
		}
	}

	protected override render() {
		return html`${
				this.label
					? html`<span @click=${() => (this.firstElementChild as HTMLElement | null)?.focus()}>${this.label}</span>`
					: nothing
			}<slot></slot>`;
	}
}

customElements.define('gw-form-field', GwFormFieldElement);
