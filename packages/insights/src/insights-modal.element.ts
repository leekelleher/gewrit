import { css, html, LitElement } from 'lit';
import {
	ContextConsumer,
	GW_EXTENSION_REGISTRY_CONTEXT,
	GwLocalizeController,
	GwObserveController,
} from '@gewrit/core';
import type { GwExtensionRegistry, GwManifest } from '@gewrit/core';

/** The content of the insights dialog: every registered extension, by package. Those of the core are last. */
export class GwInsightsModalElement extends LitElement {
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
			flex-wrap: wrap;
			align-items: baseline;
			justify-content: space-between;
			column-gap: 1rem;
			padding: 0.25rem 0.5rem;
		}

		.type,
		.alias {
			font-size: 0.75em;
			opacity: 0.7;
		}

		.alias {
			flex-basis: 100%;
			overflow-wrap: anywhere;
		}
	`;

	readonly #localize = new GwLocalizeController(this);
	readonly #manifests = new GwObserveController<readonly GwManifest[]>(this);
	#registry?: GwExtensionRegistry;

	// The registry arrives when the element connects.
	protected readonly registryConsumer = new ContextConsumer(this, {
		context: GW_EXTENSION_REGISTRY_CONTEXT,
		callback: (registry) => {
			this.#registry = registry;
			this.#manifests.observe(registry.all());
		},
	});

	// The list takes the focus, so that the arrow keys scroll it.
	protected override firstUpdated(): void {
		this.renderRoot.querySelector<HTMLElement>('#list')!.focus();
	}

	/** The extensions of each package, in the order of registration. The core registers without a package. */
	#sections(): [string | undefined, GwManifest[]][] {
		const packages = new Map<string | undefined, GwManifest[]>();
		for (const manifest of this.#manifests.value ?? []) {
			const name = this.#registry!.packageOf(manifest.alias);
			if (!packages.has(name)) packages.set(name, []);
			packages.get(name)!.push(manifest);
		}
		return [...packages].sort(([a], [b]) => Number(a === undefined) - Number(b === undefined));
	}

	protected override render() {
		return html`<strong id="title">${this.#localize.term('insights_title')}</strong>
			<div id="list" role="group" tabindex="0" aria-labelledby="title">
				${this.#sections().map(
					([name, manifests], index) =>
						html`<h3 id="package-${index}">${name ?? this.#localize.term('insights_core')} (${manifests.length})</h3>
							<ul aria-labelledby="package-${index}">
								${manifests.map(
									(manifest) =>
										html`<li>
											<span>${manifest.name}</span>
											<span class="type">${manifest.type}</span>
											<span class="alias">${manifest.alias}</span>
										</li>`,
								)}
							</ul>`,
				)}
			</div>`;
	}
}

customElements.define('gw-insights-modal', GwInsightsModalElement);

declare global {
	interface HTMLElementTagNameMap {
		'gw-insights-modal': GwInsightsModalElement;
	}
}
