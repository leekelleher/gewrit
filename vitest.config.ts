import { fileURLToPath } from 'node:url';
import { playwright } from '@vitest/browser-playwright';
import { defineConfig, mergeConfig } from 'vitest/config';
import viteConfig from './vite.config.ts';

export default mergeConfig(
	viteConfig,
	defineConfig({
		// Vite's root is src/, but the tests are found from the repository root.
		root: fileURLToPath(new URL('.', import.meta.url)),
		// Pre-bundle up front, so Vite does not reload the browser in the middle of a test run.
		optimizeDeps: { include: ['lit', 'lit/directives/repeat.js', 'lit/directives/unsafe-svg.js', '@lit/context'] },
		test: {
			coverage: {
				provider: 'v8',
				include: ['src/core/**/*.ts', 'src/packages/**/*.ts'],
				// The barrel and the manifests of each package hold no logic: end-to-end tests load them.
				exclude: [
					'**/*.test.ts',
					'src/core/test-utils.ts',
					'src/core/**/index.ts',
					'src/packages/test-utils.ts',
					'src/packages/*/index.ts',
				],
				thresholds: { lines: 100, branches: 100, functions: 100, statements: 100 },
			},
			projects: [
				{
					// Core and package code runs in a real browser (custom elements, shadow DOM, selection APIs).
					extends: true,
					test: {
						name: 'browser',
						include: ['src/**/*.test.ts'],
						exclude: ['src/mocks/**', 'node_modules/**'],
						browser: {
							enabled: true,
							headless: true,
							provider: playwright(),
							instances: [{ browser: 'chromium' }],
						},
					},
				},
				{
					// The API mock handlers are plain Request -> Response functions, so Node is enough.
					extends: true,
					test: {
						name: 'mocks',
						include: ['src/mocks/**/*.test.ts'],
						environment: 'node',
					},
				},
			],
		},
	}),
);
