/**
 * A random whole number from 0 up to, but not including, `max` (1 to 2^32). It reads `crypto.getRandomValues()`, and
 * throws away values that would make some numbers more likely than others, so every number has the same odds.
 */
export function randomInt(max: number): number {
	const limit = Math.floor(0x100000000 / max) * max;
	const buffer = new Uint32Array(1);
	do crypto.getRandomValues(buffer);
	while (buffer[0]! >= limit);
	return buffer[0]! % max;
}
