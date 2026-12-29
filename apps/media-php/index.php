<?php
// The Gewrit media server: the images of the folder that config.php names. See README.md.
// The API is the one of packages/media/README.md.
// The headers and the first functions are the same as in apps/storage-php/index.php: change the two together.
declare(strict_types=1);

// Errors go to the log. They are never part of an answer.
ini_set('display_errors', '0');
header('Cache-Control: no-store');
header('X-Content-Type-Options: nosniff');

/** The largest image, in bytes. */
const LIMIT = 10 * 1024 * 1024;

/** The largest request: the image as base64, which is a third longer, and the JSON around it. */
const BODY_LIMIT = (LIMIT + 2) / 3 * 4 + 1024;

/** The types that can be uploaded, each with the extension of its files. */
const TYPES = [
	IMAGETYPE_JPEG => 'jpg',
	IMAGETYPE_PNG => 'png',
	IMAGETYPE_GIF => 'gif',
	IMAGETYPE_WEBP => 'webp',
	IMAGETYPE_AVIF => 'avif',
];

/** A plain name of an image: no folder, no leading dot, and UTF-8, which the list needs. */
const IMAGE_NAME = '/^[^.\/\\\\\x00-\x1f][^\/\\\\\x00-\x1f]*\.(jpe?g|png|gif|webp|avif)\z/iu';

function respond(int $status, mixed $data = null): never
{
	http_response_code($status);
	if ($data !== null) {
		header('Content-Type: application/json; charset=utf-8');
		echo json_encode($data, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES | JSON_THROW_ON_ERROR);
	}
	exit;
}

/** A message never names a path of the server. */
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

/** A parameter of the URL, or null when it is not there. */
function parameter(string $name): ?string
{
	$value = $_GET[$name] ?? null;
	if ($value !== null && !is_string($value)) fail(400, 'invalid', "The parameter \"$name\" is not a text.");
	return $value;
}

/** The name to store an upload as, without its extension: nothing that a URL or a web server reads as more. */
function safe_name(string $name): string
{
	$stem = preg_replace('/\.[^.]*\z/', '', $name);
	$stem = preg_replace('/[^a-z0-9_]+/', '-', strtolower($stem));
	$stem = trim(substr(trim($stem, '-'), 0, 100), '-');
	return $stem === '' ? 'image' : $stem;
}

/** Store the bytes as a new file, `name.ext` or else `name-2.ext` and so on, and give its name. */
function store(string $folder, string $stem, string $extension, string $bytes): string
{
	for ($number = 1; $number <= 1000; $number++) {
		$name = ($number === 1 ? $stem : "$stem-$number") . ".$extension";
		// `x` never replaces a file, also when two uploads pick one name at once.
		$handle = @fopen("$folder/$name", 'x');
		if ($handle === false) {
			if (file_exists("$folder/$name")) continue;
			break;
		}
		$written = fwrite($handle, $bytes) === strlen($bytes);
		fclose($handle);
		if ($written) return $name;
		unlink("$folder/$name");
		break;
	}
	fail(500, 'failed', 'The image could not be written.');
}

if (!allowed()) fail(403, 'failed', 'The server answers only after a login.');

if (!is_file(__DIR__ . '/config.php')) fail(500, 'failed', 'The server has no config.php.');
$config = require __DIR__ . '/config.php';
$folder = rtrim($config['folder'], '/\\');
if (!is_dir($folder)) fail(500, 'failed', 'The media folder is missing.');
$url = static fn (string $name): string => rtrim($config['url'], '/') . '/' . rawurlencode($name);

$method = $_SERVER['REQUEST_METHOD'];
$name = parameter('name');

// Every write is a PUT or a DELETE. A page of another origin cannot send those without a permission that no answer gives.
switch ($method) {
	case 'GET':
		$images = [];
		foreach (scandir($folder) as $file) {
			if (preg_match(IMAGE_NAME, $file) !== 1 || !is_file("$folder/$file")) continue;
			$images[] = ['name' => $file, 'time' => filemtime("$folder/$file"), 'size' => filesize("$folder/$file")];
		}
		usort($images, fn (array $a, array $b): int => [$b['time'], $b['name']] <=> [$a['time'], $a['name']]);
		respond(200, array_map(
			fn (array $image): array => ['name' => $image['name'], 'url' => $url($image['name']), 'size' => $image['size']],
			$images,
		));

	case 'PUT':
		if ($name === null) fail(400, 'invalid', 'The request needs a name.');
		// The image comes as base64 in JSON: the firewall of a web host can refuse a body of another type.
		// One byte more than the limit, to tell a request that is too large.
		$body = (string) file_get_contents('php://input', false, null, 0, (int) BODY_LIMIT + 1);
		if (strlen($body) > BODY_LIMIT) fail(413, 'failed', 'The image is larger than 10 MB.');
		$json = json_decode($body, true);
		$data = is_array($json) ? ($json['data'] ?? null) : null;
		$bytes = is_string($data) ? base64_decode($data, true) : false;
		if ($bytes === false) fail(400, 'invalid', 'The request needs the image as base64 data.');
		if (strlen($bytes) > LIMIT) fail(413, 'failed', 'The image is larger than 10 MB.');
		// The content says what the file is. Its name does not.
		$info = $bytes === '' ? false : @getimagesizefromstring($bytes);
		$extension = $info === false ? null : (TYPES[$info[2]] ?? null);
		if ($extension === null) fail(415, 'failed', 'The file is not a JPG, PNG, GIF, WebP or AVIF image.');
		$stored = store($folder, safe_name($name), $extension, $bytes);
		respond(200, ['name' => $stored, 'url' => $url($stored)]);

	case 'DELETE':
		if ($name === null || preg_match(IMAGE_NAME, $name) !== 1) fail(400, 'invalid', 'The name is not the name of an image.');
		if (!is_file("$folder/$name")) fail(404, 'not-found', 'Image not found');
		if (!@unlink("$folder/$name")) fail(500, 'failed', 'The image could not be deleted.');
		respond(204);

	default:
		fail(405, 'invalid', 'Method not allowed');
}
