import { consumeOnce, isModalOpen } from '@gewrit/core';
import { extensions as documents } from '@gewrit/documents/extension';
import { appHost, deepQuery, documentsOf, fakeStorage, mountApp, settle } from '@gewrit/test-utils';
import { extensions as text } from '@gewrit/text/extension';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { page, userEvent } from 'vitest/browser';
import { extensions } from './extension.ts';
import type { MediaImage } from './client.ts';
import { GW_MEDIA_CONTEXT } from './token.ts';

type App = Awaited<ReturnType<typeof mountApp>>;

let app: App;
/** The images of the fake server, newest first. */
let images: MediaImage[];
/** What the server says to an upload, when it refuses. */
let refusal: string | undefined;
/** The names of the uploads, and of the deletes. */
let uploads: string[];
let deletes: string[];
/** While set, the server waits with an upload until this settles. */
let gate: Promise<void> | undefined;

const image = (name: string): MediaImage => ({ name, url: `/assets/${name}`, size: 1 });

const json = (status: number, body: unknown) => new Response(JSON.stringify(body), { status });

function fakeServer(): void {
	images = [image('cow.png'), image('tipi.png')];
	uploads = [];
	deletes = [];
	refusal = undefined;
	gate = undefined;
	const real = globalThis.fetch;
	vi.spyOn(globalThis, 'fetch').mockImplementation(async (input, init) => {
		const url = new URL(String(input), document.baseURI);
		if (!url.pathname.endsWith('/media/')) return real(input, init);
		const name = url.searchParams.get('name')!;
		if (init?.method === 'PUT') {
			await gate;
			if (refusal) return json(415, { kind: 'failed', message: refusal });
			uploads.push(name);
			images.unshift(image(name));
			return json(200, image(name));
		}
		if (init?.method === 'DELETE') {
			if (refusal) return json(500, { kind: 'failed', message: refusal });
			deletes.push(name);
			images = images.filter((other) => other.name !== name);
			return new Response(null, { status: 204 });
		}
		return refusal ? json(500, { kind: 'failed', message: refusal }) : json(200, images);
	});
}

async function start(): Promise<void> {
	fakeServer();
	app = await mountApp(...fakeStorage().extensions, ...documents, ...text, ...extensions);
	await app.entryPoints.start();
	await vi.waitFor(() => expect(textarea()).toBeTruthy());
}

afterEach(async () => {
	await app?.entryPoints.stop();
	app?.remove();
	await page.viewport(1280, 720);
	sessionStorage.clear();
	localStorage.clear();
	vi.restoreAllMocks();
});

const textarea = () => deepQuery<HTMLTextAreaElement>(app.shadowRoot!, 'textarea')!;
const panel = () => deepQuery<HTMLElement>(app.shadowRoot!, 'gw-media-panel');
const inPanel = <T extends Element>(selector: string) => panel()!.shadowRoot!.querySelector<T>(selector);
const names = () => [...(panel()?.shadowRoot!.querySelectorAll('li img') ?? [])].map((img) => img.getAttribute('alt'));
const insertButton = (name: string) => inPanel<HTMLButtonElement>(`button[aria-label="Insert ${name}"]`)!;
const deleteButton = (name: string) => inPanel<HTMLButtonElement>(`button[aria-label="Delete ${name}"]`)!;
const notices = () => deepQuery(app.shadowRoot!, 'gw-notification')?.shadowRoot!.textContent ?? '';
const status = () => app.notifications.statuses.get().at(-1)?.data.message;

async function write(value: string, start = value.length, end = start): Promise<void> {
	textarea().focus();
	await userEvent.fill(textarea(), value);
	textarea().setSelectionRange(start, end);
}

async function openPanel(): Promise<void> {
	await app.commands.execute('Gw.Command.Media.Library', appHost(app));
	await vi.waitFor(() => expect(names()).toHaveLength(images.length));
}

const png = (name: string) => new File(['x'], name, { type: 'image/png' });

/** Paste or drop files on an element, as the browser does. Returns whether the event was taken. */
function transfer(type: 'paste' | 'drop' | 'dragover', target: Element, files: File[], plain = '') {
	const data = new DataTransfer();
	for (const file of files) data.items.add(file);
	if (plain) data.setData('text/plain', plain);
	const event =
		type === 'paste'
			? new ClipboardEvent('paste', { clipboardData: data, bubbles: true, composed: true, cancelable: true })
			: new DragEvent(type, { dataTransfer: data, bubbles: true, composed: true, cancelable: true });
	const taken = !target.dispatchEvent(event);
	return { taken, data };
}

