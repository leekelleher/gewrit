import { css, html, LitElement, nothing } from 'lit';
import { evaluateConditions } from '../conditions/conditions.ts';
import { hostArgs } from '../context/host-args.ts';
import { ContextConsumer } from '../context/context.ts';
import type { GwPaletteRow, GwPaletteSourceManifest } from '../extension-registry/manifest-types.ts';
import { GW_EXTENSION_REGISTRY_CONTEXT } from '../extension-registry/registry.ts';
import type { GwExtensionRegistry } from '../extension-registry/registry.ts';
import '../icons/icon.element.ts';
import { GwLocalizeController } from '../localization/localize.controller.ts';
import type { GwModalHandle } from '../modal/open-modal.ts';
import { GwObserveController } from '../observe/observe.controller.ts';
import { matches } from './filter.ts';
import { ifDefined } from 'lit/directives/if-defined.js';

/** The keys that move the active row. */
const MOVING_KEYS = ['ArrowDown', 'ArrowUp', 'PageDown', 'PageUp'];

/** The rows of one mode, by source. */
interface Loaded {
	groups: (readonly GwPaletteRow[])[];
	failed: boolean;
}

/**
 * The content of the command palette: a search field and a list. What the user types decides the mode: a prefix that
 * a `paletteSource` names (such as `>`) shows the rows of the sources with that prefix, and anything else shows the
 * rows of the sources without one. Each word of the rest must be in the label or the detail of a row.
 * It gets `.data` and `.modal` from `openModal()`, and closes with the row the user chose.
 * The focus stays in the field: the arrow keys move the active row, PageUp and PageDown move it by a page, Enter
 * chooses it. Home and End stay with the text.
 */
export class GwCommandPaletteElement extends LitElement {
	static override properties = {
		data: { attribute: false },
		modal: { attribute: false },
		query: { attribute: false },
		_loaded: { state: true },
		_active: { state: true },
	};

	static override styles = css`
		:host {
			display: block;
			width: min(40rem, 90vw);
			padding: 0.75rem;
			box-sizing: border-box;
		}

		input {
			display: block;
			width: 100%;
			box-sizing: border-box;
			padding: 0.5rem;
			color: inherit;
			background: var(--gw-bg, Canvas);
			border: 1px solid var(--gw-border, currentColor);
			border-radius: 0.25rem;
			font: inherit;
		}

		/* With the border of the field, it reads as a ring of 2px. */
		input:focus-visible {
			outline: 1px solid var(--gw-border, currentColor);
		}

		ul {
			margin: 0;
			padding: 0;
			list-style: none;
		}

		#list {
			max-height: min(27rem, 70vh);
			margin-block-start: 0.5rem;
			overflow-y: auto;
			scrollbar-width: thin;
		}

		.heading {
			padding: 0.5rem 0.5rem 0.25rem;
			font-size: 0.75em;
			text-align: end;
			opacity: 0.7;
		}

		/* Only the rows are flex boxes: the li around a group must stack its heading above its rows. */
		li[role='option'] {
			display: flex;
			align-items: center;
			justify-content: space-between;
			gap: 1rem;
			padding: 0.25rem 0.5rem;
			border: 1px solid transparent;
			border-radius: 0.25rem;
			cursor: pointer;
		}

		li[aria-selected='true'] {
			border-color: var(--gw-border, currentColor);
		}

		li[aria-disabled='true'] {
			opacity: 0.4;
			cursor: default;
		}

		.label {
			display: inline-flex;
			align-items: center;
			gap: 0.5rem;
			min-width: 0;
			overflow-wrap: anywhere;
		}

		/* Keeps the labels of rows without an icon in line with the others. */
		.no-icon {
			flex: none;
			width: 1em;
			height: 1em;
		}

		small {
			opacity: 0.75;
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

		p {
			margin: 0.5rem 0 0;
			opacity: 0.75;
		}

		.error {
			color: var(--gw-danger);
			opacity: 1;
		}

		/* The count of the rows is for screen readers only. */
		.count {
			position: absolute;
			width: 1px;
			height: 1px;
			margin: -1px;
			padding: 0;
			overflow: hidden;
			clip-path: inset(50%);
			white-space: nowrap;
		}
	`;

	declare data?: { query: string };
	declare modal?: GwModalHandle<GwPaletteRow>;
	/** What is in the search field. Set it to switch mode: `>` for the commands, an empty text for the rest. */
	declare query: string;
	declare _loaded: ReadonlyMap<string, Loaded>;
	declare _active?: GwPaletteRow;

	readonly #localize = new GwLocalizeController(this);
	readonly #sources = new GwObserveController<readonly GwPaletteSourceManifest[]>(this, undefined, () => this.#reset());
	readonly #requested = new Set<string>();
	#registry?: GwExtensionRegistry;
	#stops: (() => void)[] = [];
	#generation = 0;

