import { css, html, LitElement } from 'lit';
import '../extension-slot/extension-slot.element.ts';

/**
 * The frame that workspaces share: a header with the `headerItem` and `toolbarItem` extensions, the content of the
 * workspace in the main region, and a footer with the `footerItem` extensions.
 */
export class GwWorkspaceLayoutElement extends LitElement {
	static override styles = css`
		:host {
			flex: 1;
			min-width: 0;
			min-height: 0;
			display: flex;
			flex-direction: column;
		}

		header {
			display: flex;
			justify-content: space-between;
			align-items: center;
			gap: 0.75rem;
			padding: 0 1rem;
			height: var(--gw-toolbar-height, 2.5rem);
			box-sizing: border-box;
		}

		/* The header items sit at the left. They give way to the toolbar. */
		.items {
			display: flex;
			align-items: center;
			gap: 0.75rem;
			min-width: 0;
			overflow: hidden;
			white-space: nowrap;
		}

		nav {
			display: flex;
			align-items: center;
			gap: 0.5rem;
		}

		main {
			flex: 1;
			display: flex;
			min-height: 0;
		}

		/* It keeps the content off the bottom edge of the window. Footer items are small and muted, in a row. */
		footer {
			display: flex;
			align-items: center;
			gap: 0.75rem;
			flex: none;
			height: var(--gw-footer-height, 2.5rem);
			padding: 0 1rem;
			font-size: 0.75rem;
			line-height: var(--gw-footer-height, 1rem);
			opacity: 0.7;
			white-space: nowrap;
			overflow: hidden;
		}
	`;

	override render() {
		return html`
			<header>
				<div class="items"><gw-extension-slot type="headerItem"></gw-extension-slot></div>
				<nav id="toolbar" aria-label="Toolbar"><gw-extension-slot type="toolbarItem"></gw-extension-slot></nav>
			</header>
			<main><slot></slot></main>
			<footer><gw-extension-slot type="footerItem"></gw-extension-slot></footer>
		`;
	}
}

customElements.define('gw-workspace-layout', GwWorkspaceLayoutElement);

declare global {
	interface HTMLElementTagNameMap {
		'gw-workspace-layout': GwWorkspaceLayoutElement;
	}
}
