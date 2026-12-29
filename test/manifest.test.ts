import { validateManifest } from '@companion-module/base/manifest'
import { readFileSync } from 'node:fs'
import { expect, it } from 'vitest'

it('has a valid Companion manifest', () => {
	const manifest = JSON.parse(readFileSync(new URL('../companion/manifest.json', import.meta.url), 'utf8'))
	expect(() => validateManifest(manifest, true)).not.toThrow()
})
