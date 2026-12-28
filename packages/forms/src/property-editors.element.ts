// The built-in property editors. Each one shows `.value` with the settings of `.property`, and dispatches `change`.
import { GwLocalizeController } from '@gewrit/core';
import { css, html, LitElement, nothing } from 'lit';
import { live } from 'lit/directives/live.js';
import { inputEditor } from './input-editor.ts';
import type { GwContentTypeProperty, GwPropertyEditorElement } from './types.ts';

const styles = css`
	:host {
		display: block;
	}

	input:not([type='checkbox'], [type='radio']),
	textarea,
	select {
		box-sizing: border-box;
		width: 100%;
		padding: 0.4em 0.5em;
		border: 1px solid var(--gw-border);
		border-radius: 0.25rem;
		color: inherit;
		background: var(--gw-surface);
		font: inherit;
	}

	textarea {
		resize: vertical;
		line-height: 1.5;
		field-sizing: content;
		min-height: 4.5em;
	}

	button {
		color: inherit;
		background: transparent;
		border: 0;
		padding: 0 0.25em;
		font: inherit;
		cursor: pointer;
	}

	.tags {
		display: flex;
		flex-wrap: wrap;
		gap: 0.5rem;
		margin-bottom: 0.5rem;
	}

	.tags span {
		padding: 0.1em 0.5em;
		border: 1px solid var(--gw-border);
		border-radius: 1em;
	}

	.stars label {
		cursor: pointer;
		font-size: 1.5rem;
	}

	/* The radios are there for the keyboard and screen readers. The stars show what they hold. */
	.stars input {
		position: absolute;
		opacity: 0;
		pointer-events: none;
	}

	.stars input:focus-visible + span {
		outline: 1px solid var(--gw-border);
	}
`;

const properties = { value: { attribute: false }, property: { attribute: false } };

/** `element.focus()` and a click on the label go to the input. */
const shadowRootOptions: ShadowRootInit = { mode: 'open', delegatesFocus: true };

/** The user chose a value. */
function choose(element: GwPropertyEditorElement, value: unknown): void {
	element.value = value;
	element.dispatchEvent(new Event('change'));
}

const emptyProperty: GwContentTypeProperty = { key: '', label: '', propertyEditor: '' };

const textOf = (value: unknown): string => (value === undefined ? '' : String(value));

/** One line of text. It is an editor, so commands such as "Insert date" work in it. */
export class GwPropertyTextElement extends LitElement implements GwPropertyEditorElement {
	static override properties = properties;
	static override styles = styles;
	static override shadowRootOptions = shadowRootOptions;

	declare value: unknown;
	declare property: GwContentTypeProperty;
	#changed?: () => void;

	constructor() {
		super();
		this.property = emptyProperty;
	}

	protected override firstUpdated(): void {
		this.#changed = inputEditor(this, this.renderRoot.querySelector('input')!);
	}

	#input(event: Event): void {
		this.#changed?.();
		choose(this, (event.target as HTMLInputElement).value || undefined);
	}

	protected override render() {
		return html`<input
			type="text"
			aria-label=${this.property.label}
			placeholder=${textOf(this.property.placeholder)}
			.value=${live(textOf(this.value))}
			@input=${this.#input}
		/>`;
	}
}

/** Text of more than one line. It is an editor too. */
export class GwPropertyMultilineElement extends LitElement implements GwPropertyEditorElement {
	static override properties = properties;
	static override styles = styles;
	static override shadowRootOptions = shadowRootOptions;

	declare value: unknown;
	declare property: GwContentTypeProperty;
	#changed?: () => void;

	constructor() {
		super();
		this.property = emptyProperty;
	}

	protected override firstUpdated(): void {
		this.#changed = inputEditor(this, this.renderRoot.querySelector('textarea')!);
	}

