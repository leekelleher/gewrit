<?php
// The web server of the PHP tests: the built app, the storage server in api/ and the media server in media/. Run by serve-php.ts.

$site = getenv('GEWRIT_SITE');
$path = parse_url($_SERVER['REQUEST_URI'], PHP_URL_PATH);

// The media server is in media-api/: media/ holds its images.
$servers = ['/api/' => 'api', '/media/' => 'media-api'];
if (isset($servers[$path])) {
	// What a web server sets after it asked for a password.
	if (isset($_SERVER['HTTP_X_TEST_LOGIN'])) {
		$_SERVER['AUTH_TYPE'] = 'Basic';
		$_SERVER['REMOTE_USER'] = $_SERVER['HTTP_X_TEST_LOGIN'];
	}
	require $site . $servers[$path] . '/index.php';
	return true;
}

// The images, at the URL that the config of the media server names.
if (str_starts_with($path, '/assets/media/')) {
	// The folder that a test named: see the config of the media server in serve-php.ts.
	$folder = preg_replace('/[^A-Za-z0-9_-]/', '', $_SERVER['HTTP_X_TEST_FOLDER'] ?? '') ?: 'media';
	$file = $site . $folder . '/' . basename(rawurldecode($path));
	if (!is_file($file)) return false;
	header('Content-Type: ' . (getimagesize($file)['mime'] ?? 'application/octet-stream'));
	readfile($file);
	return true;
}

// The app of the tests, with its documents and images on the server.
if ($path === '/gewrit.config.json') {
	header('Content-Type: application/json');
	$config = file_get_contents($_SERVER['DOCUMENT_ROOT'] . '/gewrit.config.json');
	echo str_replace(
		['packages/storage-local.js', '"packages/text-insert.js"'],
		['packages/storage-http.js', '"packages/text-insert.js", "packages/media.js"'],
		$config,
	);
	return true;
}

return false;
