import textInputAvailable from '../conditions/text-input-available.condition.ts';
import { ContextRoot } from '@lit/context';
import { css, html, LitElement, nothing } from 'lit';
import { when } from 'lit/directives/when.js';
import { GW_COMMANDS_CONTEXT, GwCommandsManager } from '../commands/commands.ts';
import { GW_KEYBINDINGS_CONTEXT, GwKeybindingsController } from '../commands/keybindings.controller.ts';
import type { GewritConfig } from '../config/config.ts';
import { ContextProvider } from '../context/context.ts';
import type { GwContext } from '../context/context.ts';
import { GwEntryPointsManager } from '../entry-points/entry-points.ts';
import { GW_EXTENSION_REGISTRY_CONTEXT, GwExtensionRegistry } from '../extension-registry/registry.ts';
import { GW_TEXT_INPUT_CONTEXT } from '../text-input/text-input-context.ts';
import type { GwTextInputApi, GwTextInputContext } from '../text-input/text-input-context.ts';
import type { GwContextManifest, GwHostArgs } from '../extension-registry/manifest-types.ts';
import '../extension-slot/extension-slot.element.ts';
import { GwLocalizeController } from '../localization/localize.controller.ts';
import { GW_CONFIRM_MODAL } from '../modal/confirm.ts';
import { paletteManifests } from '../palette/manifests.ts';
import { loadPackages } from '../packages/load-packages.ts';
import { showNotification } from '../notification/notify.ts';
import { GW_SETTINGS_CONTEXT, GwSettingsManager } from '../settings/settings.ts';
import { State } from '../state/state.ts';
import '../modal/modal-host.element.ts';
import '../notification/notification-host.element.ts';
import './panel-host.element.ts';
import '../workspace/workspace-layout.element.ts';
import { GW_MODAL_MANAGER_CONTEXT, GwModalManager } from '../modal/modal-manager.ts';
import { GW_NOTIFICATION_MANAGER_CONTEXT, GwNotificationManager } from '../notification/notification-manager.ts';
import type { GwStatusEntry } from '../notification/notification-manager.ts';
import { GwObserveController } from '../observe/observe.controller.ts';
import { GW_PANEL_MANAGER_CONTEXT, GwPanelManager } from '../panel/panel-manager.ts';

// A consumer can ask for the context of a package before the package provides it. This keeps such requests until a
// provider arrives. It sits above the app: on the app it would also keep the requests that the app answers itself.
new ContextRoot().attach(document.documentElement);

/**
 * The app shell. It owns the registry, the commands and the overlay managers, and provides them as contexts.
 * It shows one workspace, which owns the header, main and footer, and beside it the open panel. The modal and
 * notification hosts sit on top.
 */
export class GwAppElement extends LitElement {
	static override properties = {
		config: { attribute: false },
		_failed: { state: true },
		_ready: { state: true },
	};

	declare config?: GewritConfig;
	declare _failed?: boolean;
	/** The contexts exist, so a workspace can show: its conditions may read them. */
	declare _ready?: boolean;

	readonly registry = new GwExtensionRegistry();
	readonly modals = new GwModalManager();
	readonly notifications = new GwNotificationManager();
	readonly panels = new GwPanelManager();
	readonly commands = new GwCommandsManager(this.registry, () => this.shadowRoot?.querySelector<HTMLElement>('#host'));
	readonly settings = new GwSettingsManager(this.registry);
	/** True from the start of boot() until it is done. */
	readonly #booting = new State(false);
	readonly textInput: GwTextInputContext = {
		current: new State<GwTextInputApi | undefined>(undefined),
		readOnly: this.#booting,
	};
	readonly #localize = new GwLocalizeController(this, this.registry);
	readonly #provided = new Map<unknown, unknown>();
	/** The message of `peek()`, for the live region. */
	readonly #statuses = new GwObserveController<readonly GwStatusEntry[]>(this, this.notifications.statuses);

	/**
	 * What code that runs outside an element gets: entry points, and context factories. `consume()`
	 * reads the app's own contexts directly, because a provider ignores requests from its own element.
	 */
	readonly #context: GwHostArgs = {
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

