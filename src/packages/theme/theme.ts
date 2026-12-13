import type { GwSettingValue, GwSettingsManager } from '@gewrit/core';

export type Scheme = 'light' | 'dark';

/** The setting that holds the choice of the user: `light`, `dark`, or `system`. */
export const SCHEME_KEY = 'theme.scheme';

/** The page-wide token that the shell's `color-scheme` follows. Without it, the shell follows the system. */
const TOKEN = '--gw-color-scheme';

const isScheme = (value: unknown): value is Scheme => value === 'light' || value === 'dark';

/** The scheme in use: the choice of the user, or else the system's. */
export function currentScheme(settings: GwSettingsManager): Scheme {
	const value = settings.get(SCHEME_KEY);
	if (isScheme(value)) return value;
	return matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
}

/** Put the value of the setting on the page. With `system`, the shell follows the system. */
export function applyScheme(value: GwSettingValue): void {
	if (isScheme(value)) document.documentElement.style.setProperty(TOKEN, value);
	else document.documentElement.style.removeProperty(TOKEN);
}

/** Switch between light and dark. The setting remembers it, and the entry point applies it. */
export function toggleScheme(settings: GwSettingsManager): Scheme {
	const next: Scheme = currentScheme(settings) === 'dark' ? 'light' : 'dark';
	settings.set(SCHEME_KEY, next);
	return next;
}
