// Lucide (https://lucide.dev) is licensed under the ISC licence, copyright (c) 2026 Lucide Icons and Contributors.
// Some Lucide icons are derived from Feather (MIT licence, copyright (c) 2013-present Cole Bemis).
// The full notices are in apps/editor/src/public/THIRD-PARTY-NOTICES.md.

/**
 * The SVG of a Lucide icon, from the inside of its `<svg>`. Lucide draws with strokes: the SVG has `fill="none"`,
 * which `gw-icon` leaves alone.
 */
export const lucide = (body: string): string =>
	`<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${body}</svg>`;
