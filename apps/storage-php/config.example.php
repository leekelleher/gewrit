<?php
// Copy this file to config.php, next to index.php.
//
// One line for each collection: its id, and the files that are its documents. Only the files directly in the folder
// count, and the name of a file without its extension is the id of the document. Keep the folders outside the web
// root, or protect them.
return [
	'collections' => [
		'blog' => __DIR__ . '/../../documents/blog/*.md',
		'notes' => __DIR__ . '/../../documents/notes/*.txt',
	],
];