	constructor() {
		super();
		this.query = '';
		this._loaded = new Map();
		// The registry arrives when the element connects.
		new ContextConsumer(this, {
			context: GW_EXTENSION_REGISTRY_CONTEXT,
			callback: (registry) => {
				this.#registry = registry;
				this.#sources.observe(registry.byType('paletteSource'));
			},
		});
	}

	/** The prefix of the mode: the longest prefix of a source that the query starts with, or an empty text. */
	get mode(): string {
		const prefixes = (this.#sources.value ?? []).flatMap((source) => (source.meta?.prefix ? [source.meta.prefix] : []));
		return prefixes.filter((prefix) => this.query.startsWith(prefix)).sort((a, b) => b.length - a.length)[0] ?? '';
	}

	override disconnectedCallback(): void {
		super.disconnectedCallback();
		// No new rows: the rows that are on their way are for nobody, and the rows that were followed can go.
		this.#release();
	}

	protected override willUpdate(changed: Map<PropertyKey, unknown>): void {
		if (changed.has('data')) this.query = this.data?.query ?? '';
		void this.#load(this.mode);
	}

	protected override updated(changed: Map<PropertyKey, unknown>): void {
		if (changed.has('query')) this.renderRoot.querySelector('input')?.focus();
		this.renderRoot.querySelector('[aria-selected="true"]')?.scrollIntoView({ block: 'nearest' });
	}

	/** Let go of the rows: stop following them, and ignore the rows that are on their way. */
	#release(): void {
		this.#generation++;
		this.#requested.clear();
		for (const stop of this.#stops) stop();
		this.#stops = [];
	}

	/** The sources changed: ask for the rows again. */
	#reset(): void {
		this.#release();
		this._loaded = new Map();
	}

