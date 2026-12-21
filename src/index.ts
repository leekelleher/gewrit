import { loadConfig } from './core/config/config.ts';
import '@gewrit/core';

async function boot() {
	const app = document.querySelector('gw-app');
	if (!app) throw new Error('<gw-app> is missing from the page.');

	await app.boot(await loadConfig(`${import.meta.env.BASE_URL}gewrit.config.json`));
}

boot().catch((error) => {
	console.error('Gewrit failed to start.', error);
	document.querySelector('gw-app')?.failBoot();
});
