import { css, html, LitElement } from 'lit';
import { ContextConsumer, GW_TEXT_INPUT_CONTEXT, GwLocalizeController, GwObserveController, State } from '@gewrit/core';
import type { GwTextInputApi, GwTextInputContext } from '@gewrit/core';

/**
 * The editor engine for plain text. It publishes itself as the active editor (`GW_TEXT_INPUT_CONTEXT`) and takes the focus.
 *
 * Edits made through the editor API go through `execCommand('insertText')`, so that the browser's undo and redo keep
 * working.
 */
export class GwTextareaEngineElement extends LitElement {
	static override styles = css`
		:host {
			flex: 1;
			min-width: 0;
			display: flex;
			/* The probe of #reveal() is placed from here. */
			position: relative;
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
		revealSelection: () => this.#reveal(this.#textarea.selectionStart),
		replaceSelection: (text) => this.#insert(text),
		focus: () => this.#textarea.focus(),
		element: this,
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

	/**
	 * Scroll to the line of `position`, if it is out of view: a browser does not, for a selection that a script made. A
	 * copy of the textarea with the text up to there tells where the line is, and then marks the place for the scroll of
	 * what is around the editor.
	 */
	#reveal(position: number): void {
		const area = this.#textarea;
		const probe = area.cloneNode() as HTMLTextAreaElement;
		probe.value = area.value.slice(0, position);
		probe.style.cssText = `position: absolute; visibility: hidden; overflow: hidden; field-sizing: fixed; height: 0; min-height: 0; padding-bottom: 0; width: ${area.clientWidth}px`;
		area.after(probe);
		const line = parseFloat(getComputedStyle(area).lineHeight);
		const top = probe.scrollHeight - line;
		if (top < area.scrollTop || top + line > area.scrollTop + area.clientHeight) {
			area.scrollTop = top - area.clientHeight / 2;
		}
		probe.value = '';
		probe.style.padding = '0';
		probe.style.height = `${line}px`;
		probe.style.top = `${area.offsetTop + top - area.scrollTop}px`;
		probe.scrollIntoView({ block: 'nearest' });
		probe.remove();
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
		></textarea>`;
	}
}

customElements.define('gw-textarea-engine', GwTextareaEngineElement);

declare global {
	interface HTMLElementTagNameMap {
		'gw-textarea-engine': GwTextareaEngineElement;
	}
}
