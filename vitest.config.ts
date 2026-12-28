import { fileURLToPath } from 'node:url';
import { playwright } from '@vitest/browser-playwright';
import { defineConfig, mergeConfig } from 'vitest/config';
import viteConfig from './apps/editor/vite.config.ts';

export default mergeConfig(
	viteConfig,
	defineConfig({
		// Vite's root is src/, but the tests are found from the repository root.
		root: fileURLToPath(new URL('.', import.meta.url)),
		// Pre-bundle up front, so Vite does not reload the browser in the middle of a test run.
		optimizeDeps: { include: ['lit', 'lit/directives/repeat.js', 'lit/directives/unsafe-svg.js', '@lit/context'] },
		test: {
			attachmentsDir: 'tests/.vitest/attachments',
			coverage: {
				reportsDirectory: 'tests/coverage',
				provider: 'v8',
				include: ['packages/core/src/**/*.ts', 'src/packages/**/*.ts'],
				// The barrel and the manifests of each package hold no logic: end-to-end tests load them.
				exclude: [
					'**/*.test.ts',
					'packages/core/src/test-utils.ts',
					'packages/core/src/**/index.ts',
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
						include: ['src/**/*.test.ts', 'packages/*/src/**/*.test.ts'],
						exclude: ['node_modules/**'],
						browser: {
							enabled: true,
							headless: true,
							provider: playwright(),
							instances: [{ browser: 'chromium' }],
						},
					},
				},
			],
		},
	}),
);
