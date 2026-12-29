export default {
	media_delete: (name: string) => `Delete ${name}`,
	media_delete_confirm: (name: string) => `Delete ${name}? Pages that use it will show a broken image.`,
	media_delete_failed: 'The image was not deleted',
	media_delete_label: 'Delete',
	media_empty: 'No images.',
	media_filter: 'Filter images',
	media_insert: (name: string) => `Insert ${name}`,
	media_library: 'Media library',
	media_not_inserted: 'Uploaded, but not inserted',
	media_upload: 'Upload',
	media_upload_failed: 'The upload failed',
	media_uploading: 'Uploading…',
};
