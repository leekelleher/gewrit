<?php
// The web server of the PHP tests: the built app, and the storage server in api/. Run by serve-php.ts.

$site = getenv('GEWRIT_SITE');
$path = parse_url($_SERVER['REQUEST_URI'], PHP_URL_PATH);

if ($path === '/api/') {
	// What a web server sets after it asked for a password.
	if (isset($_SERVER['HTTP_X_TEST_LOGIN'])) {
		$_SERVER['AUTH_TYPE'] = 'Basic';
		$_SERVER['REMOTE_USER'] = $_SERVER['HTTP_X_TEST_LOGIN'];
	}
	require $site . 'api/index.php';
	return true;
}

// The app of the tests, with its documents on the server.
if ($path === '/gewrit.config.json') {
	header('Content-Type: application/json');
	$config = file_get_contents($_SERVER['DOCUMENT_ROOT'] . '/gewrit.config.json');
	echo str_replace('packages/storage-local.js', 'packages/storage-http.js', $config);
	return true;
}

return false;
