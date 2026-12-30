import { execFileSync } from 'node:child_process';
import { writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { expect, test } from '@playwright/test';
import type { Page } from '@playwright/test';
import { seedDocuments } from '../e2e/seed.ts';

/** Where the pictures of the README are. */
const image = (name: string) => fileURLToPath(new URL(`../../../../docs/images/${name}`, import.meta.url));

const TRIP = `# A week on Bornholm

The ferry from Ystad takes eighty minutes. We had the bikes, one tent and no plan.

- Round church at Østerlars
- Smoked herring in Gudhjem
- Hammershus before the buses arrive
`;

/** Invented documents, so that the lists are not empty. */
const DOCUMENTS = {
	blog: {
		'2026-12-18-sourdough-in-winter':
			'---\ntitle: Sourdough in winter\ndate: 2026-12-18\ntags:\n  - baking\n---\n\nA cold kitchen is a slow kitchen.\n',
		'2026-11-02-the-allotment':
			'---\ntitle: The allotment in November\ndate: 2026-11-02\ntags:\n  - garden\n---\n\nOnly the kale is left.\n',
	},
	notes: {
		bornholm: TRIP,
		'reading-list': '# Reading list\n\n- The Summer Book\n- Stoner\n',
	},
};

const editor = (page: Page) => page.getByRole('textbox', { name: 'Editor', exact: true });
const field = (page: Page, name: string) => page.getByRole('textbox', { name, exact: true });
const dialog = (page: Page) => page.getByRole('dialog');

test.beforeEach(async ({ page }) => {
	await page.clock.setFixedTime(new Date(2026, 11, 28, 14, 5));
	await seedDocuments(page, DOCUMENTS);
});

for (const scheme of ['light', 'dark'] as const) {
	test.describe(`${scheme} screenshot`, () => {
		test.use({ colorScheme: scheme, viewport: { width: 1200, height: 750 }, deviceScaleFactor: 2 });

		test('the command palette over a document', async ({ page }) => {
			await page.goto('/#notes/bornholm');
			await expect(editor(page)).toHaveValue(TRIP);
			await page.keyboard.press('ControlOrMeta+Shift+P');
			await expect(dialog(page).getByRole('option').first()).toBeVisible();
			await page.screenshot({ path: image(`screenshot-${scheme}.png`), animations: 'disabled' });
		});
	});
}

test.describe('animation', () => {
	test.use({ colorScheme: 'light', viewport: { width: 960, height: 600 } });

	test('writing, commands, documents, a form and dark mode', async ({ page }, testInfo) => {
		test.setTimeout(180_000);
		const frames: { file: string; ms: number }[] = [];
		/** Add what the page shows now, for this long. */
		const frame = async (ms: number) => {
			const file = testInfo.outputPath(`${String(frames.length).padStart(4, '0')}.png`);
			await page.screenshot({ path: file, caret: 'initial', animations: 'disabled' });
			frames.push({ file, ms });
		};
		/** Type a few characters for each frame, so that the text appears fast but can be followed. */
		const type = async (text: string) => {
			for (const part of text.match(/.{1,3}|\n/g) ?? []) {
				if (part === '\n') await page.keyboard.press('Enter');
				else await page.keyboard.type(part);
				await frame(70);
			}
		};
		/** Show the palette with a search, then run what it found. */
		const command = async (search: string) => {
			await page.keyboard.press('ControlOrMeta+Shift+P');
			await expect(dialog(page).getByRole('option').first()).toBeVisible();
			await frame(900);
			await dialog(page).getByRole('combobox').fill(`>${search}`);
			await expect(dialog(page).getByRole('option')).toHaveCount(1);
			await frame(700);
			await page.keyboard.press('Enter');
			await expect(dialog(page)).toHaveCount(0);
		};

		// A document is there, so the demo shows no welcome text and the page is empty.
		await page.goto('/');
		await page.waitForFunction(() => document.querySelector('gw-app')?.config !== undefined);
		await editor(page).click();
		await frame(500);
		await type('# Packing list\n\n- tent\nrain jacket\ncoffee pot');
		await frame(600);

		// Bold the last words.
		for (let i = 0; i < 'coffee pot'.length; i++) await page.keyboard.press('Shift+ArrowLeft');
		await frame(400);
		await command('Bold');
		await expect(editor(page)).toHaveValue(/\*\*coffee pot\*\*/);
		await frame(1200);

		// Open a document.
		await page.keyboard.press('ControlOrMeta+O');
		await expect(dialog(page).getByRole('option').first()).toBeVisible();
		await frame(1200);
		await dialog(page).getByRole('combobox').fill('bornholm');
		await expect(dialog(page).getByRole('option')).toHaveCount(1);
		await frame(700);
		await page.keyboard.press('Enter');
		await expect(editor(page)).toHaveValue(TRIP);
		await frame(1400);

		// A document as a form.
		await command('New movie review');
		await expect(field(page, 'Title')).toBeFocused();
		await frame(500);
		await type('Babette’s Feast');
		await page.getByRole('spinbutton', { name: 'Year' }).fill('1987');
		await frame(400);
		await page.getByRole('radio', { name: '5 / 5' }).check({ force: true });
		await frame(400);
		await field(page, 'Summary').click();
		await type('A meal worth waiting for.');
		await frame(1400);

		await command('Toggle dark mode');
		await expect
			.poll(() => page.evaluate(() => getComputedStyle(document.querySelector('gw-app')!).colorScheme))
			.toBe('dark');
		await frame(2500);

		// ffmpeg takes a list of the frames with their times. It ignores the time of the last one, so that is listed twice.
		const list = frames.map(({ file, ms }) => `file '${file.replaceAll('\\', '/')}'\nduration ${ms / 1000}`);
		list.push(`file '${frames.at(-1)!.file.replaceAll('\\', '/')}'`);
		const listFile = testInfo.outputPath('frames.txt');
		writeFileSync(listFile, list.join('\n'));
		execFileSync(process.env.FFMPEG ?? 'ffmpeg', [
			...['-y', '-loglevel', 'error', '-f', 'concat', '-safe', '0', '-i', listFile],
			...['-fps_mode', 'vfr', '-c:v', 'libwebp', '-quality', '80', '-compression_level', '6', '-loop', '0'],
			image('tour.webp'),
		]);
		const seconds = frames.reduce((sum, { ms }) => sum + ms, 0) / 1000;
		console.log(`tour.webp: ${frames.length} frames, ${seconds} seconds`);
	});
});
