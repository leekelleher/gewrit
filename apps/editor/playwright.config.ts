import { fileURLToPath } from 'node:url';
import { defineConfig, devices } from '@playwright/test';

const port = 4173;
const fixturesPort = 4174;
// The commands of the web servers run from the root of the repository, where the npm scripts are.
const cwd = fileURLToPath(new URL('../../', import.meta.url));

export default defineConfig({
	testDir: './tests/e2e',
	outputDir: './tests/results',
	fullyParallel: true,
	forbidOnly: !!process.env.CI,
	retries: process.env.CI ? 1 : 0,
	reporter: process.env.CI ? 'github' : 'list',
	use: {
		baseURL: `http://localhost:${port}`,
		trace: 'on-first-retry',
	},
	projects: [{ name: 'chromium', use: { ...devices['Desktop Chrome'] } }],
	webServer: [
		{
			// The app keeps its documents in the browser (storage-local), so the end-to-end tests need no server.
			cwd,
			command: `npm run build && npm run preview -- --port ${port} --strictPort`,
			url: `http://localhost:${port}`,
			reuseExistingServer: !process.env.CI,
			timeout: 120_000,
		},
		{
			// Another origin: the tests load extension packages from here (examples/ and tests/e2e/fixtures/ of the editor).
			cwd,
			command: 'node apps/editor/tests/e2e/serve-fixtures.ts',
			url: `http://localhost:${fixturesPort}/examples/hello/index.js`,
			env: { PORT: String(fixturesPort) },
			reuseExistingServer: !process.env.CI,
		},
	],
});