	#input(event: Event): void {
		this.#changed?.();
		choose(this, (event.target as HTMLTextAreaElement).value || undefined);
	}

	protected override render() {
		return html`<textarea
			aria-label=${this.property.label}
			placeholder=${textOf(this.property.placeholder)}
			.value=${live(textOf(this.value))}
			@input=${this.#input}
		></textarea>`;
	}
}

export class GwPropertyNumberElement extends LitElement implements GwPropertyEditorElement {
	static override properties = properties;
	static override styles = styles;
	static override shadowRootOptions = shadowRootOptions;

	declare value: unknown;
	declare property: GwContentTypeProperty;

	constructor() {
		super();
		this.property = emptyProperty;
	}

	// Not a binding: writing "1" over a "1.0" that is being typed would move the caret.
	protected override updated(): void {
		const input = this.renderRoot.querySelector('input')!;
		const shown = input.value === '' ? undefined : Number(input.value);
		if (shown !== this.value) input.value = textOf(this.value);
	}

	#input(event: Event): void {
		const input = event.target as HTMLInputElement;
		// A "-" on its own is not a number yet.
		if (input.validity.badInput) return;
		choose(this, input.value === '' ? undefined : Number(input.value));
	}

	protected override render() {
		const { min, max, step, label } = this.property;
		return html`<input
			type="number"
			aria-label=${label}
			min=${textOf(min) || nothing}
			max=${textOf(max) || nothing}
			step=${textOf(step) || 'any'}
			@input=${this.#input}
		/>`;
	}
}

export class GwPropertyDateElement extends LitElement implements GwPropertyEditorElement {
	static override properties = properties;
	static override styles = styles;
	static override shadowRootOptions = shadowRootOptions;

	declare value: unknown;
	declare property: GwContentTypeProperty;

	constructor() {
		super();
		this.property = emptyProperty;
	}

	protected override render() {
		return html`<input
			type=${this.property.time ? 'datetime-local' : 'date'}
			aria-label=${this.property.label}
			.value=${live(textOf(this.value))}
			@input=${(event: Event) => choose(this, (event.target as HTMLInputElement).value || undefined)}
		/>`;
	}
}

/** Yes or no. Off writes `false`. */
export class GwPropertyYesNoElement extends LitElement implements GwPropertyEditorElement {
	static override properties = properties;
	static override styles = styles;
	static override shadowRootOptions = shadowRootOptions;

	declare value: unknown;
	declare property: GwContentTypeProperty;

	constructor() {
		super();
		this.property = emptyProperty;
	}

	protected override render() {
		return html`<input
			type="checkbox"
			aria-label=${this.property.label}
			.checked=${live(this.value === true)}
			@change=${(event: Event) => choose(this, (event.target as HTMLInputElement).checked)}
		/>`;
	}
}

/** One of `field.options`: texts, or `{ value, label }`. */
export class GwPropertyChoiceElement extends LitElement implements GwPropertyEditorElement {
	static override properties = properties;
	static override styles = styles;
	static override shadowRootOptions = shadowRootOptions;

	declare value: unknown;
	declare property: GwContentTypeProperty;
	readonly #localize = new GwLocalizeController(this);

	constructor() {
		super();
		this.property = emptyProperty;
	}

	get #options(): { value: string; label: string }[] {
		const given = Array.isArray(this.property.options) ? (this.property.options as unknown[]) : [];
		const options = given.map((option) =>
			typeof option === 'object'
				? (option as { value: string; label: string })
				: { value: String(option), label: String(option) },
		);
		const value = textOf(this.value);
		// A value that is not one of the options is shown, not lost.
		if (value && !options.some((option) => option.value === value)) options.push({ value, label: value });
		return options;
	}

	protected override render() {
		const value = textOf(this.value);
		return html`<select
			aria-label=${this.property.label}
			@change=${(event: Event) => choose(this, (event.target as HTMLSelectElement).value || undefined)}
		>
			<option value="" .selected=${live(value === '')}>${this.#localize.term('forms_none')}</option>
			${this.#options.map(
				(option) =>
					html`<option value=${option.value} .selected=${live(option.value === value)}>${option.label}</option>`,
			)}
		</select>`;
	}
}

