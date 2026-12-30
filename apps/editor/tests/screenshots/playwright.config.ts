// `npm run screenshots`: the pictures of the README, made from the demo build. These are not tests, so `test:e2e` does
// not run them. The animation needs `ffmpeg`: on the path, or named by `FFMPEG`.
import { fileURLToPath } from 'node:url';
import { defineConfig, devices } from '@playwright/test';

const port = 4175;
// The commands of the web server run from the root of the repository, where the npm scripts are.
const cwd = fileURLToPath(new URL('../../../../', import.meta.url));

export default defineConfig({
	testDir: '.',
	outputDir: '../results/screenshots',
	reporter: 'list',
	use: { ...devices['Desktop Chrome'], locale: 'en-GB', baseURL: `http://localhost:${port}` },
	webServer: {
		cwd,
		command: `npx vite build --config apps/editor/vite.config.ts --mode demo && npm run preview -- --port ${port} --strictPort`,
		url: `http://localhost:${port}`,
		timeout: 120_000,
	},
});
