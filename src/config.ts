import { Regex, type SomeCompanionConfigField } from '@companion-module/base'
import { DEFAULT_PORT } from './protocol.js'
import type { Protocol } from './transport.js'

export type ModuleConfig = {
	host: string
	port: number
	protocol: Protocol
	pollInterval: number
}

export function getConfigFields(): SomeCompanionConfigField[] {
	return [
		{
			type: 'textinput',
			id: 'host',
			label: 'VP-440 IP address',
			tooltip: 'Factory default is 192.168.1.39',
			width: 8,
			regex: Regex.IP,
		},
		{ type: 'number', id: 'port', label: 'Port', width: 4, default: DEFAULT_PORT, min: 1, max: 65535 },
		{
			type: 'dropdown',
			id: 'protocol',
			label: 'Network protocol',
			width: 6,
			default: 'udp',
			choices: [
				{ id: 'udp', label: 'UDP (device default)' },
				{ id: 'tcp', label: 'TCP' },
			],
		},
		{
			type: 'number',
			id: 'pollInterval',
			label: 'Status poll interval (ms)',
			width: 6,
			default: 2000,
			min: 500,
			max: 10000,
		},
	]
}
