import { css, html, LitElement } from 'lit';
import {
	ContextConsumer,
	describeKey,
	GW_EXTENSION_REGISTRY_CONTEXT,
	GwLocalizeController,
	GwObserveController,
} from '@gewrit/core';
import type { GwCommandManifest, GwKeybindingManifest } from '@gewrit/core';

/**
 * The content of the shortcuts dialog: each command that has a keybinding, with all its keys, in the order of the
 * commands. The conditions of the bindings are not looked at: the dialog has the focus, so the keys of the editor
 * would be missing.
 */
export class GwShortcutsModalElement extends LitElement {
	static override styles = css`
		:host {
			display: block;
			width: min(32rem, 90vw);
			padding: 1rem 1.25rem;
			box-sizing: border-box;
		}

		ul {
			max-height: min(27rem, 70vh);
			overflow-y: auto;
			scrollbar-width: thin;
			margin: 0.75rem 0 0;
			padding: 0;
			list-style: none;
		}

		ul:focus-visible {
			outline: 1px solid var(--gw-border, currentColor);
			outline-offset: 1px;
		}

		li {
			display: flex;
			justify-content: space-between;
			gap: 1rem;
			padding: 0.25rem 0.5rem;
		}

		.keys {
			display: flex;
			flex-wrap: wrap;
			justify-content: flex-end;
			gap: 0.5rem;
		}

		kbd {
			font: inherit;
			font-size: 0.75em;
			line-height: 1;
			padding: 0.2em 0.4em;
			white-space: nowrap;
			border: 1px solid var(--gw-border, currentColor);
			border-bottom-width: 2px;
			border-radius: 0.25rem;
			opacity: 0.7;
		}
	`;

	readonly #localize = new GwLocalizeController(this);
	readonly #commands = new GwObserveController<readonly GwCommandManifest[]>(this);
	readonly #keybindings = new GwObserveController<readonly GwKeybindingManifest[]>(this);

	// The registry arrives when the element connects.
	protected readonly registryConsumer = new ContextConsumer(this, {
		context: GW_EXTENSION_REGISTRY_CONTEXT,
		callback: (registry) => {
			this.#commands.observe(registry.byType('command'));
			this.#keybindings.observe(registry.byType('keybinding'));
		},
	});

	// The list takes the focus, so that the arrow keys scroll it.
	protected override firstUpdated(): void {
		this.renderRoot.querySelector('ul')!.focus();
	}

	protected override render() {
		const bindings = this.#keybindings.value ?? [];
		const rows = (this.#commands.value ?? []).flatMap((command) => {
			const keys = bindings
				.filter((binding) => binding.meta.command === command.alias)
				.map((binding) => describeKey(binding.meta.key));
			return keys.length > 0 ? [{ label: this.#localize.string(command.meta?.label ?? command.name), keys }] : [];
		});
		return html`<strong id="title">${this.#localize.term('shortcuts_title')}</strong>
			<ul tabindex="0" aria-labelledby="title">
				${rows.map(
					({ label, keys }) =>
						html`<li>
							<span>${label}</span>
							<span class="keys">${keys.map((key) => html`<kbd>${key}</kbd>`)}</span>
						</li>`,
				)}
			</ul>`;
	}
}

customElements.define('gw-shortcuts-modal', GwShortcutsModalElement);

declare global {
	interface HTMLElementTagNameMap {
		'gw-shortcuts-modal': GwShortcutsModalElement;
	}
}
