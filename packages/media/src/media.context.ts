import { GW_SETTINGS_CONTEXT, peek, State, stay } from '@gewrit/core';
import type { GwContextFactory } from '@gewrit/core';
import { mediaClient } from './client.ts';
import { prepare } from './prepare.ts';
import { GW_MEDIA_CONTEXT } from './token.ts';
import type { MediaContext } from './token.ts';

/** A status goes by itself after a few seconds, so an upload that takes longer shows it again. */
const AGAIN = 3000;

const create: GwContextFactory = ({ host, consume }) => {
	const settings = consume(GW_SETTINGS_CONTEXT);
	// A notification is asked for from inside the app, by an element that stays.
	const anchor = document.createElement('span');
	host.append(anchor);
	// The URL is checked when it is used, so that a wrong one shows as a message.
	const client = () => mediaClient(String(settings.get('media.url')));
	const revision = new State(0);
	const changed = () => revision.set(revision.get() + 1);

	const media: MediaContext = {
		host: anchor,
		revision,
		list: () => client().list(),
		async remove(name) {
			await client().remove(name);
			changed();
		},
		async upload(files, { pasted } = {}) {
			const show = () => peek(anchor, { message: '#media_uploading' });
			let status = show();
			const timer = setInterval(() => (status = show()), AGAIN);
			const taken = [];
			for (const file of files) {
				try {
					const { name, blob } = await prepare(file, { pasted });
					taken.push(await client().upload(name, blob));
					changed();
				} catch (error) {
					stay(anchor, {
						headline: '#media_upload_failed',
						message: `${file.name}: ${(error as Error).message}`,
						color: 'danger',
					});
				}
			}
			clearInterval(timer);
			status.close();
			return taken;
		},
	};
	return { context: GW_MEDIA_CONTEXT, value: media, stop: () => anchor.remove() };
};

export default create;
