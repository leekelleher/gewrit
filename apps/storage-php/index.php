<?php
// The Gewrit storage server: text files in the folders that config.php names. See README.md.
// The API is the one of packages/storage-http/README.md.
declare(strict_types=1);

// Errors go to the log. They are never part of an answer.
ini_set('display_errors', '0');
header('Cache-Control: no-store');
header('X-Content-Type-Options: nosniff');

function respond(int $status, mixed $data = null): never
{
	http_response_code($status);
	if ($data !== null) {
		header('Content-Type: application/json; charset=utf-8');
		echo json_encode($data, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES | JSON_THROW_ON_ERROR);
	}
	exit;
}

/** `$kind` is a `GwStorageErrorKind`. A message never names a path of the server. */
function fail(int $status, string $kind, string $message): never
{
	respond($status, ['kind' => $kind, 'message' => $message]);
}

set_exception_handler(function (Throwable $error): void {
	error_log((string) $error);
	fail(500, 'failed', 'The server failed. Its log says why.');
});

/**
 * Has the web server logged the user in? Without a login, only PHP's own server answers, to this computer and by one
 * of its own names. `PHP_AUTH_USER` does not count: it is what the browser sent, checked or not.
 */
function allowed(): bool
{
	if (!empty($_SERVER['AUTH_TYPE']) && !empty($_SERVER['REMOTE_USER'])) return true;
	if (PHP_SAPI !== 'cli-server') return false;
	// The address alone is not enough: behind a proxy, every visitor has one of this computer.
	$host = preg_replace('/:\d+\z/', '', strtolower($_SERVER['HTTP_HOST'] ?? ''));
	return in_array($_SERVER['REMOTE_ADDR'] ?? '', ['127.0.0.1', '::1'], true)
		&& in_array($host, ['localhost', '127.0.0.1', '[::1]'], true);
}

/** The same ids as `isDocumentId()` of `@gewrit/documents`. None of them can leave a folder. */
function is_document_id(string $id): bool
{
	return preg_match('/^[A-Za-z0-9][A-Za-z0-9._-]*\z/', $id) === 1;
}

/** A parameter of the URL, or null when it is not there. */
function parameter(string $name): ?string
{
	$value = $_GET[$name] ?? null;
	if ($value !== null && !is_string($value)) fail(400, 'invalid', "The parameter \"$name\" is not a text.");
	return $value;
}

/** The folder and the extension of a collection, from a path such as `/some/folder/*.md`. */
function collection(array $collections, string $id): array
{
	if (!isset($collections[$id])) fail(404, 'not-found', 'Collection not found');
	$pattern = $collections[$id];
	$name = basename($pattern);
	if (!str_starts_with($name, '*.')) fail(500, 'failed', "The path of the collection \"$id\" must end in a name such as *.md.");
	$folder = dirname($pattern);
	if (!is_dir($folder)) fail(500, 'failed', "The folder of the collection \"$id\" is missing.");
	return [$folder, substr($name, 1)];
}

/** The bytes of a document. */
function bytes(string $path): string
{
	if (!is_file($path)) fail(404, 'not-found', 'Document not found');
	$bytes = file_get_contents($path);
	if ($bytes === false) fail(500, 'failed', 'The document could not be read.');
	return $bytes;
}

/** The version of a document: it changes with every byte, also twice within one second. */
function version_of(string $bytes): string
{
	return hash('sha256', $bytes);
}

/** Stop unless `$version` is the current one of the document, or `*`. */
function require_version(string $bytes, ?string $version): void
{
	if ($version !== '*' && $version !== version_of($bytes)) fail(412, 'conflict', 'It changed since it was read. Reload it.');
}

/**
 * One write at a time in a folder, so that nothing changes between the check of a version and the write. The lock is
 * held until the request ends.
 */
function lock(string $folder): void
{
	static $handle;
	$handle = @fopen("$folder/.gewrit-lock", 'c');
	if ($handle === false || !flock($handle, LOCK_EX)) fail(500, 'failed', 'The folder could not be locked.');
}

