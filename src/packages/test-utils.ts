import { GW_SETTINGS_CONTEXT, GwAppElement, GwExtensionRegistry, GwSettingsManager } from '@gewrit/core';
import type { GwCommandContext, GwManifest, GwSettingValue } from '@gewrit/core';
import { getResponse } from 'msw';
import { seed } from '../mocks/fixtures.ts';
import { createHandlers } from '../mocks/handlers.ts';
import { MockStore } from '../mocks/store.ts';

/** Wait for pending microtasks and a frame, for example after a lazy element loader. */
export function settle(): Promise<void> {
	return new Promise((resolve) => requestAnimationFrame(() => setTimeout(resolve)));
}

/** Mount a real `<gw-app>` with some extensions, and wait until its lazy elements have rendered. */
export async function mountApp(...extensions: GwManifest[]): Promise<GwAppElement> {
	const app = new GwAppElement();
	document.body.append(app);
	app.registry.registerMany(extensions);
	await app.updateComplete;
	await settle();
	return app;
}

/**
 * The context that an entry point or a provider factory gets, with the settings of `extensions`.
 * `site` holds the values of the site. The values of the user are kept in memory only.
 */
export function settingsContext(
	extensions: GwManifest[],
	site: Record<string, GwSettingValue> = {},
): GwCommandContext & { settings: GwSettingsManager } {
	const registry = new GwExtensionRegistry();
	registry.registerMany(extensions);
	const settings = new GwSettingsManager(registry, { getItem: () => null, setItem: () => {} });
	settings.configure(site);
	return {
		settings,
		host: document.createElement('div'),
		consume: (context) => {
			if (context !== GW_SETTINGS_CONTEXT) throw new Error('Only the settings are provided here.');
			return settings as never;
		},
	};
}

/** Find the first element that matches `selector`, looking through shadow roots. */
export function deepQuery<T extends Element = Element>(root: ParentNode, selector: string): T | null {
	const found = root.querySelector<T>(selector);
	if (found) return found;
	for (const element of root.querySelectorAll('*')) {
		const inner = element.shadowRoot && deepQuery<T>(element.shadowRoot, selector);
		if (inner) return inner;
	}
	return null;
}

/**
 * Answer `fetch()` with the mock server API (`src/mocks`), over a fresh store. The page's base URL is the origin,
 * as it is for the real app. Returns the store and a function that undoes it.
 */
export function mockServerApi(): { store: MockStore; restore: () => void } {
	const store = new MockStore(seed);
	const handlers = createHandlers(store);
	const base = document.createElement('base');
	base.href = `${location.origin}/`;
	document.head.append(base);
	const original = window.fetch;
	window.fetch = async (input, init) => {
		const response = await getResponse(handlers, new Request(input, init));
		return response ?? Response.error();
	};
	return {
		store,
		restore: () => {
			window.fetch = original;
			base.remove();
		},
	};
}

/** Remove the apps added with `mountApp()`. Call it in `afterEach`. */
export function unmountApps(): void {
	for (const app of document.querySelectorAll('gw-app')) app.remove();
}
