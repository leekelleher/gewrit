export type Scheme = 'light' | 'dark';

/** Where the choice of the user is kept. */
export const STORAGE_KEY = 'gewrit:theme';

/** The page-wide token that the shell's `color-scheme` follows. Without it, the shell follows the system. */
const TOKEN = '--gw-color-scheme';

function storedScheme(): Scheme | undefined {
	const value = localStorage.getItem(STORAGE_KEY);
	return value === 'light' || value === 'dark' ? value : undefined;
}

/** The scheme in use: the choice of the user, or else the system's. */
export function currentScheme(): Scheme {
	return storedScheme() ?? (matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light');
}

/** Apply the choice of the user to the page. With no choice, the shell follows the system. */
export function applyStoredScheme(): void {
	const scheme = storedScheme();
	if (scheme) document.documentElement.style.setProperty(TOKEN, scheme);
	else document.documentElement.style.removeProperty(TOKEN);
}

/** Switch between light and dark, and remember it. */
export function toggleScheme(): Scheme {
	const next: Scheme = currentScheme() === 'dark' ? 'light' : 'dark';
	localStorage.setItem(STORAGE_KEY, next);
	applyStoredScheme();
	return next;
}
