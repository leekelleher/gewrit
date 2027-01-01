// The Markdown icons are from Lucide.
// Lucide (https://lucide.dev) is licensed under the ISC licence, copyright (c) 2026 Lucide Icons and Contributors.
// Derived from Feather (MIT licence, copyright (c) 2013-present Cole Bemis): "italic", "code", "link", "corner-down-left".
// The full notices are in apps/editor/src/public/THIRD-PARTY-NOTICES.md.
import { lucide } from '@gewrit/core';

export default {
	bold: lucide('<path d="M6 12h9a4 4 0 0 1 0 8H7a1 1 0 0 1-1-1V5a1 1 0 0 1 1-1h7a4 4 0 0 1 0 8"/>'), // letter-b
	italic: lucide(
		'<line x1="19" x2="10" y1="4" y2="4"/><line x1="14" x2="5" y1="20" y2="20"/><line x1="15" x2="9" y1="4" y2="20"/>',
	), // italic
	code: lucide('<path d="m16 18 6-6-6-6"/><path d="m8 6-6 6 6 6"/>'), // code
	link: lucide(
		'<path d="m11 6 1.5-1.5a5 5 0 0 1 8.415 3.51A5 5 0 0 1 19.5 11.5L18 13"/><path d="m13 18-1.5 1.5a5 5 0 0 1-8.415-3.51A5 5 0 0 1 4.5 12.5L6 11"/><path d="m9 15 6-6"/>',
	), // link
	list: lucide(
		'<path d="M3 5h.01"/><path d="M3 12h.01"/><path d="M3 19h.01"/><path d="M8 5h13"/><path d="M8 12h13"/><path d="M8 19h13"/>',
	), // list
	'list-ordered': lucide(
		'<path d="M11 5h10"/><path d="M11 12h10"/><path d="M11 19h10"/><path d="M4 4h1v5"/><path d="M4 9h2"/><path d="M6.5 20H3.4c0-1 2.6-1.925 2.6-3.5a1.5 1.5 0 0 0-2.6-1.02"/>',
	), // list-ordered
	'text-quote': lucide('<path d="M17 5H3"/><path d="M21 12H8"/><path d="M21 19H8"/><path d="M3 12v7"/>'), // text-quote
	indent: lucide('<path d="M21 5H11"/><path d="M21 12H11"/><path d="M21 19H11"/><path d="m3 8 4 4-4 4"/>'), // list-indent-increase
	unindent: lucide('<path d="M21 5H11"/><path d="M21 12H11"/><path d="M21 19H11"/><path d="m7 8-4 4 4 4"/>'), // list-indent-decrease
	tab: lucide('<path d="M17 12H3"/><path d="m11 18 6-6-6-6"/><path d="M21 5v14"/>'), // arrow-right-to-line
	enter: lucide('<path d="M20 4v7a4 4 0 0 1-4 4H4"/><path d="m9 10-5 5 5 5"/>'), // corner-down-left
};
