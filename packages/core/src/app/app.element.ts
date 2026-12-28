import { ContextRoot } from '@lit/context';
import { css, html, LitElement } from 'lit';
import { GW_COMMANDS_CONTEXT, GwCommandsManager } from '../commands/commands.ts';
import { GW_KEYBINDINGS_CONTEXT, GwKeybindingsController } from '../commands/keybindings.controller.ts';
import { observeActive } from '../conditions/conditions.ts';
import type { GewritConfig } from '../config/config.ts';
import { ContextProvider } from '../context/context.ts';
import type { GwContext } from '../context/context.ts';
import { GwEntryPointsManager } from '../entry-points/entry-points.ts';
import { GW_EXTENSION_REGISTRY_CONTEXT, GwExtensionRegistry } from '../extension-registry/registry.ts';
import { GW_EDITOR_CONTEXT } from '../editor/editor-context.ts';
import type { GwEditorApi, GwEditorContext } from '../editor/editor-context.ts';
import type { GwContextManifest, GwHostContext, GwWorkspaceManifest } from '../extension-registry/manifest-types.ts';
import '../extension-slot/extension-slot.element.ts';
import { GwLocalizeController } from '../localization/localize.controller.ts';
import { GW_CONFIRM_MODAL } from '../modal/confirm.ts';
import { paletteManifests } from '../palette/manifests.ts';
import { GwObserveController } from '../observe/observe.controller.ts';
import { loadPackages } from '../packages/load-packages.ts';
import { showNotification } from '../notification/notify.ts';
import { GW_SETTINGS_CONTEXT, GwSettingsManager } from '../settings/settings.ts';
import { State } from '../state/state.ts';
import '../modal/modal-host.element.ts';
import '../notification/notification-host.element.ts';
import { GW_MODAL_MANAGER_CONTEXT, GwModalManager } from '../modal/modal-manager.ts';
import { GW_NOTIFICATION_MANAGER_CONTEXT, GwNotificationManager } from '../notification/notification-manager.ts';

// A consumer can ask for the context of a package before the package provides it. This keeps such requests until a
// provider arrives. It sits above the app: on the app it would also keep the requests that the app answers itself.
new ContextRoot().attach(document.documentElement);

/**
 * The app shell. It owns the registry, the commands and the overlay managers, and provides them as contexts.
 * Its regions are extension slots: a header, a toolbar, an editor (or a workspace) and a footer. The modal and notification hosts sit on top.
 */
export class GwAppElement extends LitElement {
	static override properties = {
		config: { attribute: false },
		_failed: { state: true },
	};

	declare config?: GewritConfig;
	declare _failed?: boolean;

	readonly registry = new GwExtensionRegistry();
	readonly modals = new GwModalManager();
	readonly notifications = new GwNotificationManager();
	readonly commands = new GwCommandsManager(this.registry);
	readonly settings = new GwSettingsManager(this.registry);
	/** True from the start of boot() until it is done. */
	readonly #booting = new State(false);
	readonly editor: GwEditorContext = {
		current: new State<GwEditorApi | undefined>(undefined),
		readOnly: this.#booting,
	};
	readonly #localize = new GwLocalizeController(this, this.registry);
	readonly #provided = new Map<unknown, unknown>();

	/**
	 * What code that runs outside an element gets: entry points, and context factories. `consume()`
	 * reads the app's own contexts directly, because a provider ignores requests from its own element.
	 */
	readonly #context: GwHostContext = {
		host: this,
		consume: <T>(context: GwContext<string, T>): T => {
			if (!this.#provided.has(context)) throw new Error(`Nothing provides the context "${String(context)}".`);
			return this.#provided.get(context) as T;
		},
	};

	/** Runs the `entryPoint` extensions. The boot code starts it, after the packages registered. */
	readonly entryPoints = new GwEntryPointsManager(this.registry, this.#context, (manifest, error) =>
		this.#reportFailure('entry point', manifest, error),
	);

