import { css, html, LitElement, nothing } from 'lit';
import { unsafeSVG } from 'lit/directives/unsafe-svg.js';
import { ContextConsumer } from '../context/context.ts';
import type { GwIconsManifest } from '../extension-registry/manifest-types.ts';
import { GW_EXTENSION_REGISTRY_CONTEXT } from '../extension-registry/registry.ts';
import { GwObserveController } from '../observe/observe.controller.ts';
import { loadIcons } from './icon-library.ts';

/**
 * Shows an icon by name, from the `icons` extensions. It renders nothing for an unknown name.
 * The SVG takes the text colour, and the size of the text. It is filled, unless its `<svg>` has a `fill` attribute. The icon is decorative: label its button instead.
 */
export class GwIconElement extends LitElement {
	static override properties = {
		name: { type: String },
		_icons: { state: true },
	};

	static override styles = css`
		:host {
			display: inline-flex;
			width: 1em;
			height: 1em;
		}

		svg {
			width: 100%;
			height: 100%;
		}

		/* A filled icon has no fill attribute. A stroked one (such as Lucide's) sets fill="none", and keeps it. */
		svg:not([fill]) {
			fill: currentColor;
		}
	`;

	declare name: string;
	declare _icons: Record<string, string>;

	#generation = 0;
	readonly #sets = new GwObserveController<readonly GwIconsManifest[]>(this, undefined, (manifests) => {
		void this.#load(manifests);
	});

	// The registry arrives when the element connects.
	protected readonly registryConsumer = new ContextConsumer(this, {
		context: GW_EXTENSION_REGISTRY_CONTEXT,
		callback: (registry) => this.#sets.observe(registry.byType('icons')),
	});

	constructor() {
		super();
		this.name = '';
		this._icons = {};
	}

	override connectedCallback(): void {
		super.connectedCallback();
		this.setAttribute('aria-hidden', 'true');
	}

	protected override render() {
		return Object.hasOwn(this._icons, this.name) ? html`${unsafeSVG(this._icons[this.name])}` : nothing;
	}

	async #load(manifests: readonly GwIconsManifest[]): Promise<void> {
		const generation = ++this.#generation;
		const icons = await loadIcons(manifests);
		if (generation === this.#generation) this._icons = icons;
	}
}

customElements.define('gw-icon', GwIconElement);

declare global {
	interface HTMLElementTagNameMap {
		'gw-icon': GwIconElement;
	}
}
