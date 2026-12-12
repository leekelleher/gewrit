import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vite';

export default defineConfig({
	// The root of the repository holds configuration only. The app lives in src/ (index.html, public/).
	root: 'src',
	build: {
		outDir: '../dist',
		emptyOutDir: true,
	},
	resolve: {
		alias: {
			'@gewrit/core': fileURLToPath(new URL('./src/core/index.ts', import.meta.url)),
		},
	},
});
