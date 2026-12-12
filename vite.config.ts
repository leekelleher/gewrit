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

export default defineConfig({
	// The root of the repository holds configuration only. The app lives in src/ (index.html, public/).
	root: 'src',
	plugins: [coreImportMap()],
	build: {
		outDir: '../dist',
		emptyOutDir: true,
		rollupOptions: {
			// The core is a second entry, so that it is a stable, public file: `core.js`, with all its exports.
			input: { index: path('./src/index.html'), core: path('./src/core/index.ts') },
			preserveEntrySignatures: 'exports-only',
			output: {
				entryFileNames: (chunk) => (chunk.name === 'core' ? 'core.js' : 'assets/[name]-[hash].js'),
			},
		},
	},
	resolve: {
		alias: {
			'@gewrit/core': path('./src/core/index.ts'),
		},
	},
});
