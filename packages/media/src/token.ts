import { createGwContext } from '@gewrit/core';
import type { State } from '@gewrit/core';
import type { MediaImage } from './client.ts';

/** The `panel` with the images. */
export const MEDIA_PANEL = 'Gw.Panel.Media';

/** What the panel and the paste and drop share: the server, with the messages of an upload. */
export interface MediaContext {
	/** An element inside the app that stays, to show a message from. */
	readonly host: HTMLElement;
	/** Goes up each time the images on the server changed here. */
	readonly revision: State<number>;
	list(): Promise<MediaImage[]>;
	remove(name: string): Promise<void>;
	/**
	 * Upload files one after another, and resolve to those that the server took. While it runs, the status says so.
	 * A file that fails gets a notification that stays.
	 */
	upload(files: File[], options?: { pasted?: boolean }): Promise<Pick<MediaImage, 'name' | 'url'>[]>;
}

export const GW_MEDIA_CONTEXT = createGwContext<MediaContext>('Gw.Context.Media');