describe('the media panel', () => {
	it('opens with Mod+K I, shows the images, and filters them', async () => {
		await start();
		await write('');
		await userEvent.keyboard('{Control>}k{/Control}i');
		await vi.waitFor(() => expect(names()).toEqual(['cow.png', 'tipi.png']));
		const filter = inPanel<HTMLInputElement>('input[type=search]')!;
		await userEvent.fill(filter, 'TIP');
		expect(names()).toEqual(['tipi.png']);
		await userEvent.fill(filter, 'nothing');
		await vi.waitFor(() => expect(panel()!.shadowRoot!.textContent).toContain('No images.'));
	});

	it('inserts an image at the caret, gives the text the focus, and stays open', async () => {
		await start();
		await write('a ');
		await openPanel();
		insertButton('cow.png').click();
		expect(textarea().value).toBe('a ![](/assets/cow.png)');
		expect(app.textInput.current.get()!.getSelection().start).toBe(4);
		expect(panel()).toBeTruthy();
		insertButton('tipi.png').click();
		expect(textarea().value).toBe('a ![](/assets/cow.png)\n![](/assets/tipi.png)');
	});

	it('closes after an insert where it covers the text', async () => {
		await start();
		await page.viewport(400, 700);
		await write('');
		await openPanel();
		insertButton('cow.png').click();
		await vi.waitFor(() => expect(panel()).toBeNull());
		expect(textarea().value).toBe('![](/assets/cow.png)');
	});

	it('cannot insert without a text input', async () => {
		await start();
		await openPanel();
		app.textInput.current.set(undefined);
		await vi.waitFor(() => expect(insertButton('cow.png').disabled).toBe(true));
	});

	it('uploads the chosen files, and shows them first without inserting them', async () => {
		await start();
		await write('text');
		await openPanel();
		const chooser = inPanel<HTMLInputElement>('input[type=file]')!;
		const click = vi.spyOn(chooser, 'click').mockImplementation(() => {});
		inPanel<HTMLButtonElement>('button.upload')!.click();
		expect(click).toHaveBeenCalled();
		await userEvent.upload(chooser, [png('a.png'), png('b.png')]);
		await vi.waitFor(() => expect(names()).toEqual(['b.png', 'a.png', 'cow.png', 'tipi.png']));
		expect(uploads).toEqual(['a.png', 'b.png']);
		expect(textarea().value).toBe('text');
	});

	it('deletes an image after the user confirmed it', async () => {
		await start();
		await openPanel();
		const answer = async (button: string) => {
			await vi.waitFor(() => expect(isModalOpen(appHost(app), 'Gw.Modal.Confirm')).toBe(true));
			await settle();
			deepQuery<HTMLButtonElement>(app.shadowRoot!, `gw-confirm-modal`)!
				.shadowRoot!.querySelector<HTMLButtonElement>(`button.${button}`)!
				.click();
			await settle();
		};
		deleteButton('cow.png').click();
		await answer('cancel');
		expect(deletes).toEqual([]);
		deleteButton('cow.png').click();
		await answer('confirm');
		await vi.waitFor(() => expect(names()).toEqual(['tipi.png']));
		expect(deletes).toEqual(['cow.png']);

		refusal = 'The image could not be deleted.';
		deleteButton('tipi.png').click();
		await answer('confirm');
		await vi.waitFor(() => expect(notices()).toContain('The image could not be deleted.'));
		expect(names()).toEqual(['tipi.png']);
	});

	it('keeps the newest list when an older answer comes late', async () => {
		await start();
		await openPanel();
		const fetch = vi.mocked(globalThis.fetch);
		const server = fetch.getMockImplementation()!;
		let release!: () => void;
		const late = new Promise<void>((resolve) => (release = resolve));
		// The list after the first delete answers only after the list after the second one.
		let lists = 0;
		fetch.mockImplementation(async (input, init) => {
			const answer = await server(input, init);
			if (!init?.method && ++lists === 1) await late;
			return answer;
		});
		for (const name of ['cow.png', 'tipi.png']) {
			await fetch(new URL(`media/?name=${name}`, document.baseURI), { method: 'DELETE' });
			const revision = (await vi.waitFor(() => consumeOnce(appHost(app), GW_MEDIA_CONTEXT))).revision;
			revision.set(revision.get() + 1);
			await settle();
		}
		await vi.waitFor(() => expect(names()).toEqual([]));
		release();
		await settle();
		expect(names()).toEqual([]);
	});

	it('does not report an older list that fails late', async () => {
		await start();
		await openPanel();
		const fetch = vi.mocked(globalThis.fetch);
		const server = fetch.getMockImplementation()!;
		let release!: () => void;
		const late = new Promise<void>((resolve) => (release = resolve));
		let lists = 0;
		fetch.mockImplementation(async (input, init) => {
			if (init?.method || ++lists > 1) return server(input, init);
			await late;
			return json(500, { message: 'Too late.' });
		});
		const { revision } = consumeOnce(appHost(app), GW_MEDIA_CONTEXT);
		for (let i = 0; i < 2; i++) {
			revision.set(revision.get() + 1);
			await settle();
		}
		release();
		await settle();
		expect(inPanel('[role=alert]')).toBeNull();
	});

	it('says when the images cannot be listed', async () => {
		await start();
		refusal = 'The media folder is missing.';
		await app.commands.execute('Gw.Command.Media.Library', appHost(app));
		await vi.waitFor(() =>
			expect(panel()!.shadowRoot!.querySelector('[role=alert]')!.textContent).toContain('The media folder is missing.'),
		);
	});
});

