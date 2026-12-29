// What happens to a file before it goes to the server.

/** The longest side of a JPG, in pixels. */
const MAX_SIDE = 2000;

/**
 * Draw a JPG again, smaller when it is large. A photo from a phone is then fit for a web page, and no longer says where
 * it was taken: a new drawing has none of the data of the camera.
 */
async function redraw(file: File): Promise<Blob> {
	const bitmap = await createImageBitmap(file, { imageOrientation: 'from-image' });
	const scale = Math.min(1, MAX_SIDE / Math.max(bitmap.width, bitmap.height));
	const canvas = new OffscreenCanvas(Math.round(bitmap.width * scale), Math.round(bitmap.height * scale));
	canvas.getContext('2d')!.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
	bitmap.close();
	return canvas.convertToBlob({ type: 'image/jpeg', quality: 0.85 });
}

/** By its first bytes too: the type of a file only comes from its name. */
async function isJpeg(file: File): Promise<boolean> {
	const [first, second, third] = new Uint8Array(await file.slice(0, 3).arrayBuffer());
	return file.type === 'image/jpeg' || (first === 0xff && second === 0xd8 && third === 0xff);
}

/** A date and time as a filename, such as `2026-12-29-143205`. */
function stamp(date: Date): string {
	const two = (value: number) => String(value).padStart(2, '0');
	return [
		date.getFullYear(),
		two(date.getMonth() + 1),
		two(date.getDate()),
		two(date.getHours()) + two(date.getMinutes()) + two(date.getSeconds()),
	].join('-');
}

/** The name and the bytes to upload for a file. `pasted` says that it came from the clipboard. */
export async function prepare(
	file: File,
	{ pasted = false, now = new Date() } = {},
): Promise<{ name: string; blob: Blob }> {
	// Every picture that is pasted, such as a screenshot, arrives with the name `image.png`.
	const name = pasted && file.name === 'image.png' ? `${stamp(now)}.png` : file.name;
	return { name, blob: (await isJpeg(file)) ? await redraw(file) : file };
}
