import type { CompanionPresetDefinitions, CompanionPresetSection } from '@companion-module/base'
import type { ModuleSchema } from './main.js'
import { INPUTS } from './protocol.js'

const WHITE = 0xffffff
const BLACK = 0x000000

export function getPresets(): {
	structure: CompanionPresetSection<ModuleSchema>[]
	presets: CompanionPresetDefinitions<ModuleSchema>
} {
	const presets: CompanionPresetDefinitions<ModuleSchema> = {}

	for (const input of INPUTS) {
		presets[`input_${input.id}`] = {
			type: 'simple',
			name: `Select ${input.name}`,
			style: { text: input.name, size: '18', color: WHITE, bgcolor: BLACK },
			steps: [{ down: [{ actionId: 'select_input', options: { input: input.id } }], up: [] }],
			feedbacks: [{ feedbackId: 'input_selected', options: { input: input.id }, style: { bgcolor: 0x00aa00 } }],
		}
	}

	presets.freeze_toggle = {
		type: 'simple',
		name: 'Freeze toggle',
		style: { text: 'FREEZE', size: '18', color: WHITE, bgcolor: BLACK },
		steps: [{ down: [{ actionId: 'freeze', options: { mode: 'toggle' } }], up: [] }],
		feedbacks: [{ feedbackId: 'frozen', options: {}, style: { bgcolor: 0x0066ff } }],
	}

	return {
		structure: [
			{ id: 'inputs', name: 'Inputs', definitions: INPUTS.map((input) => `input_${input.id}`) },
			{ id: 'freeze', name: 'Freeze', definitions: ['freeze_toggle'] },
		],
		presets,
	}
}
