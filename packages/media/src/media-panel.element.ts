import {
	confirm,
	ContextConsumer,
	GW_TEXT_INPUT_CONTEXT,
	GwLocalizeController,
	GwObserveController,
	stay,
} from '@gewrit/core';
import type { GwPanelHandle, GwTextInputApi, GwTextInputContext } from '@gewrit/core';
import { css, html, LitElement, nothing } from 'lit';
import { repeat } from 'lit/directives/repeat.js';
import { remindAltText } from './alt-text.ts';
import type { MediaImage } from './client.ts';
import { insertImages } from './insert.ts';
import { GW_MEDIA_CONTEXT } from './token.ts';
import type { MediaContext } from './token.ts';

/** The width at which the panel of the app covers the text. */
const NARROW = '(max-width: 40rem)';

/** The images of the site: a click puts one at the caret. Images are uploaded and deleted here too. */
export class GwMediaPanelElement extends LitElement {
	static override properties = {
		panel: { attribute: false },
		_images: { state: true },
		_filter: { state: true },
		_error: { state: true },
	};

	static override styles = css`
		:host {
			display: block;
			padding: 0 1rem 1rem;
		}

		.tools {
			display: flex;
			gap: 0.5rem;
			margin-bottom: 0.75rem;
		}

		input[type='search'] {
			flex: 1;
			min-width: 0;
			padding: 0.25rem 0.5rem;
			border: 1px solid var(--gw-border);
			border-radius: 0.25rem;
			color: inherit;
			background: var(--gw-surface);
			font: inherit;
		}

		button {
			color: inherit;
			background: transparent;
			border: 1px solid var(--gw-border);
			border-radius: 0.25rem;
			padding: 0.25rem 0.5rem;
			font: inherit;
			cursor: pointer;
		}

		button:disabled {
			cursor: default;
			opacity: 0.5;
		}

		ul {
			display: grid;
			grid-template-columns: repeat(auto-fill, minmax(8rem, 1fr));
			gap: 0.5rem;
			margin: 0;
			padding: 0;
			list-style: none;
		}

		li {
			position: relative;
		}

		.insert {
			display: block;
			width: 100%;
			padding: 0.25rem;
			font-size: 0.75rem;
		}

		.insert span {
			display: block;
			overflow: hidden;
			text-overflow: ellipsis;
			white-space: nowrap;
		}

		img {
			display: block;
			width: 100%;
			aspect-ratio: 4 / 3;
			object-fit: contain;
		}

		.delete {
			position: absolute;
			top: 0.25rem;
			right: 0.25rem;
			padding: 0 0.4rem;
			background: var(--gw-surface);
		}
	`;

	/** The focus of the panel goes to the filter. */
	static override shadowRootOptions: ShadowRootInit = { mode: 'open', delegatesFocus: true };

	declare panel?: GwPanelHandle;
	declare _images?: MediaImage[];
	declare _filter: string;
	declare _error?: string;

	readonly #localize = new GwLocalizeController(this);
	readonly #input = new GwObserveController<GwTextInputApi | undefined>(this);
	readonly #revision = new GwObserveController<number>(this);
	#holder?: GwTextInputContext;
	#media?: MediaContext;
	#listed?: number;
	/** Counts the lists that were asked for, so that a late answer does not replace a newer one. */
	#request = 0;

	constructor() {
		super();
		this._filter = '';
		new ContextConsumer(this, {
			context: GW_TEXT_INPUT_CONTEXT,
			callback: (holder) => {
				this.#holder = holder;
				this.#input.observe(holder.current);
			},
		});
		new ContextConsumer(this, {
			context: GW_MEDIA_CONTEXT,
			subscribe: true,
			callback: (media) => {
				this.#media = media;
				this.#revision.observe(media.revision);
			},
		});
	}

	protected override updated(): void {
		const revision = this.#revision.value;
		if (revision === undefined || revision === this.#listed) return;
		this.#listed = revision;
		void this.#list();
	}

	async #list(): Promise<void> {
		const request = ++this.#request;
		try {
			const images = await this.#media!.list();
			if (request !== this.#request) return;
			this._images = images;
			this._error = undefined;
		} catch (error) {
			if (request === this.#request) this._error = (error as Error).message;
		}
	}

	#insert(image: MediaImage): void {
		const input = this.#holder!.current.get()!;
		remindAltText(this, insertImages(input, [image.url]));
		input.focus();
		// The text is what the user wants to see now.
		if (matchMedia(NARROW).matches) this.panel?.close();
	}

	async #delete(name: string): Promise<void> {
		const sure = await confirm(this, {
			message: this.#localize.term('media_delete_confirm', name),
			confirmLabel: '#media_delete_label',
			color: 'danger',
		});
		if (!sure) return;
		try {
			await this.#media!.remove(name);
			this.focus();
		} catch (error) {
			stay(this, { headline: '#media_delete_failed', message: (error as Error).message, color: 'danger' });
		}
	}

	#upload(event: Event): void {
		const chooser = event.target as HTMLInputElement;
		void this.#media!.upload([...chooser.files!]);
		// So that the same file can be chosen again.
		chooser.value = '';
	}

	#renderImage(image: MediaImage, disabled: boolean) {
		return html`<li>
			<button
				type="button"
				class="insert"
				aria-label=${this.#localize.term('media_insert', image.name)}
				title=${image.name}
				?disabled=${disabled}
				@click=${() => this.#insert(image)}
			>
				<img src=${image.url} alt=${image.name} loading="lazy" />
				<span>${image.name}</span>
			</button>
			<button
				type="button"
				class="delete"
				aria-label=${this.#localize.term('media_delete', image.name)}
				@click=${() => this.#delete(image.name)}
			>
				×
			</button>
		</li>`;
	}

	protected override render() {
		const filter = this._filter.toLowerCase();
		const images = this._images?.filter((image) => image.name.toLowerCase().includes(filter));
		const disabled = !this.#input.value;
		return html`
			<div class="tools">
				<input
					type="search"
					aria-label=${this.#localize.term('media_filter')}
					placeholder=${this.#localize.term('media_filter')}
					@input=${(event: Event) => (this._filter = (event.target as HTMLInputElement).value)}
				/>
				<button
					type="button"
					class="upload"
					@click=${() => this.renderRoot.querySelector<HTMLInputElement>('input[type=file]')!.click()}
				>
					${this.#localize.term('media_upload')}
				</button>
				<input
					type="file"
					multiple
					hidden
					accept="image/jpeg,image/png,image/gif,image/webp,image/avif"
					@change=${this.#upload}
				/>
			</div>
			${this._error ? html`<p role="alert">${this._error}</p>` : nothing}
			${images && !images.length ? html`<p>${this.#localize.term('media_empty')}</p>` : nothing}
			<ul>
				${repeat(
					images ?? [],
					(image) => image.name,
					(image) => this.#renderImage(image, disabled),
				)}
			</ul>
		`;
	}
}

customElements.define('gw-media-panel', GwMediaPanelElement);

declare global {
	interface HTMLElementTagNameMap {
		'gw-media-panel': GwMediaPanelElement;
	}
}
