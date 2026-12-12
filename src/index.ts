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
	await loadPackages(app.registry, config.packages);
	// Setting the config last tells the page that boot is done.
	app.config = config;
}

boot().catch((error) => {
	console.error('Gewrit failed to start.', error);
});
