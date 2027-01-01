import { css, html, LitElement } from 'lit';
import { GwLocalizeController } from '@gewrit/core';
import type { GwModalHandle } from '@gewrit/core';
import type { Finding } from './checks.ts';

/** The version of Gewrit and the address of its repository. The build puts them here. */
declare const __GEWRIT_VERSION__: string;
declare const __GEWRIT_REPOSITORY__: string;

const GUIDE = `${__GEWRIT_REPOSITORY__}/blob/${__GEWRIT_VERSION__}/docs/accessible-writing.md`;

/** The content of the "Accessibility check" dialog: the problems, each a button that closes with it. */
export class GwAccessibilityModalElement extends LitElement {
	static override properties = {
		data: { attribute: false },
		modal: { attribute: false },
	};

	static override styles = css`
		:host {
			display: block;
			width: min(32rem, 90vw);
			padding: 1rem 1.25rem;
			box-sizing: border-box;
		}

		#summary {
			display: block;
		}

		ul {
			max-height: min(24rem, 60vh);
			overflow-y: auto;
			scrollbar-width: thin;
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

	declare data?: { findings: Finding[] };
	declare modal?: GwModalHandle<Finding>;

	readonly #localize = new GwLocalizeController(this);

	// The first problem takes the focus. Without one, the summary does, so that Enter does not leave the app.
	protected override firstUpdated(): void {
		(this.renderRoot.querySelector('button') ?? this.renderRoot.querySelector<HTMLElement>('#summary')!).focus();
	}

	protected override render() {
		const findings = this.data?.findings ?? [];
		return html`<strong id="summary" tabindex="-1"
				>${this.#localize.term('accessibility_found', findings.length)}</strong
			>
			<ul>
				${findings.map(
					(finding) =>
						html`<li>
							<button type="button" @click=${() => this.modal?.close(finding)}>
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

customElements.define('gw-accessibility-modal', GwAccessibilityModalElement);

declare global {
	interface HTMLElementTagNameMap {
		'gw-accessibility-modal': GwAccessibilityModalElement;
	}
}
