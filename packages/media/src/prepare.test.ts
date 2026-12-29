import { describe, expect, it } from 'vitest';
import { prepare } from './prepare.ts';

async function file(name: string, type: string, width: number, height: number): Promise<File> {
	const canvas = new OffscreenCanvas(width, height);
	canvas.getContext('2d')!.fillRect(0, 0, width, height);
	return new File([await canvas.convertToBlob({ type })], name, { type });
}

const sizeOf = async (blob: Blob) => {
	const { width, height } = await createImageBitmap(blob);
	return [width, height];
};

describe('prepare', () => {
	it('draws a JPG again, at most 2000 px on the long side', async () => {
		for (const [width, height, expected] of [
			[3000, 1500, [2000, 1000]],
			[1000, 4000, [500, 2000]],
			[40, 20, [40, 20]],
		] as const) {
			const original = await file('photo.jpg', 'image/jpeg', width, height);
			const { name, blob } = await prepare(original);
			expect(name).toBe('photo.jpg');
			expect(blob).not.toBe(original);
			expect(blob.type).toBe('image/jpeg');
			expect(await sizeOf(blob)).toEqual(expected);
		}
	});

	it('draws a JPG again also when its name says otherwise', async () => {
		const jpg = await file('photo.jpg', 'image/jpeg', 40, 20);
		const renamed = new File([jpg], 'photo.png', { type: 'image/png' });
		const { blob } = await prepare(renamed);
		expect(blob).not.toBe(renamed);
		expect(blob.type).toBe('image/jpeg');
	});

	it('leaves any other file as it is', async () => {
		const original = await file('logo.png', 'image/png', 3000, 10);
		expect(await prepare(original)).toEqual({ name: 'logo.png', blob: original });
	});

	it('fails on a JPG that cannot be read, rather than sending it as it is', async () => {
		await expect(prepare(new File(['x'], 'broken.jpg', { type: 'image/jpeg' }))).rejects.toThrow();
	});

	it('names a pasted image by date and time', async () => {
		const now = new Date(2026, 0, 2, 3, 4, 5);
		const pasted = await file('image.png', 'image/png', 1, 1);
		expect((await prepare(pasted, { pasted: true, now })).name).toBe('2026-01-02-030405.png');
		// A file that was copied, with a name of its own, keeps it.
		const copied = await file('cow.png', 'image/png', 1, 1);
		expect((await prepare(copied, { pasted: true, now })).name).toBe('cow.png');
		expect((await prepare(pasted)).name).toBe('image.png');
	});
});
