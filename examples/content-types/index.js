// A Gewrit package that is data only: three content types. A document of one of their collections shows as a form,
// with the fields in its YAML front matter, and the body below them.
// List its URL in `gewrit.config.json`, and give the storage the collections:
// `{ "settings": { "storage-local.collections": "blog, puzzles, reviews" } }`

/** The name of the package. */
export const name = 'Content types';

/**
 * A property, shown by one of the built-in property editors.
 * @param {string} key
 * @param {string} label
 * @param {string} editor
 * @param {Record<string, unknown>} [settings]
 */
const property = (key, label, editor, settings = {}) => ({
	key,
	label,
	propertyEditor: `Gw.PropertyEditor.${editor}`,
	...settings,
});

/** @type {import('@gewrit/forms').GwContentTypeManifest[]} */
export const extensions = [
	{
		type: 'contentType',
		alias: 'Example.ContentType.BlogPost',
		name: 'Blog post',
		meta: {
			collection: 'blog',
			label: 'blog post',
			filename: '{date}-{title}',
			properties: [
				property('title', 'Title', 'Text'),
				property('date', 'Date', 'Date', { default: 'today' }),
				property('tags', 'Tags', 'Tags'),
				property('draft', 'Draft', 'YesNo'),
			],
		},
	},
	{
		type: 'contentType',
		alias: 'Example.ContentType.JigsawPuzzle',
		name: 'Jigsaw puzzle',
		meta: {
			collection: 'puzzles',
			label: 'jigsaw puzzle',
			filename: '{title}',
			// Fields only, and no body.
			body: false,
			properties: [
				property('title', 'Title', 'Text'),
				property('brand', 'Brand', 'Text'),
				property('pieces', 'Pieces', 'Number', { min: 1, step: 1 }),
				property('finished', 'Finished', 'Date'),
				property('condition', 'Condition', 'Choice', { options: ['new', 'good', 'pieces missing'] }),
				property('rating', 'Rating', 'Rating'),
			],
		},
	},
	{
		type: 'contentType',
		alias: 'Example.ContentType.MovieReview',
		name: 'Movie review',
		meta: {
			collection: 'reviews',
			label: 'movie review',
			filename: '{title}-{year}',
			properties: [
				property('title', 'Title', 'Text'),
				property('year', 'Year', 'Number', { min: 1888, step: 1 }),
				property('seen', 'Seen on', 'Date', { default: 'today' }),
				property('rating', 'Rating', 'Rating'),
				property('summary', 'Summary', 'MultilineText'),
			],
		},
	},
];
