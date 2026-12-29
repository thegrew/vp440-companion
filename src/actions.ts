import type { CompanionActionDefinitions } from '@companion-module/base'
import type ModuleInstance from './main.js'
import { INPUTS, isInputId } from './protocol.js'

export type ActionsSchema = {
	select_input: { options: { input: number } }
	freeze: { options: { mode: 'on' | 'off' | 'toggle' } }
	refresh: { options: Record<string, never> }
}

export function getActions(self: ModuleInstance): CompanionActionDefinitions<ActionsSchema> {
	const notSent = (sent: boolean | undefined) => {
		if (!sent) self.log('warn', 'Command not sent: not connected to the VP-440')
	}

	return {
		select_input: {
			name: 'Select input',
			options: [
				{
					type: 'dropdown',
					id: 'input',
					label: 'Input',
					default: INPUTS[0].id,
					choices: INPUTS.map((input) => ({ id: input.id, label: input.name })),
				},
			],
			callback: ({ options }) => {
				// An expression can produce anything, so check before sending
				const input = Number(options.input)
				if (!isInputId(input)) {
					self.log('error', `Unknown input: ${String(options.input)}`)
					return
				}
				notSent(self.device?.selectInput(input))
			},
		},
		freeze: {
			name: 'Freeze output',
			options: [
				{
					type: 'dropdown',
					id: 'mode',
					label: 'Freeze',
					default: 'toggle',
					choices: [
						{ id: 'toggle', label: 'Toggle' },
						{ id: 'on', label: 'On (freeze)' },
						{ id: 'off', label: 'Off (live)' },
					],
				},
			],
			callback: ({ options }) => {
				switch (options.mode) {
					case 'on':
						notSent(self.device?.setFreeze(true))
						break
					case 'off':
						notSent(self.device?.setFreeze(false))
						break
					case 'toggle':
						notSent(self.device?.toggleFreeze())
						break
					default:
						self.log('error', `Unknown freeze mode: ${String(options.mode)}`)
				}
			},
		},
		refresh: {
			name: 'Refresh status',
			options: [],
			callback: () => self.device?.refresh(),
		},
	}
}
