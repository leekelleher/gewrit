// The document icons are from Lucide.
// Lucide (https://lucide.dev) is licensed under the ISC licence, copyright (c) 2026 Lucide Icons and Contributors.
// Derived from Feather (MIT licence, copyright (c) 2013-present Cole Bemis): "plus", "search" and "trash-2".
// The full notices are in apps/editor/src/public/THIRD-PARTY-NOTICES.md.
import { lucide } from '@gewrit/core';

export default {
	file: lucide(
		'<path d="M6 22a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h8a2.4 2.4 0 0 1 1.704.706l3.588 3.588A2.4 2.4 0 0 1 20 8v12a2 2 0 0 1-2 2z"/><path d="M14 2v5a1 1 0 0 0 1 1h5"/>',
	), // file
	plus: lucide('<path d="M5 12h14"/><path d="M12 5v14"/>'), // plus
	save: lucide(
		'<path d="M15.2 3a2 2 0 0 1 1.4.6l3.8 3.8a2 2 0 0 1 .6 1.4V19a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2z"/><path d="M17 21v-7a1 1 0 0 0-1-1H8a1 1 0 0 0-1 1v7"/><path d="M7 3v4a1 1 0 0 0 1 1h7"/>',
	), // save
	search: lucide('<path d="m21 21-4.34-4.34"/><circle cx="11" cy="11" r="8"/>'), // search
	trash: lucide(
		'<path d="M10 11v6"/><path d="M14 11v6"/><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6"/><path d="M3 6h18"/><path d="M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/>',
	), // trash-2
	undo: lucide('<path d="M9 14 4 9l5-5"/><path d="M4 9h10.5a5.5 5.5 0 0 1 5.5 5.5a5.5 5.5 0 0 1-5.5 5.5H11"/>'), // undo-2
};