/** Write a file in one step, so that nobody reads half of it, and a failed write leaves what was there. */
function write_file(string $folder, string $path, string $content, ?int $mode = null): void
{
	$temporary = $folder . '/.gewrit-' . bin2hex(random_bytes(8));
	$written = @file_put_contents($temporary, $content) === strlen($content);
	if ($written && $mode !== null) @chmod($temporary, $mode);
	if (!$written || !@rename($temporary, $path)) {
		@unlink($temporary);
		fail(500, 'failed', 'The document could not be written.');
	}
}

/** Make a new file. It never replaces one: the caller holds the lock of the folder. */
function create_file(string $folder, string $path, string $content): void
{
	if (file_exists($path)) fail(409, 'exists', 'Document already exists');
	write_file($folder, $path, $content);
}

/** Replace the content of a file. A symbolic link stays one: the file that it names is replaced. */
function replace_file(string $path, string $content): void
{
	$target = realpath($path);
	if ($target === false) fail(500, 'failed', 'The document could not be written.');
	write_file(dirname($target), $target, $content, fileperms($target) & 0777);
}

if (!allowed()) fail(403, 'failed', 'The server answers only after a login.');

if (!is_file(__DIR__ . '/config.php')) fail(500, 'failed', 'The server has no config.php.');
$collections = (require __DIR__ . '/config.php')['collections'];

$method = $_SERVER['REQUEST_METHOD'];
$name = parameter('collection');
$id = parameter('id');

if ($name === null) {
	if ($method !== 'GET') fail(405, 'invalid', 'Method not allowed');
	$list = [];
	foreach (array_keys($collections) as $key) $list[] = ['id' => (string) $key, 'label' => (string) $key];
	respond(200, $list);
}

[$folder, $extension] = collection($collections, $name);

if ($id === null) {
	if ($method !== 'GET') fail(405, 'invalid', 'Method not allowed');
	$ids = [];
	foreach (scandir($folder) as $file) {
		if (!str_ends_with($file, $extension) || !is_file("$folder/$file")) continue;
		$found = substr($file, 0, -strlen($extension));
		if (is_document_id($found)) $ids[] = $found;
	}
	rsort($ids, SORT_STRING);
	respond(200, array_map(fn (string $found): array => ['id' => $found], $ids));
}

if (!is_document_id($id)) fail(400, 'invalid', 'The id may use letters, digits, dot, underscore and hyphen.');
$path = "$folder/$id$extension";

// Every write is a PUT or a DELETE. A page of another origin cannot send those without a permission that no answer gives.
switch ($method) {
	case 'GET':
		$bytes = bytes($path);
		if (preg_match('//u', $bytes) !== 1) fail(500, 'failed', 'The document is not UTF-8 text.');
		respond(200, ['id' => $id, 'text' => str_replace("\r\n", "\n", $bytes), 'version' => version_of($bytes)]);

	case 'PUT':
		$body = json_decode((string) file_get_contents('php://input'), true);
		$text = is_array($body) ? ($body['text'] ?? null) : null;
		$version = is_array($body) ? ($body['version'] ?? null) : null;
		if (!is_string($text) || ($version !== null && !is_string($version))) {
			fail(400, 'invalid', 'The request needs a text.');
		}
		$content = str_replace("\r\n", "\n", $text);
		lock($folder);
		if ($version === null) {
			create_file($folder, $path, $content);
		} else {
			$current = bytes($path);
			require_version($current, $version);
			// A file keeps its line ends.
			if (str_contains($current, "\r\n")) $content = str_replace("\n", "\r\n", $content);
			replace_file($path, $content);
		}
		respond(200, ['version' => version_of($content)]);

	case 'DELETE':
		lock($folder);
		require_version(bytes($path), parameter('version'));
		if (!@unlink($path)) fail(500, 'failed', 'The document could not be deleted.');
		respond(204);

	default:
		fail(405, 'invalid', 'Method not allowed');
}
