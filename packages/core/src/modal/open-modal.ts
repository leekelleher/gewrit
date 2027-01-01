import { consumeOnce } from '../context/consume-once.ts';
import type { GwModalManifest } from '../extension-registry/manifest-types.ts';
import { GW_EXTENSION_REGISTRY_CONTEXT } from '../extension-registry/registry.ts';
import { GW_MODAL_MANAGER_CONTEXT } from './modal-manager.ts';
import type { GwModalEntry, GwModalOptions } from './modal-manager.ts';

/**
 * Names a `modal` extension, and carries the types of its data and its result.
 *
 *     export const CONFIRM_MODAL = new GwModalToken<{ question: string }, boolean>('My.Modal.Confirm');
 *     const confirmed = await openModal(this, CONFIRM_MODAL, { question: 'Delete it?' });
 */
export class GwModalToken<Data = undefined, Value = undefined> {
	readonly alias: string;
	readonly defaults: Omit<GwModalOptions, 'label'>;

	// The type arguments only exist for `openModal()`. They are not used at runtime.
	declare readonly _types?: { data: Data; value: Value };

	constructor(alias: string, defaults: Omit<GwModalOptions, 'label'> = {}) {
		this.alias = alias;
		this.defaults = defaults;
	}
}

/** What `openModal()` sets on the modal element as `.modal`. */
export interface GwModalHandle<Value = undefined> {
	/** Close the modal. `value` becomes the result of `openModal()`. */
	close(value?: Value): void;
}

/**
 * Open a modal by token. The modal element gets `.data` and `.modal` (and `.manifest`).
 * The promise resolves to the value the modal closed with, or to `undefined` when it was dismissed (Escape).
 * It never rejects for a dismissed modal. It rejects when `host` is outside the app, the token has no `modal`
 * extension, or the element cannot load.
 */
export async function openModal<Data, Value>(
	host: HTMLElement,
	token: GwModalToken<Data, Value>,
	data?: Data,
): Promise<Value | undefined> {
	const registry = consumeOnce(host, GW_EXTENSION_REGISTRY_CONTEXT);
	const modals = consumeOnce(host, GW_MODAL_MANAGER_CONTEXT);

	const manifest = registry.get<GwModalManifest>(token.alias);
	if (manifest?.type !== 'modal') throw new Error(`There is no modal "${token.alias}".`);
	await manifest.element?.();

	const element = document.createElement(manifest.elementName) as HTMLElement & {
		manifest?: GwModalManifest;
		data?: Data;
		modal?: GwModalHandle<Value>;
	};
	element.manifest = manifest;
	element.data = data;
	const handle = modals.open<Value>(element, {
		layout: token.defaults.layout,
		lightDismiss: token.defaults.lightDismiss,
		label: manifest.meta?.label ?? manifest.name,
	});
	element.modal = { close: (value) => handle.close(value) };
	return handle.closed;
}

type ModalElement = HTMLElement & { manifest?: GwModalManifest };

/** The open modal with this alias, if any. The newest one when there are several. */
export function findModal(host: HTMLElement, alias: string): GwModalEntry | undefined {
	return consumeOnce(host, GW_MODAL_MANAGER_CONTEXT)
		.entries.get()
		.findLast((entry) => (entry.element as ModalElement).manifest?.alias === alias);
}

/** Is a modal open? With an `alias`, is that modal open? It rejects when `host` is outside the app. */
export function isModalOpen(host: HTMLElement, alias?: string): boolean {
	return alias === undefined
		? consumeOnce(host, GW_MODAL_MANAGER_CONTEXT).entries.get().length > 0
		: findModal(host, alias) !== undefined;
}