describe('paste and drop', () => {
	it('uploads a pasted image, and inserts it when it is there', async () => {
		await start();
		await write('a ');
		let release!: () => void;
		gate = new Promise((resolve) => (release = resolve));
		expect(transfer('paste', textarea(), [png('cow.png')]).taken).toBe(true);
		await vi.waitFor(() => expect(status()).toBe('#media_uploading'));
		expect(textarea().value).toBe('a ');
		release();
		await vi.waitFor(() => expect(textarea().value).toBe('a ![](/assets/cow.png)'));
		expect(status()).toBe('#media_alt_one');
	});

	it('keeps the status up while a slow upload runs', async () => {
		await start();
		await write('');
		let release!: () => void;
		gate = new Promise((resolve) => (release = resolve));
		vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout', 'setInterval', 'clearInterval'] });
		try {
			transfer('paste', textarea(), [png('cow.png')]);
			// Longer than one status stays.
			await vi.advanceTimersByTimeAsync(10_000);
			expect(status()).toBe('#media_uploading');
		} finally {
			vi.useRealTimers();
		}
		release();
		await vi.waitFor(() => expect(textarea().value).toBe('![](/assets/cow.png)'));
		expect(status()).toBe('#media_alt_one');
	});

	it('names a pasted screenshot by date and time, and shows it in the open panel', async () => {
		await start();
		await write('');
		await openPanel();
		textarea().focus();
		transfer('paste', textarea(), [png('image.png')]);
		await vi.waitFor(() => expect(names()).toHaveLength(3));
		expect(uploads[0]).toMatch(/^\d{4}-\d\d-\d\d-\d{6}\.png$/);
	});

	it('uploads dropped files, each on a line of its own', async () => {
		await start();
		await write('');
		const { taken } = transfer('drop', textarea(), [png('a.png'), png('image.png')]);
		expect(taken).toBe(true);
		await vi.waitFor(() => expect(textarea().value).toBe('![](/assets/a.png)\n![](/assets/image.png)'));
	});

	it('lets a file be dropped on the text only', async () => {
		await start();
		const over = transfer('dragover', textarea(), [png('a.png')]);
		expect(over.taken).toBe(true);
		const outside = transfer('dragover', app, [png('a.png')]);
		// Taken, so that the browser does not leave the page for the file.
		expect(outside.taken).toBe(true);
		expect(outside.data.dropEffect).toBe('none');
		expect(transfer('drop', app, [png('a.png')]).taken).toBe(true);
		await settle();
		expect(uploads).toEqual([]);
	});

	it('leaves alone what is not a file, what comes with text, and what is outside the text', async () => {
		await start();
		expect(transfer('paste', textarea(), []).taken).toBe(false);
		// An event that a script made can have no data.
		const options = { bubbles: true, composed: true, cancelable: true };
		expect(textarea().dispatchEvent(new ClipboardEvent('paste', options))).toBe(true);
		expect(textarea().dispatchEvent(new DragEvent('drop', options))).toBe(true);
		expect(textarea().dispatchEvent(new DragEvent('dragover', options))).toBe(true);
		expect(transfer('drop', textarea(), []).taken).toBe(false);
		expect(transfer('dragover', textarea(), []).taken).toBe(false);
		expect(transfer('paste', textarea(), [png('a.png')], 'some text').taken).toBe(false);
		expect(transfer('paste', app, [png('a.png')]).taken).toBe(false);
		app.textInput.current.set(undefined);
		expect(transfer('paste', textarea(), [png('a.png')]).taken).toBe(false);
		await settle();
		expect(uploads).toEqual([]);
	});

	it('says why a file was not taken, and goes on with the others', async () => {
		await start();
		await write('text');
		refusal = 'Not an image.';
		transfer('paste', textarea(), [png('a.png')]);
		await vi.waitFor(() => expect(notices()).toContain('a.png: Not an image.'));
		expect(textarea().value).toBe('text');
	});

	it('does not put an image in another document than the one it was pasted in', async () => {
		await start();
		await write('');
		let release!: () => void;
		gate = new Promise((resolve) => (release = resolve));
		transfer('paste', textarea(), [png('cow.png')]);
		await documentsOf(app).open('blog', '2026-09-02-hello-gewrit');
		release();
		await vi.waitFor(() => expect(notices()).toContain('/assets/cow.png'));
		expect(textarea().value).not.toContain('/assets/cow.png');
	});

	it('does not type into a dialog that is open when the upload is done', async () => {
		await start();
		await write('text');
		let release!: () => void;
		gate = new Promise((resolve) => (release = resolve));
		transfer('paste', textarea(), [png('cow.png')]);
		void app.commands.execute('Gw.Command.Palette.Commands', appHost(app));
		const search = () => deepQuery(app.shadowRoot!, 'gw-command-palette')?.shadowRoot?.querySelector('input');
		await vi.waitFor(() => expect(search()).toBeTruthy());
		await settle();
		release();
		await vi.waitFor(() => expect(notices()).toContain('/assets/cow.png'));
		expect(search()!.value).toBe('>');
		expect(textarea().value).toBe('text');
	});

	it('says where the image is when the text is gone', async () => {
		await start();
		let release!: () => void;
		gate = new Promise((resolve) => (release = resolve));
		transfer('paste', textarea(), [png('cow.png')]);
		customElements.define('gw-test-no-editor', class extends HTMLElement {});
		app.registry.register({
			type: 'workspace',
			alias: 'Test.Workspace.NoEditor',
			name: 'No editor',
			weight: 1000,
			elementName: 'gw-test-no-editor',
		});
		await vi.waitFor(() => expect(textarea()).toBeNull());
		release();
		await vi.waitFor(() => expect(notices()).toContain('/assets/cow.png'));
	});

	it('works without the documents package', async () => {
		fakeServer();
		app = await mountApp(...text, ...extensions);
		await app.entryPoints.start();
		await vi.waitFor(() => expect(textarea()).toBeTruthy());
		await write('');
		transfer('paste', textarea(), [png('cow.png')]);
		await vi.waitFor(() => expect(textarea().value).toBe('![](/assets/cow.png)'));
	});

	it('stops listening with its entry point', async () => {
		await start();
		await app.entryPoints.stop();
		expect(transfer('paste', textarea(), [png('a.png')]).taken).toBe(false);
	});
});

