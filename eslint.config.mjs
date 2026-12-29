import { generateEslintConfig } from '@companion-module/tools/eslint/config.mjs'

const base = await generateEslintConfig({ enableTypescript: true })

export default [
	...base,
	{
		// Source imports use .js names that only exist after the build
		settings: {
			n: {
				typescriptExtensionMap: [
					['.ts', '.js'],
					['.js', '.js'],
				],
			},
		},
	},
	{
		files: ['test/**/*.ts'],
		rules: { 'n/no-unpublished-import': 'off' },
	},
]
