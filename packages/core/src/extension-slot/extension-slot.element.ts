import { css, html, LitElement } from 'lit';
import type { PropertyValues } from 'lit';
import { observeActive } from '../conditions/conditions.ts';
import { ContextConsumer } from '../context/context.ts';
import { hostArgs } from '../context/host-args.ts';
import type { GwConditional, GwManifest } from '../extension-registry/manifest.ts';
import { GW_EXTENSION_REGISTRY_CONTEXT } from '../extension-registry/registry.ts';
import type { GwExtensionRegistry } from '../extension-registry/registry.ts';
import { GwObserveController } from '../observe/observe.controller.ts';
import '../toolbar/toolbar-button.element.ts';

/** A manifest a slot can render. Without `elementName`, the slot uses the default element of the manifest's type. */
interface GwSlotManifest extends GwManifest, GwConditional {
	elementName?: string;
	element?: () => Promise<unknown>;
}

const DEFAULT_ELEMENT_NAMES = new Map([['toolbarItem', 'gw-toolbar-button']]);

/**
 * Renders an element for every registered manifest of one type, highest weight first.
 * With `single`, it renders only the first one that loads. Each element gets its manifest as `.manifest`.
 * A manifest whose `conditions` are not all true is left out, until they are.
 */
export class GwExtensionSlotElement extends LitElement {
	static override properties = {
		type: { type: String },
		single: { type: Boolean },
		_elements: { state: true },
	};

	// The slot adds no box of its own: its elements lay out as children of the region.
	static override styles = css`
		:host {
			display: contents;
		}
	`;

	declare type: string;
	declare single: boolean;
	declare _elements: HTMLElement[];

	#registry?: GwExtensionRegistry;
	#generation = 0;
	readonly #created = new Map<GwSlotManifest, Promise<HTMLElement | undefined>>();
	readonly #manifests = new GwObserveController<readonly GwSlotManifest[]>(this, undefined, (manifests) => {
		void this.#build(manifests);
	});

	// The context arrives when the element connects. Its callback runs again if the provider changes.
	protected readonly registryConsumer = new ContextConsumer(this, {
		context: GW_EXTENSION_REGISTRY_CONTEXT,
		callback: (registry) => {
			this.#registry = registry;
			this.#follow();
		},
	});

	constructor() {
		super();
		this.type = '';
		this.single = false;
		this._elements = [];
	}

	protected override willUpdate(changed: PropertyValues<this>): void {
		if (changed.has('type')) this.#follow();
		else if (changed.has('single')) void this.#build(this.#manifests.value ?? []);
	}

	protected override render() {
		return html`${this._elements}`;
	}

	#follow(): void {
		this.#manifests.observe(
			this.#registry && this.type
				? observeActive<GwSlotManifest>(this.#registry, this.type, hostArgs(this))
				: undefined,
		);
	}

	async #build(manifests: readonly GwSlotManifest[]): Promise<void> {
		const generation = ++this.#generation;
		if (this.single) return this.#buildFirst(manifests, generation);
		this.#forget(manifests);
		const elements = await Promise.all(manifests.map((manifest) => this.#element(manifest)));
		if (generation !== this.#generation) return;
		this._elements = elements.filter((element) => element !== undefined);
	}

	// One that does not load must not leave the region empty: a workspace is all there is to see.
	async #buildFirst(manifests: readonly GwSlotManifest[], generation: number): Promise<void> {
		let element: HTMLElement | undefined;
		let tried = 0;
		while (!element && tried < manifests.length) {
			element = await this.#element(manifests[tried++]!);
			if (generation !== this.#generation) return;
		}
		this.#forget(manifests.slice(0, tried));
		this._elements = element ? [element] : [];
	}

	#forget(keep: readonly GwSlotManifest[]): void {
		for (const manifest of this.#created.keys()) {
			if (!keep.includes(manifest)) this.#created.delete(manifest);
		}
	}

	// One element per manifest. The pending promise is cached, so overlapping builds load it only once.
	#element(manifest: GwSlotManifest): Promise<HTMLElement | undefined> {
		let pending = this.#created.get(manifest);
		if (!pending) {
			pending = this.#create(manifest);
			this.#created.set(manifest, pending);
		}
		return pending;
	}

	async #create(manifest: GwSlotManifest): Promise<HTMLElement | undefined> {
		try {
			await manifest.element?.();
			const elementName = manifest.elementName ?? DEFAULT_ELEMENT_NAMES.get(manifest.type);
			if (!elementName) {
				throw new Error(`It has no "elementName", and the type "${manifest.type}" has no default element.`);
			}
			const element = document.createElement(elementName) as HTMLElement & { manifest?: GwSlotManifest };
			element.manifest = manifest;
			return element;
		} catch (error) {
			console.error(`Could not load the element of extension "${manifest.alias}".`, error);
			return undefined;
		}
	}
}

customElements.define('gw-extension-slot', GwExtensionSlotElement);

declare global {
	interface HTMLElementTagNameMap {
		'gw-extension-slot': GwExtensionSlotElement;
	}
}
