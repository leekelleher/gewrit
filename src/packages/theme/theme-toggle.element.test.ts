import type { GwAppElement } from '@gewrit/core';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { deepQuery, mountApp, unmountApps } from '../test-utils.ts';
import { extensions } from './index.ts';
import { STORAGE_KEY } from './theme.ts';
import toggle from './toggle-command.ts';

const token = () => document.documentElement.style.getPropertyValue('--gw-color-scheme');

beforeEach(() => localStorage.clear());
afterEach(() => {
	unmountApps();
	localStorage.clear();
	document.documentElement.style.removeProperty('--gw-color-scheme');
});

async function mount(): Promise<GwAppElement> {
	const app = await mountApp(...extensions);
	await vi.waitFor(() => expect(deepQuery(app.shadowRoot!, 'gw-theme-toggle')).not.toBeNull());
	return app;
}

describe('the theme package', () => {
	it('applies the stored choice when the toolbar button connects', async () => {
		localStorage.setItem(STORAGE_KEY, 'dark');
		await mount();
		expect(token()).toBe('dark');
	});

	it('shows the core toolbar button, labelled and with an icon', async () => {
		const app = await mount();
		const inner = deepQuery<HTMLElement>(
			deepQuery(app.shadowRoot!, 'gw-theme-toggle')!.shadowRoot!,
			'gw-toolbar-button',
		)!;
		await vi.waitFor(() =>
			expect(inner.shadowRoot!.querySelector('button')?.getAttribute('aria-label')).toBe('Toggle dark mode'),
		);
		await vi.waitFor(() => expect(deepQuery(inner.shadowRoot!, 'svg')).not.toBeNull());
	});

	it('switches the scheme when the button is pressed, and the shell follows', async () => {
		const app = await mount();
		const inner = deepQuery<HTMLElement>(
			deepQuery(app.shadowRoot!, 'gw-theme-toggle')!.shadowRoot!,
			'gw-toolbar-button',
		)!;
		await vi.waitFor(() => expect(inner.shadowRoot!.querySelector('button')).not.toBeNull());
		inner.shadowRoot!.querySelector('button')!.click();
		await vi.waitFor(() => expect(['light', 'dark']).toContain(token()));
		expect(getComputedStyle(app).colorScheme).toBe(token());
		expect(localStorage.getItem(STORAGE_KEY)).toBe(token());
	});

	it('has a command that toggles', () => {
		toggle.execute({ host: document.body, consume: () => undefined as never });
		expect(['light', 'dark']).toContain(localStorage.getItem(STORAGE_KEY));
	});
});
