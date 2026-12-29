// The site of the PHP tests. serve-php.ts builds it and runs it, and the specs read and write its files.
import { fileURLToPath } from 'node:url';
import { join } from 'node:path';
import type { TestInfo } from '@playwright/test';

export const phpPort = 4175;
export const phpUrl = `http://127.0.0.1:${phpPort}`;
/** The storage and media servers, with their documents and images. Playwright empties `tests/results` before it starts the servers. */
export const phpSite = fileURLToPath(new URL('../results/php-site/', import.meta.url));

/** The path of a document on disk. */
/** The folder of the media server, and the path of a file in it. */
export const mediaFile = (name: string, folder = 'media'): string => join(phpSite, folder, name);

export const documentFile = (collection: string, name: string): string => join(phpSite, 'data', collection, name);

/** An id that no other test, retry or repeat uses, so that the tests can share the folders. */
export const uniqueId = (info: TestInfo): string => `t-${info.testId}-${info.repeatEachIndex}-${info.retry}`;
