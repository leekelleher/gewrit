import { cpSync, existsSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { defineConfig, normalizePath } from 'vite';
import type { Plugin } from 'vite';

const path = (relative: string) => fileURLToPath(new URL(relative, import.meta.url));

const require = createRequire(import.meta.url);

/** The version of Gewrit, the only one, and its repository: both from the root `package.json`. */
const { version, repository } = JSON.parse(readFileSync(path('../../package.json'), 'utf8')) as {
	version: string;
	repository: { url: string };
};

/** The URL that the dev server gives to a source file outside its root. */
const devUrl = (file: string) => `/@fs/${normalizePath(file).replace(/^\//, '')}`;

/** The shared modules: the files that the exports of the two packages name. */
const core = require.resolve('@gewrit/core');
const documents = require.resolve('@gewrit/documents');

/**
 * Extension packages are loaded from URLs, so they cannot be bundled with the app. They import '@gewrit/core'
 * and '@gewrit/documents' as bare specifiers, and the page's import map says where they live. The app imports the
 * same modules, so there is one instance of each. In the build they are the stable files `core.js` and
 * `documents.js`. In dev they are the source files.
 */
function coreImportMap(): Plugin {
	return {
		name: 'gewrit-core-import-map',
		transformIndexHtml(_html, { server }) {
			const coreUrl = server ? devUrl(core) : './core.js';
			const documentsUrl = server ? devUrl(documents) : './documents.js';
			return [
				{
					tag: 'script',
					attrs: { type: 'importmap' },
					children: JSON.stringify({ imports: { '@gewrit/core': coreUrl, '@gewrit/documents': documentsUrl } }),
					injectTo: 'head-prepend',
				},
			];
		},
	};
}

/**
 * The built-in packages, by name, with their entry files: every dependency of the editor that exports `./extension`.
 */
const builtInPackages = new Map(
	Object.keys(
		(JSON.parse(readFileSync(path('./package.json'), 'utf8')) as { dependencies: Record<string, string> }).dependencies,
	).flatMap((dependency) => {
		try {
			return [[dependency.replace('@gewrit/', ''), require.resolve(`${dependency}/extension`)] as const];
		} catch (error) {
			if ((error as NodeJS.ErrnoException).code !== 'ERR_PACKAGE_PATH_NOT_EXPORTED') throw error;
			return [];
		}
	}),
);

/**
 * Built-in packages load by URL, like any other package (`packages/<name>.js`, listed in gewrit.config.json).
 * The build emits each one as a stable entry. In dev, this serves the same URL from the source.
 */
function builtInPackageUrls(): Plugin {
	return {
		name: 'gewrit-built-in-packages',
		configureServer(server) {
			server.middlewares.use((request, _response, next) => {
				const match = request.url?.match(/^\/packages\/([a-z0-9-]+)\.js(\?.*)?$/);
				const entry = match?.[1] && builtInPackages.get(match[1]);
				if (entry) request.url = `${devUrl(entry)}${match[2] ?? ''}`;
				next();
			});
		},
	};
}

/** The entry file of an example package, relative to the root of the repository. */
const exampleEntry = (name: string) => `examples/${name}/index.js`;

/** The example packages: every folder in examples/ that has an index.js. */
const examplePackages = readdirSync(path('../../examples'), { withFileTypes: true })
	.filter((entry) => entry.isDirectory() && existsSync(path(`../../${exampleEntry(entry.name)}`)))
	.map((entry) => exampleEntry(entry.name));

/** The `gewrit.config.json` of the app, with these example packages and the collections of the example content types. */
function configWith(packages: string[]): string {
	const config = JSON.parse(readFileSync(path('./src/public/gewrit.config.json'), 'utf8')) as {
		packages: string[];
		settings: Record<string, string>;
	};
	config.packages.push(...packages);
	config.settings['storage-local.collections'] += ', puzzles, reviews';
	return JSON.stringify(config);
}

/**
 * `npm run dev:examples` (mode `examples`): the dev server adds the example packages to the `gewrit.config.json` that it
 * serves, so that they can be tried in the browser. The file on disk and the build do not change.
 */
function exampleUrls(): Plugin {
	return {
		name: 'gewrit-example-packages',
		apply: 'serve',
		configureServer(server) {
			if (server.config.mode !== 'examples') return;
			server.middlewares.use((request, response, next) => {
				if (request.url?.startsWith('/examples/')) {
					request.url = `${devUrl(path('../..'))}${request.url}`;
					return next();
				}
				if (request.url?.split('?')[0] !== '/gewrit.config.json') return next();
				response.setHeader('Content-Type', 'application/json');
				response.end(configWith(examplePackages));
			});
		},
	};
}

/** The example packages of the GitHub Pages demo. */
const demoPackages = ['demo', 'content-types'];

/**
 * `vite build --mode demo`: the build of the GitHub Pages demo. It copies the demo packages to the build and lists them
 * in its `gewrit.config.json`, and it lets search engines index the page. Any other build is for a site of its own.
 */
function demoBuild(): Plugin {
	let demo = false;
	let outDir = '';
	return {
		name: 'gewrit-demo',
		apply: 'build',
		configResolved(config) {
			demo = config.mode === 'demo';
			outDir = resolve(config.root, config.build.outDir);
		},
		transformIndexHtml(html) {
			return demo ? html.replace(/\s*<meta name="robots" content="noindex" \/>/, '') : html;
		},
		// After the public folder was copied, so that this `gewrit.config.json` is the one that stays.
		writeBundle() {
			if (!demo) return;
			for (const name of demoPackages) {
				cpSync(path(`../../examples/${name}`), resolve(outDir, `examples/${name}`), { recursive: true });
			}
			writeFileSync(resolve(outDir, 'gewrit.config.json'), configWith(demoPackages.map(exampleEntry)));
		},
	};
}

export default defineConfig({
	// The app lives in src/ (index.html, public/). The path is absolute, so that any working directory works.
	root: path('./src'),
	// The build has relative URLs, so that it works from any folder of a site.
	base: './',
	define: {
		__GEWRIT_VERSION__: JSON.stringify(version),
		__GEWRIT_REPOSITORY__: JSON.stringify(repository.url),
	},
	plugins: [coreImportMap(), builtInPackageUrls(), exampleUrls(), demoBuild()],
	build: {
		outDir: '../dist',
		emptyOutDir: true,
		rollupOptions: {
			// The shared modules are entries, so that they are stable, public files: `core.js` and `documents.js`.
			// Each built-in package is an entry too: `packages/<name>.js`.
			input: {
				index: path('./src/index.html'),
				core,
				documents,
				...Object.fromEntries([...builtInPackages].map(([name, entry]) => [`packages/${name}`, entry])),
			},
			preserveEntrySignatures: 'exports-only',
			output: {
				entryFileNames: (chunk) =>
					chunk.name === 'core' || chunk.name === 'documents'
						? '[name].js'
						: chunk.name.startsWith('packages/')
							? '[name].js'
							: 'assets/[name]-[hash].js',
			},
		},
	},
});