describe('the alt text message', () => {
	it('asks for a description after one image without alt text', async () => {
		await start();
		await write('');
		await openPanel();
		insertButton('cow.png').click();
		expect(status()).toBe('#media_alt_one');
	});

	it('asks for the alt text of each image after several', async () => {
		await start();
		await write('');
		transfer('drop', textarea(), [png('a.png'), png('b.png')]);
		await vi.waitFor(() => expect(status()).toBe('#media_alt_many'));
	});

	it('names the accessibility check after several, when there is one', async () => {
		await start();
		app.registry.register({ type: 'command', alias: 'Gw.Command.Accessibility.Check', name: 'Check accessibility' });
		await write('');
		transfer('paste', textarea(), [png('a.png'), png('b.png')]);
		await vi.waitFor(() => expect(status()).toBe('#media_alt_many_check'));
	});

	it('says nothing when the selected text became the alt text', async () => {
		await start();
		await write('cow', 0, 3);
		await openPanel();
		insertButton('cow.png').click();
		expect(textarea().value).toBe('![cow](/assets/cow.png)');
		expect(status()).toBeUndefined();
	});

	it('says nothing in the front matter', async () => {
		await start();
		await write('---\nimage: \n---\n', 11);
		await openPanel();
		insertButton('cow.png').click();
		expect(textarea().value).toBe('---\nimage: /assets/cow.png\n---\n');
		expect(status()).toBeUndefined();
	});
});
