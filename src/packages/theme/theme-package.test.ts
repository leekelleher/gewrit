import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { deepQuery, mountApp, settingsContext, unmountApps } from '../test-utils.ts';
import entryPoint from './entry-point.ts';
import { extensions } from './index.ts';
import { SCHEME_KEY } from './theme.ts';
import toggle from './toggle-command.ts';

const token = () => document.documentElement.style.getPropertyValue('--gw-color-scheme');

beforeEach(() => localStorage.clear());
afterEach(() => {
	unmountApps();
	localStorage.clear();
	document.documentElement.style.removeProperty('--gw-color-scheme');
});

describe('the theme entry point', () => {
	it('applies the scheme at once, and follows the setting', () => {
		const ctx = settingsContext(extensions);
		ctx.settings.set(SCHEME_KEY, 'dark');
		const cleanup = entryPoint.onInit({ ...ctx, registry: undefined as never }) as () => void;
		expect(token()).toBe('dark');
		ctx.settings.set(SCHEME_KEY, 'light');
		expect(token()).toBe('light');
		ctx.settings.reset(SCHEME_KEY);
		expect(token()).toBe('');
		cleanup();
		ctx.settings.set(SCHEME_KEY, 'dark');
		expect(token()).toBe('');
	});
});

describe('the theme package, in the app', () => {
	it('applies the stored choice when the app starts, before any toolbar button exists', async () => {
		localStorage.setItem('gewrit:settings', JSON.stringify({ [SCHEME_KEY]: 'dark' }));
		const app = await mountApp(...extensions);
		await app.entryPoints.start();
		expect(token()).toBe('dark');
		await app.entryPoints.stop();
	});

	it('shows the core toolbar button, labelled and with an icon', async () => {
		const app = await mountApp(...extensions);
		const button = await vi.waitFor(() => {
			const found = deepQuery<HTMLElement>(app.shadowRoot!, 'gw-toolbar-button');
			expect(found).not.toBeNull();
			return found!;
		});
		await vi.waitFor(() =>
			expect(button.shadowRoot!.querySelector('button')?.getAttribute('aria-label')).toBe('Toggle dark mode'),
		);
		await vi.waitFor(() => expect(deepQuery(button.shadowRoot!, 'svg')).not.toBeNull());
	});

	it('switches the scheme when the button is pressed, and the shell follows', async () => {
		const app = await mountApp(...extensions);
		await app.entryPoints.start();
		const button = await vi.waitFor(() => {
			const found = deepQuery<HTMLElement>(app.shadowRoot!, 'gw-toolbar-button');
			expect(found?.shadowRoot?.querySelector('button')).toBeTruthy();
			return found!;
		});
		button.shadowRoot!.querySelector('button')!.click();
		await vi.waitFor(() => expect(['light', 'dark']).toContain(token()));
		expect(getComputedStyle(app).colorScheme).toBe(token());
		expect(app.settings.get(SCHEME_KEY)).toBe(token());
		await app.entryPoints.stop();
	});

	it('has a command that toggles', () => {
		const ctx = settingsContext(extensions);
		toggle.execute(ctx);
		expect(['light', 'dark']).toContain(ctx.settings.get(SCHEME_KEY));
	});
});
