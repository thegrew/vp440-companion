import type { CompanionFeedbackDefinitions } from '@companion-module/base'
import type ModuleInstance from './main.js'
import { INPUTS } from './protocol.js'

export type FeedbacksSchema = {
	input_selected: { type: 'boolean'; options: { input: number } }
	frozen: { type: 'boolean'; options: Record<string, never> }
}

export function getFeedbacks(self: ModuleInstance): CompanionFeedbackDefinitions<FeedbacksSchema> {
	return {
		input_selected: {
			type: 'boolean',
			name: 'Input is selected',
			defaultStyle: { bgcolor: 0x00aa00, color: 0xffffff },
			options: [
				{
					type: 'dropdown',
					id: 'input',
					label: 'Input',
					default: INPUTS[0].id,
					choices: INPUTS.map((input) => ({ id: input.id, label: input.name })),
				},
			],
			callback: ({ options }) => self.device?.state.input === Number(options.input),
		},
		frozen: {
			type: 'boolean',
			name: 'Output is frozen',
			defaultStyle: { bgcolor: 0x0066ff, color: 0xffffff },
			options: [],
			callback: () => self.device?.state.frozen === true,
		},
	}
}
