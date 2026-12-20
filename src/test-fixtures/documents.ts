/** Documents that tests start with: the unit tests (a fake storage provider) and the end-to-end tests (localStorage). */
export const documents: Record<string, Record<string, string>> = {
	blog: {
		'2026-09-02-hello-gewrit':
			'---\ntitle: Hello, Gewrit\ndate: 2026-09-02\nslug: hello-gewrit\ntags: meta\n---\n\nThe first post.\n',
		'2008-03-09-an-old-post':
			'---\ntitle: An old post\ndate: 2008-03-09\nslug: an-old-post\ntags: archive\n---\n\n- one\n- two\n',
		'2025-01-15-no-title': '---\ndate: 2025-01-15\n---\n\nA post without a title.\n',
	},
	notes: {
		scratch: 'Just some text.\n',
	},
};
