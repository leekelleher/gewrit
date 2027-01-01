import { css, html, LitElement } from 'lit';
import { repeat } from 'lit/directives/repeat.js';
import {
	ContextConsumer,
	GW_EXTENSION_REGISTRY_CONTEXT,
	GwLocalizeController,
	GwObserveController,
} from '@gewrit/core';
import type { GwExtensionRegistry, GwManifest } from '@gewrit/core';

/** The version of Gewrit and the address of its repository. The build puts them here. */
declare const __GEWRIT_VERSION__: string;
declare const __GEWRIT_REPOSITORY__: string;

/** A file of the repository as it was in this version. */
const file = (path: string) => `${__GEWRIT_REPOSITORY__}/blob/${__GEWRIT_VERSION__}/${path}`;

/** The links, by term. */
const LINKS: [string, string][] = [
	['colophon_repository', __GEWRIT_REPOSITORY__],
	['colophon_changelog', file('CHANGELOG.md')],
	['colophon_licence', file('LICENSE')],
	['colophon_notices', file('apps/editor/src/public/THIRD-PARTY-NOTICES.md')],
];

/**
 * The content of the "About Gewrit" dialog: the version and the links, and then every registered extension by package,
 * those of the core last. One package is open at a time, so the dialog stays short.
 */
export class GwColophonModalElement extends LitElement {
	static override styles = css`
		:host {
			display: block;
			width: min(32rem, 90vw);
			padding: 1rem 1.25rem;
			box-sizing: border-box;
		}

		#head {
			display: flex;
			justify-content: space-between;
			align-items: baseline;
			gap: 1rem;
		}

		p {
			margin: 0.5rem 0 0;
		}

		#version,
		#links {
			font-size: 0.75em;
		}

		a {
			color: inherit;
		}

		h2 {
			margin: 1rem 0 0.25rem;
			font-size: 1em;
		}

		/* It holds the closed rows of the default app, and does not grow: the dialog stays where it is. */
		#list {
			height: min(18rem, 50vh);
			overflow-y: auto;
			scrollbar-width: thin;
		}

		summary {
			padding: 0.25rem 0.5rem;
			cursor: pointer;
		}

		ul {
			margin: 0;
			padding: 0;
			list-style: none;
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

	// The first package takes the focus, and not the first link: Enter must not leave the app by accident.
	protected override firstUpdated(): void {
		this.renderRoot.querySelector('summary')?.focus();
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

	/** The row above closes when another opens, which can move the new one out of view. */
	#reveal(event: Event): void {
		const details = event.target as HTMLDetailsElement;
		if (details.open) details.scrollIntoView({ block: 'start' });
	}

	protected override render() {
		const sections = this.#sections();
		return html`<div id="head">
				<strong id="title">${this.#localize.term('colophon_title')}</strong>
				<span id="version">${__GEWRIT_VERSION__}</span>
			</div>
			<p id="tagline">${this.#localize.term('colophon_tagline')}</p>
			<p id="links">
				${LINKS.map(
					([term, url], index) =>
						html`${index ? ' · ' : ''}<a href=${url} target="_blank" rel="noopener">${this.#localize.term(term)}</a>`,
				)}
			</p>
			<h2>${this.#localize.term('colophon_extensions')} (${this.#manifests.value?.length ?? 0})</h2>
			<div id="list">
				${repeat(
					sections,
					([name]) => name,
					([name, manifests]) =>
						html`<details name="package" @toggle=${this.#reveal}>
							<summary>${name ?? this.#localize.term('colophon_core')} (${manifests.length})</summary>
							<ul>
								${manifests.map(
									(manifest) =>
										html`<li>
											<span>${manifest.name}</span>
											<span class="type">${manifest.type}</span>
											<span class="alias">${manifest.alias}</span>
										</li>`,
								)}
							</ul>
						</details>`,
				)}
			</div>`;
	}
}

customElements.define('gw-colophon-modal', GwColophonModalElement);

declare global {
	interface HTMLElementTagNameMap {
		'gw-colophon-modal': GwColophonModalElement;
	}
}
