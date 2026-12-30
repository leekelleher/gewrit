// The icons of text-insert are from Lucide.
// Lucide (https://lucide.dev) is licensed under the ISC licence, copyright (c) 2026 Lucide Icons and Contributors.
// Derived from Feather (MIT licence, copyright (c) 2013-present Cole Bemis): "clock", "hash", "key".
// The full notices are in apps/editor/src/public/THIRD-PARTY-NOTICES.md.
import { lucide } from '@gewrit/core';

export default {
	clock: lucide('<circle cx="12" cy="12" r="10"/><path d="M12 6v6l4 2"/>'), // clock
	hash: lucide(
		'<line x1="4" x2="20" y1="9" y2="9"/><line x1="4" x2="20" y1="15" y2="15"/><line x1="10" x2="8" y1="3" y2="21"/><line x1="16" x2="14" y1="3" y2="21"/>',
	), // hash
	key: lucide(
		'<path d="m2 21 9.6-9.6"/><path d="m7.5 15.5 2.3 2.3a1 1 0 0 1 0 1.4l-2.1 2.1a1 1 0 0 1-1.4 0L4 19"/><circle cx="15.5" cy="7.5" r="5.5"/>',
	), // key
	words: lucide(
		'<circle cx="7" cy="12" r="3"/><path d="M10 9v6"/><circle cx="17" cy="12" r="3"/><path d="M14 7v8"/><path d="M22 17v1c0 .5-.5 1-1 1H3c-.5 0-1-.5-1-1v-1"/>',
	), // whole-word
};