	static override styles = css`
		:host {
			/* Solarized. The tokens below are the shell's theme: extensions use them, and may override them. */
			--gw-bg: light-dark(#eee8d5, #002b36);
			--gw-fg: light-dark(#002b36, #eee8d5);
			--gw-surface: light-dark(#fdf6e3, #073642);
			--gw-border: light-dark(#657b83, #839496);
			/* What is good, risky or wrong: Solarized accents, darker or lighter until they can be read as text. */
			--gw-positive: light-dark(#5f6e00, #93a800);
			--gw-warning: light-dark(#7a6000, #c99a10);
			--gw-danger: light-dark(#b8231f, #f4716c);

			display: flex;
			flex-direction: column;
			height: 100vh;
			/* Follows the system. A theme extension sets --gw-color-scheme (light or dark) on the page to choose. */
			color-scheme: var(--gw-color-scheme, light dark);
			color: var(--gw-fg);
			background: var(--gw-bg);
			font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
		}

		/* The workspace and the panel. A panel that covers the workspace is positioned in it. */
		#main {
			position: relative;
			flex: 1;
			display: flex;
			min-height: 0;
		}

		/* It stays when the workspace changes, so it is a safe host for a command. */
		#host {
			flex: 1;
			display: flex;
			min-width: 0;
			min-height: 0;
		}

		p[role='alert'] {
			margin: 1rem;
		}

		/* For screen readers only. */
		.announce {
			position: absolute;
			width: 1px;
			height: 1px;
			overflow: hidden;
			clip-path: inset(50%);
			white-space: nowrap;
		}
	`;

	// Key presses on the page run `keybinding` extensions.
	protected readonly keybindings: GwKeybindingsController = new GwKeybindingsController(
		this,
		this.registry,
		this.commands,
		this.#context,
		() => {
			return this.renderRoot.querySelector<HTMLElement>('#host') ?? this;
		},
	);

	// The contexts are provided to every descendant, including elements created by slots and hosts.
	protected readonly providers = [
		this.#provide(GW_EXTENSION_REGISTRY_CONTEXT, this.registry),
		this.#provide(GW_MODAL_MANAGER_CONTEXT, this.modals),
		this.#provide(GW_NOTIFICATION_MANAGER_CONTEXT, this.notifications),
		this.#provide(GW_PANEL_MANAGER_CONTEXT, this.panels),
		this.#provide(GW_COMMANDS_CONTEXT, this.commands),
		this.#provide(GW_TEXT_INPUT_CONTEXT, this.textInput),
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
			// Any other workspace wins over this one.
			{
				type: 'workspace',
				alias: 'Gw.Workspace.Empty',
				name: 'Empty',
				weight: -100,
				elementName: 'gw-empty-workspace',
				element: () => import('../workspace/empty-workspace.element.ts'),
			},
			// The conditions that core offers.
			{
				// Imported with the app: the first Tab or Enter must not wait for a download.
				type: 'condition',
				alias: 'Gw.Condition.TextInputAvailable',
				name: 'Text input available',
				api: async () => ({ default: textInputAvailable }),
			},
			{
				type: 'condition',
				alias: 'Gw.Condition.TextInputFocused',
				name: 'Text input focused',
				api: () => import('../conditions/text-input-focused.condition.ts'),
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
				meta: { label: '#gw_confirm' },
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
		this._ready = true;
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
		const status = this.#statuses.value?.at(-1)?.data.message;
		return html`
			<div id="main">
				<div id="host">
					${when(this._failed, () => html`<p role="alert">${this.#localize.term('gw_boot_failed')}</p>`)}
					${when(!this._failed && this._ready, () => html`<gw-extension-slot type="workspace" single></gw-extension-slot>`)}
				</div>
				<gw-panel-host></gw-panel-host>
			</div>
			<!-- It stays when the workspace changes, so that no message is lost. -->
			<span class="announce" role="status">${status ? this.#localize.string(status) : nothing}</span>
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
