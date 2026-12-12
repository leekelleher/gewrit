import { fileURLToPath } from 'node:url';
import { playwright } from '@vitest/browser-playwright';
import { defineConfig, mergeConfig } from 'vitest/config';
import viteConfig from './vite.config.ts';

export default mergeConfig(
	viteConfig,
	defineConfig({
		// Vite's root is src/, but the tests are found from the repository root.
		root: fileURLToPath(new URL('.', import.meta.url)),
		test: {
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
