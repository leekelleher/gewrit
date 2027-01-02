import { css, html, LitElement } from 'lit';
import { ContextConsumer, GW_TEXT_INPUT_CONTEXT, GwLocalizeController, GwObserveController } from '@gewrit/core';
import type { GwPanelHandle, GwTextInputApi, Unsubscribe } from '@gewrit/core';
import { checkText } from './checks.ts';
import type { Finding } from './checks.ts';

/** The version of Gewrit and the address of its repository. The build puts them here. */
declare const __GEWRIT_VERSION__: string;
declare const __GEWRIT_REPOSITORY__: string;

const GUIDE = `${__GEWRIT_REPOSITORY__}/blob/${__GEWRIT_VERSION__}/docs/accessible-writing.md`;

/** The width at which the panel of the app covers the text. */
const NARROW = '(max-width: 40rem)';

/** How long after the last change the text is checked again, in milliseconds. */
const DELAY = 300;

/** The problems of the focused text, each a button that selects it. The list follows the text. */
export class GwAccessibilityPanelElement extends LitElement {
	static override properties = {
		panel: { attribute: false },
		_findings: { state: true },
	};

	static override styles = css`
		:host {
			display: block;
			padding: 0 1rem 1rem;
		}

		#summary {
			display: block;
		}

		ul {
			margin: 0.75rem 0 0;
			padding: 0;
			list-style: none;
		}

		button {
			display: block;
			width: 100%;
			padding: 0.25rem 0.5rem;
			border: 1px solid transparent;
			border-radius: 0.25rem;
			color: inherit;
			background: transparent;
			font: inherit;
			text-align: start;
			cursor: pointer;
		}

		button:hover,
		button:focus-visible {
			border-color: var(--gw-border, currentColor);
		}

		span {
			display: block;
		}

		.repair,
		p {
			font-size: 0.75em;
		}

		.repair {
			opacity: 0.7;
		}

		a {
			color: inherit;
		}
	`;

	declare panel?: GwPanelHandle;
	/** `undefined` while there is no text to check. */
	declare _findings?: Finding[];

	readonly #localize = new GwLocalizeController(this);
	readonly #current = new GwObserveController<GwTextInputApi | undefined>(this, undefined, (input) =>
		this.#follow(input),
	);
	#input?: GwTextInputApi;
	/** The text that the list is about. */
	#checked?: string;
	#unfollow?: Unsubscribe;
	#timer?: ReturnType<typeof setTimeout>;

	constructor() {
		super();
		new ContextConsumer(this, {
			context: GW_TEXT_INPUT_CONTEXT,
			callback: (holder) => this.#current.observe(holder.current),
		});
	}

	override disconnectedCallback(): void {
		super.disconnectedCallback();
		this.#follow(undefined);
	}

	/** The first problem takes the focus. Without one, the summary does, so that Enter does not leave the app. */
	override focus(): void {
		(this.renderRoot.querySelector('button') ?? this.renderRoot.querySelector<HTMLElement>('#summary')!).focus();
	}

	/** Check the text of `input`, and again after it changes. */
	#follow(input: GwTextInputApi | undefined): void {
		this.#unfollow?.();
		clearTimeout(this.#timer);
		this.#input = input;
		this.#check();
		this.#unfollow = input?.text.subscribe(() => {
			clearTimeout(this.#timer);
			this.#timer = setTimeout(() => this.#check(), DELAY);
		});
	}

	#check(): void {
		this.#checked = this.#input?.getText();
		this._findings = this.#checked === undefined ? undefined : checkText(this.#checked);
	}

	#choose(finding: Finding): void {
		const input = this.#input!;
		// The places in the list are old for a moment after a change: a choice then only brings it up to date.
		if (input.getText() !== this.#checked) return this.#check();
		input.focus();
		input.setSelection(finding.from, finding.to);
		input.revealSelection?.();
		if (matchMedia(NARROW).matches) this.panel?.close();
	}

	protected override render() {
		const findings = this._findings;
		return html`<strong id="summary" role="status" tabindex="-1"
				>${
					findings
						? this.#localize.term('accessibility_found', findings.length)
						: this.#localize.term('accessibility_no_text')
				}</strong
			>
			<ul>
				${(findings ?? []).map(
					(finding) =>
						html`<li>
							<button type="button" @click=${() => this.#choose(finding)}>
								<span>${this.#localize.term(`accessibility_${finding.kind}`, finding.line)}</span>
								<span class="repair">${this.#localize.term(`accessibility_${finding.kind}_repair`)}</span>
							</button>
						</li>`,
				)}
			</ul>
			<p>
				<a href=${GUIDE} target="_blank" rel="noopener">${this.#localize.term('accessibility_guide')}</a>
			</p>`;
	}
}

customElements.define('gw-accessibility-panel', GwAccessibilityPanelElement);

declare global {
	interface HTMLElementTagNameMap {
		'gw-accessibility-panel': GwAccessibilityPanelElement;
	}
}
