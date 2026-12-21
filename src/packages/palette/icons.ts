// The palette icons are from Lucide.
// Lucide (https://lucide.dev) is licensed under the ISC licence, copyright (c) 2026 Lucide Icons and Contributors.
// Derived from Feather (MIT licence, copyright (c) 2013-present Cole Bemis): "search".
// The full notices are in src/public/THIRD-PARTY-NOTICES.md.
// Lucide draws with strokes: the svg has `fill="none"`, which the icon element leaves alone.
const lucide = (body: string): string =>
	`<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${body}</svg>`;

export default {
	'command-palette': lucide(
		'<path d="M21 5H3"/><path d="M10 12H3"/><path d="M10 19H3"/><circle cx="17" cy="15" r="3"/><path d="m21 19-1.9-1.9"/>',
	), // text-search
	search: lucide('<path d="m21 21-4.34-4.34"/><circle cx="11" cy="11" r="8"/>'), // search
};
