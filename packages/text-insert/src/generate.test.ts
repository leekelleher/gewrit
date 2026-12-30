import { describe, expect, it } from 'vitest';
import { generatePassphrase, generatePassword } from './generate.ts';
import words from './wordlist.ts';

describe('generatePassword', () => {
	it('has the length asked for, from the allowed characters', () => {
		const password = generatePassword(40);
		expect(password).toHaveLength(40);
		expect(password).toMatch(/^[a-zA-Z0-9%+\-./:=@_]+$/);
	});

	it('is a new one each time', () => {
		expect(generatePassword(24)).not.toBe(generatePassword(24));
	});

	it('keeps the length to a size that makes sense', () => {
		expect(generatePassword(0)).toHaveLength(1);
		expect(generatePassword(-5)).toHaveLength(1);
		expect(generatePassword(Number.NaN)).toHaveLength(1);
		expect(generatePassword(3.9)).toHaveLength(3);
		expect(generatePassword(5000)).toHaveLength(1024);
	});
});

describe('generatePassphrase', () => {
	it('has the number of words asked for, from the list', () => {
		const phrase = generatePassphrase(['a', 'b', 'c'], 8).split(' ');
		expect(phrase).toHaveLength(8);
		expect(phrase.every((word) => ['a', 'b', 'c'].includes(word))).toBe(true);
	});

	it('keeps the number of words to a size that makes sense', () => {
		expect(generatePassphrase(['a'], 0)).toBe('a');
		expect(generatePassphrase(['a'], 5000).split(' ')).toHaveLength(1024);
	});
});

describe('the word list', () => {
	it('is the 1296 words of the EFF short list, each once', () => {
		expect(words).toHaveLength(1296);
		expect(new Set(words).size).toBe(1296);
	});
});
