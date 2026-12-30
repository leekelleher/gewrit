import { css, html, LitElement } from 'lit';
import type { PropertyValues } from 'lit';
import { repeat } from 'lit/directives/repeat.js';
import { observeActive } from '../conditions/conditions.ts';
import { ContextConsumer } from '../context/context.ts';
import { hostArgs } from '../context/host-args.ts';
import { groupManifests } from '../extension-registry/group-manifests.ts';
import type { GwConditional, GwGroupable, GwManifest } from '../extension-registry/manifest.ts';
import type { GwGroupManifest } from '../extension-registry/manifest-types.ts';
import { GwLocalizeController } from '../localization/localize.controller.ts';
import { GW_EXTENSION_REGISTRY_CONTEXT } from '../extension-registry/registry.ts';
import type { GwExtensionRegistry } from '../extension-registry/registry.ts';
import { GwObserveController } from '../observe/observe.controller.ts';
import '../toolbar/toolbar-button.element.ts';

/** A manifest a slot can render. Without `elementName`, the slot uses the default element of the manifest's type. */
interface GwSlotManifest extends GwManifest, GwConditional, GwGroupable {
	elementName?: string;
	element?: () => Promise<unknown>;
}

const DEFAULT_ELEMENT_NAMES = new Map([['toolbarItem', 'gw-toolbar-button']]);

/**
 * Renders an element for every registered manifest of one type, highest weight first.
 * With `single`, it renders only the first one that loads. Each element gets its manifest as `.manifest`.
 * A manifest whose `conditions` are not all true is left out, until they are.
 * The elements of a `group` are together in a box with the role `group`, which hides while all of them are hidden.
 */
export class GwExtensionSlotElement extends LitElement {
	static override properties = {
		type: { type: String },
		single: { type: Boolean },
		_items: { state: true },
	};

	// The slot adds no box of its own: its elements lay out as children of the region. A group is a box, with the gap
	// of the region and a line between it and what is next to it.
	static override styles = css`
		:host {
			display: contents;
			gap: inherit;
		}

		[role='group'] {
			display: flex;
			align-items: center;
			gap: inherit;
			padding-inline: 0.5rem;
			border-inline: 1px solid var(--gw-border, currentColor);
		}

		[role='group']:first-child {
			padding-inline-start: 0;
			border-inline-start: none;
		}

		[role='group']:last-child {
			padding-inline-end: 0;
			border-inline-end: none;
		}

		/* Two groups next to each other share one line. */
		[role='group']:has(> :not([hidden])) + [role='group'] {
			padding-inline-start: 0;
			border-inline-start: none;
		}

		[role='group']:not(:has(> :not([hidden]))) {
			display: none;
		}
	`;

	declare type: string;
	declare single: boolean;
	declare _items: { manifest: GwSlotManifest; element: HTMLElement }[];

	#registry?: GwExtensionRegistry;
	#generation = 0;
	readonly #created = new Map<GwSlotManifest, Promise<HTMLElement | undefined>>();
	readonly #manifests = new GwObserveController<readonly GwSlotManifest[]>(this, undefined, (manifests) => {
		void this.#build(manifests);
	});

	readonly #groups = new GwObserveController<readonly GwGroupManifest[]>(this);
	readonly #localize = new GwLocalizeController(this);

	// The context arrives when the element connects. Its callback runs again if the provider changes.
	protected readonly registryConsumer = new ContextConsumer(this, {
		context: GW_EXTENSION_REGISTRY_CONTEXT,
		callback: (registry) => {
			this.#registry = registry;
			this.#groups.observe(registry.byType('group'));
			this.#follow();
		},
	});

	constructor() {
		super();
		this.type = '';
		this.single = false;
		this._items = [];
	}

	protected override willUpdate(changed: PropertyValues<this>): void {
		if (changed.has('type')) this.#follow();
		else if (changed.has('single')) void this.#build(this.#manifests.value ?? []);
	}

	protected override render() {
		const elements = new Map(this._items.map(({ manifest, element }) => [manifest, element]));
		const sections = groupManifests([...elements.keys()], this.single ? [] : (this.#groups.value ?? []));
		return html`${repeat(
			sections,
			({ group, manifests }) => group ?? manifests[0],
			({ group, manifests }) => {
				const items = manifests.map((manifest) => elements.get(manifest));
				if (!group) return items;
				return html`<div role="group" aria-label=${this.#localize.string(group.meta?.label ?? group.name)}>
					${items}
				</div>`;
			},
		)}`;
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
		this._items = manifests.flatMap((manifest, index) => {
			const element = elements[index];
			return element ? [{ manifest, element }] : [];
		});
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
		this._items = element ? [{ manifest: manifests[tried - 1]!, element }] : [];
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
