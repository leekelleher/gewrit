import { existsSync, readdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vite';
import type { Plugin } from 'vite';

const path = (relative: string) => fileURLToPath(new URL(relative, import.meta.url));

/**
 * Extension packages are loaded from URLs, so they cannot be bundled with the app. They import '@gewrit/core'
 * as a bare specifier, and the page's import map says where it lives. The app imports the same module, so there
 * is one instance of the core. In the build it is the stable file `core.js`. In dev it is the source entry.
 */
function coreImportMap(): Plugin {
	return {
		name: 'gewrit-core-import-map',
		transformIndexHtml(_html, { server }) {
			const core = server ? './core/index.ts' : './core.js';
			return [
				{
					tag: 'script',
					attrs: { type: 'importmap' },
					children: JSON.stringify({ imports: { '@gewrit/core': core } }),
					injectTo: 'head-prepend',
				},
			];
		},
	};
}

/** The built-in packages: every folder in src/packages/ that has an index.ts. */
const builtInPackages = readdirSync(path('./src/packages'), { withFileTypes: true })
	.filter((entry) => entry.isDirectory() && existsSync(path(`./src/packages/${entry.name}/index.ts`)))
	.map((entry) => entry.name);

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
				if (match?.[1] && builtInPackages.includes(match[1])) {
					request.url = `/packages/${match[1]}/index.ts${match[2] ?? ''}`;
				}
				next();
			});
		},
	};
}

export default defineConfig({
	// The root of the repository holds configuration only. The app lives in src/ (index.html, public/).
	root: 'src',
	plugins: [coreImportMap(), builtInPackageUrls()],
	build: {
		outDir: '../dist',
		emptyOutDir: true,
		rollupOptions: {
			// The core is a second entry, so that it is a stable, public file: `core.js`, with all its exports.
			// Each built-in package is an entry too: `packages/<name>.js`.
			input: {
				index: path('./src/index.html'),
				core: path('./src/core/index.ts'),
				...Object.fromEntries(
					builtInPackages.map((name) => [`packages/${name}`, path(`./src/packages/${name}/index.ts`)]),
				),
			},
			preserveEntrySignatures: 'exports-only',
			output: {
				entryFileNames: (chunk) =>
					chunk.name === 'core'
						? 'core.js'
						: chunk.name.startsWith('packages/')
							? '[name].js'
							: 'assets/[name]-[hash].js',
			},
		},
	},
	resolve: {
		alias: {
			'@gewrit/core': path('./src/core/index.ts'),
		},
	},
});
