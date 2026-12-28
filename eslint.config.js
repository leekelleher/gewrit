import js from '@eslint/js';
import lit from 'eslint-plugin-lit';
import globals from 'globals';
import tseslint from 'typescript-eslint';

export default tseslint.config(
	{ ignores: ['**/dist', 'tests/coverage', 'tests/results', 'playwright-report'] },
	js.configs.recommended,
	tseslint.configs.recommended,
	lit.configs['flat/recommended'],
	{
		languageOptions: { globals: { ...globals.browser } },
	},
	{
		files: ['*.ts', '*.js', 'tests/**/*.ts', 'apps/*/*.ts'],
		languageOptions: { globals: { ...globals.node, ...globals.browser } },
	},
	{
		// The core is the shell: it knows nothing of its packages.
		files: ['packages/core/src/**/*.ts'],
		rules: {
			'no-restricted-imports': [
				'error',
				{
					patterns: [
						{
							regex: '^@gewrit/|^(\\.{1,2}/)+(.*/)?src/',
							message: 'The core does not import from packages.',
						},
					],
				},
			],
		},
	},
	{
		// Built-in packages are extensions like any other: they may only use the public core API.
		files: ['src/packages/**/*.ts'],
		rules: {
			'no-restricted-imports': [
				'error',
				{
					patterns: [
						{
							regex: '^\\.{1,2}/(.*/)?(core|src)(/|$)',
							message: "Import from '@gewrit/core' instead of reaching into packages/core.",
						},
					],
				},
			],
		},
	},
);
