import { defineConfig, devices } from '@playwright/test';

const port = 4173;
const fixturesPort = 4174;

export default defineConfig({
	testDir: './src/e2e',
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
			// The build enables the MSW mock API, so the end-to-end tests need no server.
			command: `npm run build && npm run preview -- --port ${port} --strictPort`,
			url: `http://localhost:${port}`,
			env: { VITE_MOCK_API: 'true' },
			reuseExistingServer: !process.env.CI,
			timeout: 120_000,
		},
		{
			// Another origin: the tests load extension packages from here (examples/ and src/e2e/fixtures/).
			command: 'node src/e2e/serve-fixtures.ts',
			url: `http://localhost:${fixturesPort}/examples/hello/index.js`,
			env: { PORT: String(fixturesPort) },
			reuseExistingServer: !process.env.CI,
		},
	],
});
