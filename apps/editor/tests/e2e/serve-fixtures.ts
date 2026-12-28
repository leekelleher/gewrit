// A tiny static server with CORS for the end-to-end tests. It plays "another origin": extension packages
// are loaded from here, like they would be from a CDN. Run by Playwright (see playwright.config.ts).
import { readFile } from 'node:fs/promises';
import { createServer } from 'node:http';
import { extname, join, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../../../../', import.meta.url));
const port = Number(process.env.PORT ?? 4174);

const mounts: Record<string, string> = {
	'/examples/': join(root, 'examples'),
	'/fixtures/': join(root, 'apps', 'editor', 'tests', 'e2e', 'fixtures'),
};

createServer(async (request, response) => {
	response.setHeader('Access-Control-Allow-Origin', '*');
	const { pathname } = new URL(request.url ?? '/', 'http://localhost');
	const prefix = Object.keys(mounts).find((candidate) => pathname.startsWith(candidate));
	if (!prefix) return void response.writeHead(404).end();

	const base = mounts[prefix]!;
	const file = normalize(join(base, decodeURIComponent(pathname.slice(prefix.length))));
	if (!file.startsWith(base)) return void response.writeHead(403).end();

	try {
		const body = await readFile(file);
		const type = extname(file) === '.js' ? 'text/javascript' : 'application/octet-stream';
		response.writeHead(200, { 'Content-Type': type }).end(body);
	} catch {
		response.writeHead(404).end();
	}
}).listen(port, () => console.log(`Serving the e2e fixtures on http://localhost:${port}`));
