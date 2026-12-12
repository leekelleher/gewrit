import type { Seed } from './store.ts';

export const seed: Seed = {
	collections: [
		{
			id: 'blog',
			label: 'Blog',
			documents: [
				{
					id: '2026-09-02-hello-gewrit',
					text: '---\ntitle: Hello, Gewrit\ndate: 2026-09-02\nslug: hello-gewrit\ntags: meta\n---\n\nThe first post.\n',
				},
				{
					id: '2008-03-09-an-old-post',
					text: '---\ntitle: An old post\ndate: 2008-03-09\nslug: an-old-post\ntags: archive\n---\n\n- one\n- two\n',
				},
				{
					id: '2025-01-15-no-title',
					text: '---\ndate: 2025-01-15\n---\n\nA post without a title.\n',
				},
			],
		},
		{
			id: 'notes',
			label: 'Notes',
			documents: [{ id: 'scratch', text: 'Just some text.\n' }],
		},
	],
};