/** A list of texts. Enter or a comma adds one, and Backspace in the empty input removes the last one. */
export class GwPropertyTagsElement extends LitElement implements GwPropertyEditorElement {
	static override properties = properties;
	static override styles = styles;
	static override shadowRootOptions = shadowRootOptions;

	declare value: unknown;
	declare property: GwContentTypeProperty;
	readonly #localize = new GwLocalizeController(this);

	constructor() {
		super();
		this.property = emptyProperty;
	}

	get #tags(): string[] {
		return (this.value as string[] | undefined) ?? [];
	}

	#set(tags: string[]): void {
		choose(this, tags.length ? tags : undefined);
	}

	#add(input: HTMLInputElement): void {
		const tag = input.value.trim();
		input.value = '';
		if (tag && !this.#tags.includes(tag)) this.#set([...this.#tags, tag]);
	}

	#keydown(event: KeyboardEvent): void {
		const input = event.target as HTMLInputElement;
		if (event.key === 'Enter' || event.key === ',') {
			event.preventDefault();
			this.#add(input);
		} else if (event.key === 'Backspace' && !input.value && this.#tags.length) {
			this.#set(this.#tags.slice(0, -1));
		}
	}

	protected override render() {
		return html`${
				this.#tags.length
					? html`<div class="tags">
							${this.#tags.map(
								(tag) =>
									html`<span
										>${tag}<button
											type="button"
											aria-label=${this.#localize.term('forms_remove', tag)}
											@click=${() => this.#set(this.#tags.filter((other) => other !== tag))}
										>
											×
										</button></span
									>`,
							)}
						</div>`
					: nothing
			}<input
				type="text"
				aria-label=${this.property.label}
				placeholder=${this.#localize.term('forms_add_tag')}
				@keydown=${this.#keydown}
				@change=${(event: Event) => this.#add(event.target as HTMLInputElement)}
			/>`;
	}
}

/** Stars, `field.max` of them (5). A click on the chosen star, or Delete, takes the rating away. */
export class GwPropertyRatingElement extends LitElement implements GwPropertyEditorElement {
	static override properties = properties;
	static override styles = styles;
	static override shadowRootOptions = shadowRootOptions;

	declare value: unknown;
	declare property: GwContentTypeProperty;

	constructor() {
		super();
		this.property = emptyProperty;
	}

	#keydown(event: KeyboardEvent): void {
		if (event.key !== 'Delete' && event.key !== 'Backspace') return;
		event.preventDefault();
		choose(this, undefined);
	}

	protected override render() {
		const max = Number(this.property.max) || 5;
		const value = Number(this.value) || 0;
		return html`<div class="stars" role="radiogroup" aria-label=${this.property.label} @keydown=${this.#keydown}>
			${Array.from({ length: max }, (_, index) => index + 1).map(
				(star) =>
					html`<label
						><input
							type="radio"
							name="rating"
							aria-label=${`${star} / ${max}`}
							.checked=${live(star === value)}
							@click=${() => choose(this, star === value ? undefined : star)}
						/><span aria-hidden="true">${star <= value ? '★' : '☆'}</span></label
					>`,
			)}
		</div>`;
	}
}

customElements.define('gw-property-text', GwPropertyTextElement);
customElements.define('gw-property-multiline', GwPropertyMultilineElement);
customElements.define('gw-property-number', GwPropertyNumberElement);
customElements.define('gw-property-date', GwPropertyDateElement);
customElements.define('gw-property-yes-no', GwPropertyYesNoElement);
customElements.define('gw-property-choice', GwPropertyChoiceElement);
customElements.define('gw-property-tags', GwPropertyTagsElement);
customElements.define('gw-property-rating', GwPropertyRatingElement);
