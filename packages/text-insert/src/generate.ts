import { randomInt } from '@gewrit/core';

/** The characters of a password. It leaves out the ones that many sites and shells treat in a special way. */
const PASSWORD_CHARACTERS = 'abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ1234567890%+-./:=@_';

/** Settings are numbers of the user's choice. Keep them to a size that makes sense: 1 to 1024. */
const count = (value: number): number => Math.min(1024, Math.max(1, Math.trunc(value) || 1));

const pick = <T>(items: ArrayLike<T>): T => items[randomInt(items.length)]!;

/** A password of `length` random characters. */
export function generatePassword(length: number): string {
	return Array.from({ length: count(length) }, () => pick(PASSWORD_CHARACTERS)).join('');
}

/** A passphrase of `words` random words from the list, with a space between them. */
export function generatePassphrase(list: readonly string[], words: number): string {
	return Array.from({ length: count(words) }, () => pick(list)).join(' ');
}
