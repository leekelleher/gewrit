// The images on a server with the HTTP API of this package's README.md.

export interface MediaImage {
	name: string;
	/** The URL of the image, as the pages of the site use it. */
	url: string;
	size: number;
}

export interface MediaClient {
	/** The images, newest first. */
	list(): Promise<MediaImage[]>;
	/** Store a new image. The server picks its name. */
	upload(name: string, blob: Blob): Promise<Pick<MediaImage, 'name' | 'url'>>;
	remove(name: string): Promise<void>;
}

/** How long a request may take, in milliseconds. */
const TIMEOUT = 30_000;
/** An upload of 10 MB takes longer on a slow line. */
const UPLOAD_TIMEOUT = 180_000;

/** The URL of the server. It must be on the origin of the page: the server allows no other, and the login is the page's. */
function endpoint(setting: string): URL {
	let url: URL | undefined;
	try {
		url = new URL(setting.endsWith('/') ? setting : `${setting}/`, document.baseURI);
	} catch {
		// Not a URL: the same message as for one of another origin.
	}
	if (url?.origin !== new URL(document.baseURI).origin) {
		throw new Error(`The setting media.url must be a path of this site: "${setting}".`);
	}
	return url;
}

/** The bytes as base64, which is what a JSON body can hold. */
async function base64(blob: Blob): Promise<string> {
	const bytes = new Uint8Array(await blob.arrayBuffer());
	let binary = '';
	// In pieces: a function cannot take millions of arguments.
	for (let start = 0; start < bytes.length; start += 0x8000) {
		binary += String.fromCharCode(...bytes.subarray(start, start + 0x8000));
	}
	return btoa(binary);
}

/** One call of the API. Whatever goes wrong becomes an `Error` with a message for the user. */
async function request<T>(setting: string, name?: string, init?: RequestInit, timeout = TIMEOUT): Promise<T> {
	const url = endpoint(setting);
	if (name !== undefined) url.search = new URLSearchParams({ name }).toString();
	const signal = AbortSignal.timeout(timeout);
	const late = 'The server did not answer in time.';
	let response: Response;
	try {
		response = await fetch(url, { cache: 'no-store', signal, ...init });
	} catch (cause) {
		throw new Error(signal.aborted ? late : 'The server cannot be reached.', { cause });
	}
	if (response.status === 204) return undefined as T;
	let body: unknown;
	try {
		body = await response.json();
	} catch (cause) {
		// An error page of the web server, which may refuse a large body before the media server sees it.
		const message =
			response.status === 413
				? 'The file is too large for the server.'
				: `The server answered ${response.status}, and not with JSON.`;
		throw new Error(signal.aborted ? late : message, { cause });
	}
	if (response.ok) return body as T;
	const message = (body as { message?: unknown } | null)?.message;
	throw new Error(typeof message === 'string' ? message : `The server answered ${response.status}.`);
}

export const mediaClient = (setting: string): MediaClient => ({
	list: () => request(setting),
	// JSON, because the firewall of a web host can refuse a body of another type, such as `image/jpeg`.
	upload: async (name, blob) => {
		const body = JSON.stringify({ data: await base64(blob) });
		const init = { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body };
		return request(setting, name, init, UPLOAD_TIMEOUT);
	},
	remove: (name) => request(setting, name, { method: 'DELETE' }),
});
