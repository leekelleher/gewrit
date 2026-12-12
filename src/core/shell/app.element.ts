import { css, html, LitElement } from 'lit';
import type { GewritConfig } from '../config/config.ts';

/**
 * The app shell. In Phase 2 it only renders an empty toolbar row, which proves the build pipeline.
 * The regions (toolbar, editor, panel, modal and notification hosts) arrive in Phase 3.
 */
export class GwAppElement extends LitElement {
	static override properties = {
		config: { attribute: false },
	};

	declare config?: GewritConfig;

	static override styles = css`
		:host {
			display: flex;
			flex-direction: column;
			height: 100vh;
		}

		header {
			display: flex;
			justify-content: flex-end;
			align-items: center;
			gap: 0.75rem;
			padding: 0 1rem;
			height: var(--gw-toolbar-height, 2.5rem);
			box-sizing: border-box;
		}

		main {
			flex: 1;
		}
	`;

	override render() {
		return html`
			<header><nav id="toolbar" aria-label="Toolbar"></nav></header>
			<main></main>
		`;
	}
}

customElements.define('gw-app', GwAppElement);

declare global {
	interface HTMLElementTagNameMap {
		'gw-app': GwAppElement;
	}
}