	async #load(mode: string): Promise<void> {
		if (this.#requested.has(mode)) return;
		this.#requested.add(mode);
		const generation = this.#generation;
		const ctx = hostArgs(this);
		const manifests = (this.#sources.value ?? []).filter((source) => (source.meta?.prefix ?? '') === mode);
		// The groups keep the order of the sources, whichever answers first.
		const answers = await Promise.all(
			manifests.map(async (manifest) => {
				try {
					// A source whose conditions are false gives no rows.
					if (!(await evaluateConditions(this.#registry!, manifest.conditions, ctx))) return [];
					const { default: api } = await manifest.api();
					// The palette closed, or the sources changed: there is nobody to ask the rows for.
					if (generation !== this.#generation) return undefined;
					return await api.rows(ctx);
				} catch (error) {
					console.error(`The palette source "${manifest.alias}" failed.`, error);
					return undefined;
				}
			}),
		);
		const loaded: Loaded = {
			groups: answers.filter((answer) => answer !== undefined),
			failed: answers.includes(undefined),
		};
		// The sources changed while the rows loaded: these rows are for the old sources.
		if (generation !== this.#generation) return;
		// A row can say it is not enabled now. Follow it, so the list shows when that changes.
		for (const rows of loaded.groups) {
			for (const row of rows) {
				const stop = row.enabled?.subscribe(() => this.requestUpdate(), { immediate: false });
				if (stop) this.#stops.push(stop);
			}
		}
		this._loaded = new Map(this._loaded).set(mode, loaded);
	}

	#text(row: GwPaletteRow): string {
		return row.translate ? this.#localize.string(row.label) : row.label;
	}

	/**
	 * The rows that are next to each other and share a group, each with the heading of the group, if it has one.
	 * There are headings only when the rows of the mode are in two or more groups: one group needs no name.
	 */
	#sections(
		visible: readonly GwPaletteRow[],
		headings: boolean,
	): { heading?: string; rows: { row: GwPaletteRow; index: number }[] }[] {
		const sections: { group?: string; heading?: string; rows: { row: GwPaletteRow; index: number }[] }[] = [];
		visible.forEach((row, index) => {
			const last = sections.at(-1);
			if (last && last.group === row.group) last.rows.push({ row, index });
			else {
				const heading =
					!headings || row.group === undefined
						? undefined
						: row.translate
							? this.#localize.string(row.group)
							: row.group;
				sections.push({ group: row.group, heading, rows: [{ row, index }] });
			}
		});
		return sections;
	}

	/** The rows of the mode that the query lets through, in order. */
	#visible(mode: string): GwPaletteRow[] | undefined {
		const loaded = this._loaded.get(mode);
		if (!loaded) return undefined;
		const filter = this.query.slice(mode.length);
		return loaded.groups.flat().filter((row) => matches([this.#text(row), row.detail ?? ''], filter));
	}

	readonly #isEnabled = (row: GwPaletteRow): boolean => row.enabled?.get() !== false;

	/** The row that is active: the one the user moved to, as long as it can be chosen, or else the first that can. */
	#current(visible: readonly GwPaletteRow[]): GwPaletteRow | undefined {
		return this._active && visible.includes(this._active) && this.#isEnabled(this._active)
			? this._active
			: visible.find(this.#isEnabled);
	}

	#choose(row: GwPaletteRow): void {
		if (this.#isEnabled(row)) this.modal?.close(row);
	}

	#onInput(event: Event): void {
		this.query = (event.target as HTMLInputElement).value;
		this._active = undefined;
	}

	#onKeydown(event: KeyboardEvent): void {
		// An input method uses Enter and the arrow keys to choose text.
		if (event.isComposing) return;
		const visible = this.#visible(this.mode) ?? [];
		const current = this.#current(visible);
		if (event.key === 'Enter') {
			event.preventDefault();
			if (current) this.#choose(current);
			return;
		}
		if (!MOVING_KEYS.includes(event.key)) return;
		event.preventDefault();
		const choices = visible.filter(this.#isEnabled);
		if (choices.length === 0) return;
		const index = choices.indexOf(current!);
		const direction = event.key.endsWith('Down') ? 1 : -1;
		// The arrow keys go round the rows. A page goes up or down by the rows in view, and stops at the ends.
		this._active = event.key.startsWith('Arrow')
			? choices[(index + direction + choices.length) % choices.length]
			: choices[Math.min(Math.max(index + direction * this.#pageSize(), 0), choices.length - 1)];
	}

	/** How many rows are in view. */
	#pageSize(): number {
		const list = this.renderRoot.querySelector<HTMLElement>('#list')!;
		const row = list.querySelector<HTMLElement>('[role="option"]')!;
		return Math.max(1, Math.floor(list.clientHeight / row.offsetHeight));
	}

	protected override render() {
		const mode = this.mode;
		const visible = this.#visible(mode);
		const current = visible && this.#current(visible);
		const placeholder = this.#localize.term('gw_palette_placeholder');
		// One live region, always there: a screen reader reads it when its text changes. The count is not shown.
		const status = !visible
			? this.#localize.term('gw_palette_loading')
			: visible.length === 0
				? this.#localize.term('gw_palette_empty')
				: this.#localize.term('gw_palette_count', visible.length);
		const headings =
			new Set(
				this._loaded
					.get(mode)
					?.groups.flat()
					.map((row) => row.group),
			).size > 1;
		return html`<input
				type="text"
				name="query"
				role="combobox"
				aria-expanded="true"
				aria-controls="list"
				aria-autocomplete="list"
				aria-activedescendant=${current ? `row-${visible.indexOf(current)}` : nothing}
				aria-label=${placeholder}
				placeholder=${placeholder}
				autocomplete="off"
				spellcheck="false"
				.value=${this.query}
				@input=${this.#onInput}
				@keydown=${this.#onKeydown}
			/>
			${
				this._loaded.get(mode)?.failed
					? html`<p class="error" role="alert">${this.#localize.term('gw_palette_failed')}</p>`
					: nothing
			}
			<ul id="list" role="listbox" tabindex="-1" aria-label=${this.#localize.term('gw_palette_commands')}>
				${this.#sections(visible ?? [], headings).map(
					({ heading, rows }, section) =>
						html`<li role="presentation">
							${heading ? html`<div class="heading" id="group-${section}">${heading}</div>` : nothing}
							<ul role=${heading ? 'group' : 'presentation'} aria-labelledby=${heading ? `group-${section}` : nothing}>
								${rows.map(({ row, index }) => {
									const enabled = this.#isEnabled(row);
									return html`<li
										id="row-${index}"
										role="option"
										aria-selected=${row === current ? 'true' : 'false'}
										aria-disabled=${enabled ? 'false' : 'true'}
										@click=${() => this.#choose(row)}
									>
										<span class="label">
											${row.icon ? html`<gw-icon name=${row.icon}></gw-icon>` : html`<span class="no-icon" aria-hidden="true"></span>`}${this.#text(row)}
											${row.detail ? html`<small>${row.detail}</small>` : nothing}
										</span>
										${row.shortcut ? html`<kbd>${row.shortcut}</kbd>` : nothing}
									</li>`;
								})}
							</ul>
						</li>`,
				)}
			</ul>
			<p role="status" class=${ifDefined(visible?.length ? 'count' : undefined)}>${status}</p>`;
	}
}

customElements.define('gw-command-palette', GwCommandPaletteElement);

declare global {
	interface HTMLElementTagNameMap {
		'gw-command-palette': GwCommandPaletteElement;
	}
}
