import { css, html, LitElement, nothing } from 'lit';
import {
	ContextConsumer,
	describeKey,
	GW_EXTENSION_REGISTRY_CONTEXT,
	GwLocalizeController,
	GwObserveController,
	groupManifests,
} from '@gewrit/core';
import type { GwCommandManifest, GwGroupManifest, GwKeybindingManifest } from '@gewrit/core';

/**
 * The content of the shortcuts dialog: each command that has a keybinding, with all its keys. The groups come first,
 * under their labels, and then the commands without a group, as in the command palette. The conditions of the bindings are not looked at: the dialog has the focus, so the keys of the editor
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

		#list {
			max-height: min(27rem, 70vh);
			overflow-y: auto;
			scrollbar-width: thin;
			margin-block-start: 0.75rem;
		}

		h3 {
			margin: 0;
			padding: 0.5rem 0.5rem 0.25rem;
			font-size: 0.75em;
			font-weight: normal;
			text-align: end;
			opacity: 0.7;
		}

		ul {
			margin: 0;
			padding: 0;
			list-style: none;
		}

		#list:focus-visible {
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
	readonly #groups = new GwObserveController<readonly GwGroupManifest[]>(this);

	// The registry arrives when the element connects.
	protected readonly registryConsumer = new ContextConsumer(this, {
		context: GW_EXTENSION_REGISTRY_CONTEXT,
		callback: (registry) => {
			this.#commands.observe(registry.byType('command'));
			this.#keybindings.observe(registry.byType('keybinding'));
			this.#groups.observe(registry.byType('group'));
		},
	});

	// The list takes the focus, so that the arrow keys scroll it.
	protected override firstUpdated(): void {
		this.renderRoot.querySelector<HTMLElement>('#list')!.focus();
	}

	/** The keys of a command, as the user knows them. */
	#keysOf({ alias }: GwCommandManifest): string[] {
		// The keybindings arrive with the commands, from the same registry.
		return this.#keybindings
			.value!.filter((binding) => binding.meta.command === alias)
			.map((binding) => describeKey(binding.meta.key));
	}

	/** The commands that have keys, by group. Those without a group are last. */
	#sections(): { heading: string; commands: GwCommandManifest[] }[] {
		const bound = (this.#commands.value ?? []).filter((command) => this.#keysOf(command).length > 0);
		const sections = groupManifests(bound, this.#groups.value ?? []);
		const grouped = sections.flatMap(({ group, manifests }) =>
			group ? [{ heading: this.#localize.string(group.meta?.label ?? group.name), commands: manifests }] : [],
		);
		const others = sections.flatMap(({ group, manifests }) => (group ? [] : manifests));
		if (others.length === 0) return grouped;
		// Without a group, there is nothing to tell the others apart from.
		const heading = grouped.length > 0 ? this.#localize.term('shortcuts_other') : '';
		return [...grouped, { heading, commands: others }];
	}

	protected override render() {
		return html`<strong id="title">${this.#localize.term('shortcuts_title')}</strong>
			<div id="list" role="group" tabindex="0" aria-labelledby="title">
				${this.#sections().map(
					({ heading, commands }, index) =>
						html`${heading ? html`<h3 id="group-${index}">${heading}</h3>` : nothing}
							<ul aria-labelledby=${heading ? `group-${index}` : nothing}>
								${commands.map(
									(command) =>
										html`<li>
											<span>${this.#localize.string(command.meta?.label ?? command.name)}</span>
											<span class="keys">${this.#keysOf(command).map((key) => html`<kbd>${key}</kbd>`)}</span>
										</li>`,
								)}
							</ul>`,
				)}
			</div>`;
	}
}

customElements.define('gw-shortcuts-modal', GwShortcutsModalElement);

declare global {
	interface HTMLElementTagNameMap {
		'gw-shortcuts-modal': GwShortcutsModalElement;
	}
}
