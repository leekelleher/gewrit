import type { ReactiveControllerHost } from 'lit';
import { ContextConsumer } from '../context/context.ts';
import type { GwCommandManifest, GwKeybindingManifest } from '../extension-registry/manifest-types.ts';
import { GW_EXTENSION_REGISTRY_CONTEXT } from '../extension-registry/registry.ts';
import { GwObserveController } from '../observe/observe.controller.ts';
import { GW_COMMANDS_CONTEXT } from './commands.ts';
import { describeCommand } from './describe-command.ts';
import type { GwCommandDescription } from './describe-command.ts';
import type { GwCommandsManager } from './commands.ts';

/**
 * What a button that runs a command needs: whether the command can run, its label and icon, its shortcut, and a way to
 * run it. Set `command` to an alias. The controller asks the host to re-render when any of it changes.
 * It reaches the commands and the registry through the contexts of the host, so the host must sit inside the app.
 *
 *     readonly #command = new GwCommandController(this);
 *     render() { return html`<button ?disabled=${!this.#command.enabled} @click=${() => this.#command.run()}>…`; }
 */
export class GwCommandController {
	readonly #host: ReactiveControllerHost & HTMLElement;
	readonly #enabled: GwObserveController<boolean>;
	readonly #available: GwObserveController<boolean>;
	readonly #commandManifests: GwObserveController<readonly GwCommandManifest[]>;
	readonly #keybindings: GwObserveController<readonly GwKeybindingManifest[]>;
	#commands?: GwCommandsManager;
	#command?: string;

	constructor(host: ReactiveControllerHost & HTMLElement) {
		this.#host = host;
		this.#enabled = new GwObserveController<boolean>(host);
		this.#available = new GwObserveController<boolean>(host);
		this.#commandManifests = new GwObserveController<readonly GwCommandManifest[]>(host);
		this.#keybindings = new GwObserveController<readonly GwKeybindingManifest[]>(host);
		// The commands and the registry arrive when the host connects.
		new ContextConsumer(host, {
			context: GW_COMMANDS_CONTEXT,
			callback: (commands) => {
				this.#commands = commands;
				this.#follow();
			},
		});
		new ContextConsumer(host, {
			context: GW_EXTENSION_REGISTRY_CONTEXT,
			callback: (registry) => {
				this.#commandManifests.observe(registry.byType('command'));
				this.#keybindings.observe(registry.byType('keybinding'));
			},
		});
	}

	/** The alias of the command. Set it to follow another command. */
	get command(): string | undefined {
		return this.#command;
	}

	set command(alias: string | undefined) {
		if (alias === this.#command) return;
		this.#command = alias;
		this.#follow();
	}

	/** Can the command run? False without a command, and for an unknown one. It is true until the command has loaded. */
	get enabled(): boolean {
		return !!this.#command && this.#enabled.value !== false;
	}

	/** Are the conditions of the command true? A button for a command that is not available is not shown. */
	get available(): boolean {
		return this.#available.value !== false;
	}

	/** The label of the command: text, or a term key (`#key`). `undefined` for an unknown command. */
	get label(): string | undefined {
		return this.#description?.label;
	}

	/** `meta.icon` of the command. */
	get icon(): string | undefined {
		return this.#description?.icon;
	}

	/** The first keybinding of the command, as the user knows it: `Ctrl+K U`. Empty when it has none. */
	get shortcut(): string {
		return this.#description?.shortcut ?? '';
	}

	/** Run the command, with the host as the element that invokes it. */
	async run(): Promise<void> {
		if (!this.#commands || !this.#command) return;
		await this.#commands.execute(this.#command, this.#host);
	}

	get #description(): GwCommandDescription | undefined {
		const manifest = this.#commandManifests.value?.find((candidate) => candidate.alias === this.#command);
		// The keybindings arrive with the commands, from the same registry.
		return manifest && describeCommand(manifest, this.#keybindings.value!);
	}

	#follow(): void {
		this.#available.observe(
			this.#commands && this.#command ? this.#commands.isAvailable(this.#command, this.#host) : undefined,
		);
		this.#enabled.observe(
			this.#commands && this.#command ? this.#commands.isEnabled(this.#command, this.#host) : undefined,
		);
	}
}
