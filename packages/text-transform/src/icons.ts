// The icons of text-transform are from Lucide.
// Lucide (https://lucide.dev) is licensed under the ISC licence, copyright (c) 2026 Lucide Icons and Contributors.
// Derived from Feather (MIT licence, copyright (c) 2013-present Cole Bemis): "lock".
// The full notices are in apps/editor/src/public/THIRD-PARTY-NOTICES.md.
import { lucide } from '@gewrit/core';

export default {
	lock: lucide('<rect width="18" height="11" x="3" y="11" rx="2" ry="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/>'), // lock
	unlock: lucide('<rect width="18" height="11" x="3" y="11" rx="2" ry="2"/><path d="M7 11V7a5 5 0 0 1 9.9-1"/>'), // lock-open
	sort: lucide(
		'<path d="m3 16 4 4 4-4"/><path d="M7 20V4"/><path d="M20 8h-5"/><path d="M15 10V6.5a2.5 2.5 0 0 1 5 0V10"/><path d="M15 14h5l-5 6h5"/>',
	), // arrow-down-a-z
	shuffle: lucide(
		'<path d="m18 14 4 4-4 4"/><path d="m18 2 4 4-4 4"/><path d="M2 18h1.973a4 4 0 0 0 3.3-1.7l5.454-8.6a4 4 0 0 1 3.3-1.7H22"/><path d="M2 6h1.972a4 4 0 0 1 3.6 2.2"/><path d="M22 18h-6.041a4 4 0 0 1-3.3-1.8l-.359-.45"/>',
	), // shuffle
};
