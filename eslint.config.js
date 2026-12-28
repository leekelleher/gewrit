import js from '@eslint/js';
import lit from 'eslint-plugin-lit';
import globals from 'globals';
import tseslint from 'typescript-eslint';

/** No relative import into another package, and no import that matches one of `patterns`. */
function restrictImports(...patterns) {
	const relative = { regex: '^\\.{1,2}/(.*/)?src/', message: 'Import a package by its name.' };
	return { 'no-restricted-imports': ['error', { patterns: [relative, ...patterns] }] };
}

export default tseslint.config(
	{ ignores: ['**/dist', '**/coverage', '**/tests/results', 'playwright-report'] },
	js.configs.recommended,
	tseslint.configs.recommended,
	lit.configs['flat/recommended'],
	{
		languageOptions: { globals: { ...globals.browser } },
	},
	{
		files: ['*.ts', '*.js', 'apps/*/*.ts', 'apps/*/tests/**/*.ts'],
		languageOptions: { globals: { ...globals.node, ...globals.browser } },
	},
	{
		// A package is used by its name. A relative path with src/ in it goes into another package.
		files: ['apps/**/*.ts', 'packages/test-utils/**/*.ts'],
		rules: restrictImports(),
	},
	{
		// The core is the shell: it knows nothing of its packages.
		files: ['packages/core/src/**/*.ts'],
		rules: restrictImports({ regex: '^@gewrit/', message: 'The core does not import from packages.' }),
	},
	{
		// Built-in packages are extensions like any other: they may only use the two shared modules.
		files: ['packages/*/src/**/*.ts'],
		ignores: ['packages/core/**', 'packages/test-utils/**'],
		rules: restrictImports({
			regex: '^@gewrit/(?!(core|documents)$)',
			message: "An extension package imports from '@gewrit/core' and '@gewrit/documents' only.",
		}),
	},
	{
		// Their tests also use the test helpers, and an editor to work with.
		files: ['packages/*/src/**/*.test.ts'],
		ignores: ['packages/core/**', 'packages/test-utils/**'],
		rules: restrictImports({
			regex: '^@gewrit/(?!(core|documents|documents/extension|test-utils|textarea/extension)$)',
			message:
				'A test imports the shared modules, @gewrit/test-utils and the extensions of documents and textarea only.',
		}),
	},
);
