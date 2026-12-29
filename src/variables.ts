import type { CompanionVariableDefinitions } from '@companion-module/base'
import type { DeviceState } from './device.js'
import { inputName } from './protocol.js'

export type VariablesSchema = {
	input_name: string
	freeze: string
}

export const variableDefinitions: CompanionVariableDefinitions<VariablesSchema> = {
	input_name: { name: 'Selected input' },
	freeze: { name: 'Freeze state (On, Off or Unknown)' },
}

export function variableValues(state: DeviceState): VariablesSchema {
	return {
		input_name: state.input === null ? 'Unknown' : inputName(state.input),
		freeze: state.frozen === null ? 'Unknown' : state.frozen ? 'On' : 'Off',
	}
}
