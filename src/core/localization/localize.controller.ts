import type { ReactiveController, ReactiveControllerHost } from 'lit';
import { ContextConsumer } from '../context/context.ts';
import type { GwLocalizationManifest } from '../extension-registry/manifest-types.ts';
import { GW_EXTENSION_REGISTRY_CONTEXT } from '../extension-registry/registry.ts';
import type { GwDictionary } from './dictionary.ts';
import { loadDictionary } from './dictionary.ts';
import type { Unsubscribe } from '../state/state.ts';

/**
 * Translates terms for an element. It follows the `localization` extensions, and asks the host to re-render
 * when a dictionary arrives. The culture is the `lang` of the page, falling back to `en`.
 *
 *     readonly #localize = new GwLocalizeController(this);
 *     render() { return html`${this.#localize.term('gw_close')}`; }
 */
export class GwLocalizeController implements ReactiveController {
	readonly #host: ReactiveControllerHost & HTMLElement;
	#dictionary: GwDictionary = {};
	#generation = 0;
	#unsubscribe?: Unsubscribe;
	#manifests: readonly GwLocalizationManifest[] = [];

	constructor(host: ReactiveControllerHost & HTMLElement) {
		this.#host = host;
		host.addController(this);
		// The registry arrives when the host connects.
		new ContextConsumer(host, {
			context: GW_EXTENSION_REGISTRY_CONTEXT,
			callback: (registry) => {
				this.#unsubscribe?.();
				this.#unsubscribe = registry.byType('localization').subscribe((manifests) => {
					this.#manifests = manifests;
					void this.#reload();
				});
			},
		});
	}

	hostDisconnected(): void {
		this.#unsubscribe?.();
		this.#unsubscribe = undefined;
	}

	/** The text of a term. A term that is a function gets `args`. A term that does not exist gives back its key. */
	term(key: string, ...args: unknown[]): string {
		const term = Object.hasOwn(this.#dictionary, key) ? this.#dictionary[key] : undefined;
		if (term === undefined) return key;
		return typeof term === 'function' ? term(...args) : term;
	}

	/** Text from a manifest. A value that starts with `#` is a term key (`#gw_close`). Other text stays as it is. */
	string(value: string, ...args: unknown[]): string {
		return value.startsWith('#') ? this.term(value.slice(1), ...args) : value;
	}

	async #reload(): Promise<void> {
		const generation = ++this.#generation;
		const dictionary = await loadDictionary(this.#manifests, document.documentElement.lang || 'en');
		if (generation !== this.#generation) return;
		this.#dictionary = dictionary;
		this.#host.requestUpdate();
	}
}
