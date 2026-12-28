import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { mountApp, settingsContext, unmountApps } from '@gewrit/test-utils';
import entryPoint from './entry-point.ts';
import icons from './icons.ts';
import { extensions } from './extension.ts';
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
		ctx.settings.set(SCHEME_KEY, 'system');
		expect(token()).toBe('');
		cleanup();
		ctx.settings.set(SCHEME_KEY, 'dark');
		expect(token()).toBe('');
	});
});

describe('the theme package, in the app', () => {
	it('applies the stored choice when the app starts, before any command runs', async () => {
		localStorage.setItem('gewrit:settings', JSON.stringify({ [SCHEME_KEY]: 'dark' }));
		const app = await mountApp(...extensions);
		await app.entryPoints.start();
		expect(token()).toBe('dark');
		await app.entryPoints.stop();
	});

	it('switches the scheme when the command runs, and the shell follows', async () => {
		const app = await mountApp(...extensions);
		await app.entryPoints.start();
		// A context provider ignores requests from its own host, so the command runs from an element inside the app.
		const host = app.shadowRoot!.appendChild(document.createElement('div'));
		expect(await app.commands.execute('Gw.Command.Theme.Toggle', host)).toBe(true);
		await vi.waitFor(() => expect(['light', 'dark']).toContain(token()));
		expect(getComputedStyle(app).colorScheme).toBe(token());
		expect(app.settings.get(SCHEME_KEY)).toBe(token());
		await app.entryPoints.stop();
	});

	it('has the icon of its command', () => {
		expect(icons.moon).toContain('<svg');
		expect(extensions.find((manifest) => manifest.alias === 'Gw.Command.Theme.Toggle')).toMatchObject({
			meta: { icon: 'moon' },
		});
	});

	it('has a command that toggles', () => {
		const ctx = settingsContext(extensions);
		toggle.execute(ctx);
		expect(['light', 'dark']).toContain(ctx.settings.get(SCHEME_KEY));
	});
});