	/** While a workspace is active, it takes the place of the editor. */
	readonly #workspaces = new GwObserveController<readonly GwWorkspaceManifest[]>(this);
	#watchingWorkspaces = false;

	static override styles = css`
		:host {
			/* Solarized. The tokens below are the shell's theme: extensions use them, and may override them. */
			--gw-bg: light-dark(#eee8d5, #002b36);
			--gw-fg: light-dark(#002b36, #eee8d5);
			--gw-surface: light-dark(#fdf6e3, #073642);
			--gw-border: light-dark(#93a1a1, #586e75);
			/* The Solarized accents read well on both backgrounds. They colour what is good, risky or wrong. */
			--gw-positive: #859900;
			--gw-warning: #b58900;
			--gw-danger: #dc322f;

			display: flex;
			flex-direction: column;
			height: 100vh;
			/* Follows the system. A theme extension sets --gw-color-scheme (light or dark) on the page to choose. */
			color-scheme: var(--gw-color-scheme, light dark);
			color: var(--gw-fg);
			background: var(--gw-bg);
			font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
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

		.workspace {
			flex: 1;
			min-width: 0;
			display: flex;
		}

		.workspace p {
			margin: 1rem;
		}

		/* It keeps the workspace off the bottom edge of the window. Footer items are small and muted, in a row. */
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

	// Key presses on the page run `keybinding` extensions.
	protected readonly keybindings: GwKeybindingsController = new GwKeybindingsController(
		this,
		this.registry,
		this.commands,
		this.#context,
		() => {
			return this.renderRoot.querySelector('main') ?? this;
		},
	);

	// The contexts are provided to every descendant, including elements created by slots and hosts.
	protected readonly providers = [
		this.#provide(GW_EXTENSION_REGISTRY_CONTEXT, this.registry),
		this.#provide(GW_MODAL_MANAGER_CONTEXT, this.modals),
		this.#provide(GW_NOTIFICATION_MANAGER_CONTEXT, this.notifications),
		this.#provide(GW_COMMANDS_CONTEXT, this.commands),
		this.#provide(GW_EDITOR_CONTEXT, this.editor),
		this.#provide(GW_SETTINGS_CONTEXT, this.settings),
		this.#provide(GW_KEYBINDINGS_CONTEXT, this.keybindings),
	];

	#provide<T>(context: GwContext<string, T>, value: T): ContextProvider<GwContext<string, T>> {
		this.#provided.set(context, value);
		return new ContextProvider(this, { context, initialValue: value });
	}

	constructor() {
		super();
		this.registry.registerMany([
			// The core's own English terms. Packages override them with a localization of a higher weight.
			{
				type: 'localization',
				alias: 'Gw.Localization.Core.En',
				name: 'Core (English)',
				weight: -100,
				meta: { culture: 'en' },
				localizations: () => import('../localization/core.en.ts'),
			},
			// The conditions that core offers.
			{
				type: 'condition',
				alias: 'Gw.Condition.EditorFocused',
				name: 'Editor focused',
				api: () => import('../conditions/editor-focused.condition.ts'),
			},
			{
				type: 'condition',
				alias: 'Gw.Condition.Setting',
				name: 'Setting',
				api: () => import('../conditions/setting.condition.ts'),
			},
			// The footer says which chord waits for its second key.
			{
				type: 'footerItem',
				alias: 'Gw.FooterItem.PendingChord',
				name: 'Pending chord',
				elementName: 'gw-pending-chord',
				element: () => import('./pending-chord.element.ts'),
			},
			// The footer shows the message of `peek()`, at the right end.
			{
				type: 'footerItem',
				alias: 'Gw.FooterItem.Status',
				name: 'Status',
				weight: -100,
				elementName: 'gw-status',
				element: () => import('../notification/status.element.ts'),
			},
			// The question that `confirm()` asks.
			{
				type: 'modal',
				alias: GW_CONFIRM_MODAL.alias,
				name: 'Confirm',
				elementName: 'gw-confirm-modal',
				element: () => import('../modal/confirm-modal.element.ts'),
			},
			// The command palette: the entry point of the app.
			...paletteManifests,
		]);
	}

	#booted = false;
	/** The `context` manifests that were created, or that failed. */
	readonly #contexts = new Set<GwContextManifest>();
	readonly #contextStops: (() => void)[] = [];

	/** Create the contexts of the registered `context` extensions. The boot does this. */
	async startContexts(): Promise<void> {
		await this.#createContexts();
		// Only now: a condition of a workspace may read a context.
		if (this.#watchingWorkspaces) return;
		this.#watchingWorkspaces = true;
		this.#workspaces.observe(observeActive<GwWorkspaceManifest>(this.registry, 'workspace', this.#context));
	}

	async #createContexts(): Promise<void> {
		for (const manifest of this.registry.byType('context').get()) {
			if (this.#contexts.has(manifest)) continue;
			this.#contexts.add(manifest);
			try {
				const { context, value, stop } = (await manifest.api()).default(this.#context);
				if (this.#provided.has(context)) {
					stop?.();
					throw new Error(`The context "${String(context)}" is provided already.`);
				}
				this.#provide(context, value);
				if (stop) this.#contextStops.push(stop);
			} catch (error) {
				this.#reportFailure('context', manifest, error);
			}
		}
	}

	#reportFailure(what: string, manifest: { alias: string; name: string }, error: unknown): void {
		console.error(`The ${what} "${manifest.alias}" failed.`, error);
		showNotification(this.notifications, {
			headline: '#gw_entry_point_failed',
			message: manifest.name,
			color: 'danger',
		});
	}

	/**
	 * Start the app from its config: the settings, then the packages, the contexts and the entry points. Setting `config` last
	 * tells the page that boot is done. An app boots once.
	 */
	async boot(config: GewritConfig): Promise<void> {
		if (this.#booted) throw new Error('The app has booted already.');
		this.#booted = true;
		this.#booting.set(true);
		// The settings come first: the entry points and the providers read them.
		this.settings.configure(config.settings);
		await loadPackages(this.registry, config.packages, (which) => {
			showNotification(this.notifications, { headline: '#gw_package_failed', message: which, color: 'danger' });
		});
		await this.startContexts();
		this.registry.byType('context').subscribe((manifests) => {
			for (const manifest of manifests) {
				if (this.#contexts.has(manifest)) continue;
				this.#contexts.add(manifest);
				console.warn(`The context "${manifest.alias}" registered after boot. It is ignored.`);
			}
		});
		// Wait for the entry points, so the page does not show before they ran (the theme, for example).
		await this.entryPoints.start();
		this.#booting.set(false);
		this.config = config;
	}

	/** The app could not be booted: say so where the editor would be. */
	failBoot(): void {
		this._failed = true;
	}

	override connectedCallback(): void {
		super.connectedCallback();
		this.settings.start();
	}

	override disconnectedCallback(): void {
		super.disconnectedCallback();
		this.settings.stop();
		for (const stop of this.#contextStops.splice(0)) stop();
	}

	override render() {
		return html`
			<header>
				<div class="items"><gw-extension-slot type="headerItem"></gw-extension-slot></div>
				<nav id="toolbar" aria-label="Toolbar"><gw-extension-slot type="toolbarItem"></gw-extension-slot></nav>
			</header>
			<main>
				<div class="workspace">
					${
						this._failed
							? html`<p role="alert">${this.#localize.term('gw_boot_failed')}</p>`
							: html`<gw-extension-slot
									type=${this.#workspaces.value?.length ? 'workspace' : 'editor'}
									single
								></gw-extension-slot>`
					}
				</div>
			</main>
			<footer><gw-extension-slot type="footerItem"></gw-extension-slot></footer>
			<gw-modal-host></gw-modal-host>
			<gw-notification-host></gw-notification-host>
		`;
	}
}

customElements.define('gw-app', GwAppElement);

declare global {
	interface HTMLElementTagNameMap {
		'gw-app': GwAppElement;
	}
}
