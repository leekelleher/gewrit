import js from '@eslint/js';
import lit from 'eslint-plugin-lit';
import globals from 'globals';
import tseslint from 'typescript-eslint';

export default tseslint.config(
	{ ignores: ['dist', 'coverage', 'test-results', 'playwright-report', 'src/public/mockServiceWorker.js'] },
	js.configs.recommended,
	tseslint.configs.recommended,
	lit.configs['flat/recommended'],
	{
		languageOptions: { globals: { ...globals.browser } },
	},
	{
		files: ['*.ts', '*.js', 'src/e2e/**/*.ts', 'src/mocks/**/*.ts'],
		languageOptions: { globals: { ...globals.node, ...globals.browser } },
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
							regex: '^\\.{1,2}/(.*/)?core(/|$)',
							message: "Import from '@gewrit/core' instead of reaching into src/core.",
						},
					],
				},
			],
		},
	},
);
