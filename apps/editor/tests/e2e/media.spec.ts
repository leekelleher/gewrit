// The editor with images on the PHP server: the `media` package and apps/media-php (see serve-php.ts).
import { mkdir, readdir, readFile, writeFile } from 'node:fs/promises';
import { expect, test } from '@playwright/test';
import type { Page, TestInfo } from '@playwright/test';
import { runCommand } from './commands.ts';
import { png } from './images.ts';
import { mediaFile, phpUrl, uniqueId } from './php-site.ts';

test.use({ baseURL: phpUrl });

const editor = (page: Page) => page.getByRole('textbox', { name: 'Editor' });
const panel = (page: Page) => page.getByRole('complementary', { name: 'Media library' });
const insert = (page: Page, name: string) => panel(page).getByRole('button', { name: `Insert ${name}` });
const chooser = (page: Page) => page.locator('gw-media-panel input[type=file]');

/** Open the app with a media folder of the test's own, that holds these images. */
async function start(page: Page, info: TestInfo, ...names: string[]): Promise<string> {
	const folder = uniqueId(info);
	await mkdir(mediaFile('', folder));
	for (const name of names) await writeFile(mediaFile(name, folder), png);
	await page.setExtraHTTPHeaders({ 'X-Test-Folder': folder });
	await page.goto('/');
	await expect(editor(page)).toBeFocused();
	return folder;
}

/** Paste or drop a file on the editor. */
const transfer = (page: Page, type: 'paste' | 'drop', name: string) =>
	editor(page).evaluate(
		(element, { type, name, bytes }) => {
			const data = new DataTransfer();
			data.items.add(new File([new Uint8Array(bytes)], name, { type: 'image/png' }));
			const options = { bubbles: true, composed: true, cancelable: true };
			element.dispatchEvent(
				type === 'paste'
					? new ClipboardEvent('paste', { ...options, clipboardData: data })
					: new DragEvent('drop', { ...options, dataTransfer: data }),
			);
		},
		{ type, name, bytes: [...png] },
	);

test('inserts images from the panel at the caret, each in one undo step', async ({ page }, info) => {
	await start(page, info, 'cow.png', 'tipi.png');
	await editor(page).fill('Look: ');
	await page.keyboard.press('ControlOrMeta+K');
	await page.keyboard.press('I');
	await expect(panel(page).getByRole('searchbox')).toBeFocused();
	await expect(panel(page).getByRole('img', { name: 'cow.png' })).toHaveJSProperty('naturalWidth', 2);

	await insert(page, 'cow.png').click();
	await expect(editor(page)).toHaveValue('Look: ![](/assets/media/cow.png)');
	await expect(editor(page)).toBeFocused();
	await page.keyboard.type('a cow');
	await page.keyboard.press('ControlOrMeta+End');
	await insert(page, 'tipi.png').click();
	await expect(editor(page)).toHaveValue('Look: ![a cow](/assets/media/cow.png)![](/assets/media/tipi.png)');

	await page.keyboard.press('ControlOrMeta+Z');
	await expect(editor(page)).toHaveValue('Look: ![a cow](/assets/media/cow.png)');
	await panel(page).getByRole('searchbox').press('Escape');
	await expect(panel(page)).toHaveCount(0);
	await expect(editor(page)).toBeFocused();
});

test('inserts only the path in the front matter', async ({ page }, info) => {
	await start(page, info, 'cow.png');
	await editor(page).fill('---\nimage: \n---\n');
	await editor(page).evaluate((element: HTMLTextAreaElement) => element.setSelectionRange(11, 11));
	await runCommand(page, 'Media library');
	await insert(page, 'cow.png').click();
	await expect(editor(page)).toHaveValue('---\nimage: /assets/media/cow.png\n---\n');
});

test('covers the text on a narrow screen, and closes after an insert', async ({ page }, info) => {
	await page.setViewportSize({ width: 400, height: 700 });
	await start(page, info, 'cow.png');
	await runCommand(page, 'Media library');
	expect((await panel(page).boundingBox())!.width).toBe(400);
	await insert(page, 'cow.png').click();
	await expect(panel(page)).toHaveCount(0);
	await expect(editor(page)).toHaveValue('![](/assets/media/cow.png)');
	await expect(editor(page)).toBeFocused();
});

test('uploads and deletes images', async ({ page }, info) => {
	const folder = await start(page, info);
	await runCommand(page, 'Media library');
	await expect(panel(page).getByText('No images.')).toBeVisible();
	await chooser(page).setInputFiles({ name: 'My Cow.png', mimeType: 'image/png', buffer: png });
	await expect(insert(page, 'my-cow.png')).toBeVisible();
	expect(await readFile(mediaFile('my-cow.png', folder))).toEqual(png);
	await expect(editor(page)).toHaveValue('');

	await panel(page).getByRole('button', { name: 'Delete my-cow.png' }).click();
	await page.getByRole('dialog').getByRole('button', { name: 'Delete' }).click();
	await expect(panel(page).getByText('No images.')).toBeVisible();
	expect(await readdir(mediaFile('', folder))).toEqual([]);
});

test('uploads what is pasted or dropped on the text, and inserts it', async ({ page }, info) => {
	const folder = await start(page, info);
	await transfer(page, 'paste', 'image.png');
	await expect(editor(page)).toHaveValue(/^!\[\]\(\/assets\/media\/\d{4}-\d\d-\d\d-\d{6}\.png\)$/);
	await editor(page).press('ControlOrMeta+End');
	await transfer(page, 'drop', 'cow.png');
	await expect(editor(page)).toHaveValue(/!\[\]\(\/assets\/media\/cow\.png\)$/);
	expect(await readdir(mediaFile('', folder))).toHaveLength(2);
});

test('says why an upload failed, and leaves the text', async ({ page }, info) => {
	await start(page, info);
	await editor(page).fill('text');
	await runCommand(page, 'Media library');
	await chooser(page).setInputFiles({ name: 'bad.png', mimeType: 'image/png', buffer: Buffer.from('not an image') });
	await expect(page.getByText('bad.png: The file is not a JPG, PNG, GIF, WebP or AVIF image.')).toBeVisible();
	await expect(editor(page)).toHaveValue('text');
});

test('shrinks a JPG to 2000 px, without the data of the camera', async ({ page }, info) => {
	const folder = await start(page, info);
	// A large photo with an EXIF block after its first two bytes.
	const photo = Buffer.from(
		await page.evaluate(async () => {
			const canvas = new OffscreenCanvas(3000, 1500);
			canvas.getContext('2d')!.fillRect(0, 0, 100, 100);
			return [...new Uint8Array(await (await canvas.convertToBlob({ type: 'image/jpeg' })).arrayBuffer())];
		}),
	);
	const exif = Buffer.from('Exif\0\0GPS-position', 'latin1');
	const header = Buffer.from([0xff, 0xe1, 0, exif.length + 2]);
	const buffer = Buffer.concat([photo.subarray(0, 2), header, exif, photo.subarray(2)]);

	await runCommand(page, 'Media library');
	await chooser(page).setInputFiles({ name: 'photo.jpg', mimeType: 'image/jpeg', buffer });
	await expect(panel(page).getByRole('img', { name: 'photo.jpg' })).toHaveJSProperty('naturalWidth', 2000);
	await expect(panel(page).getByRole('img', { name: 'photo.jpg' })).toHaveJSProperty('naturalHeight', 1000);
	expect((await readFile(mediaFile('photo.jpg', folder))).includes('GPS-position')).toBe(false);
});
