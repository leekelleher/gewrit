import { loadConfig, loadPackages } from '@gewrit/core';

async function startMockApi() {
	const { worker } = await import('./mocks/browser.ts');
	await worker.start({ onUnhandledFrame: 'bypass' });
}

async function boot() {
	if (import.meta.env.DEV || import.meta.env.VITE_MOCK_API === 'true') {
		await startMockApi();
	}

	const app = document.querySelector('gw-app');
	if (!app) throw new Error('<gw-app> is missing from the page.');

	const config = await loadConfig(`${import.meta.env.BASE_URL}gewrit.config.json`);
	// The settings come first: the entry points and the providers read them.
	app.settings.configure(config.settings);
	await loadPackages(app.registry, config.packages);
	// Wait for the entry points, so the page does not show before they ran (the theme, for example).
	await app.entryPoints.start();
	// Setting the config last tells the page that boot is done.
	app.config = config;
}

boot().catch((error) => {
	console.error('Gewrit failed to start.', error);
});
