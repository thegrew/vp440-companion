import { InstanceBase, InstanceStatus, type SomeCompanionConfigField } from '@companion-module/base'
import { getActions, type ActionsSchema } from './actions.js'
import { getConfigFields, type ModuleConfig } from './config.js'
import { Vp440Device } from './device.js'
import { getFeedbacks, type FeedbacksSchema } from './feedbacks.js'
import { getPresets } from './presets.js'
import { DEFAULT_PORT } from './protocol.js'
import { variableDefinitions, variableValues, type VariablesSchema } from './variables.js'

export type ModuleSchema = {
	config: ModuleConfig
	secrets: undefined
	actions: ActionsSchema
	feedbacks: FeedbacksSchema
	variables: VariablesSchema
}

export { UpgradeScripts } from './upgrades.js'

export default class ModuleInstance extends InstanceBase<ModuleSchema> {
	device: Vp440Device | null = null

	async init(config: ModuleConfig): Promise<void> {
		this.setActionDefinitions(getActions(this))
		this.setFeedbackDefinitions(getFeedbacks(this))
		this.setVariableDefinitions(variableDefinitions)
		const { structure, presets } = getPresets()
		this.setPresetDefinitions(structure, presets)

		this.#connect(config)
	}

	async configUpdated(config: ModuleConfig): Promise<void> {
		this.#connect(config)
	}

	async destroy(): Promise<void> {
		this.device?.destroy()
		this.device = null
	}

	getConfigFields(): SomeCompanionConfigField[] {
		return getConfigFields()
	}

	#connect(config: ModuleConfig): void {
		this.device?.destroy()
		this.device = null
		this.#publish()

		const host = config.host?.trim()
		if (!host) {
			this.updateStatus(InstanceStatus.BadConfig, 'Enter the IP address of the VP-440')
			return
		}

		// Log only changes, as an unreachable device is reported again on every poll
		let lastProblem = ''

		this.device = new Vp440Device(
			{
				host,
				port: config.port || DEFAULT_PORT,
				protocol: config.protocol === 'tcp' ? 'tcp' : 'udp',
				pollInterval: Math.max(config.pollInterval || 2000, 500),
			},
			{
				state: () => this.#publish(),
				online: () => {
					lastProblem = ''
					this.updateStatus(InstanceStatus.Ok)
				},
				offline: (reason) => {
					this.updateStatus(InstanceStatus.ConnectionFailure, reason)
					if (reason !== lastProblem) this.log('warn', reason)
					lastProblem = reason
				},
				error: (message) => this.log('error', message),
			},
		)

		this.updateStatus(InstanceStatus.Connecting)
		this.device.connect()
	}

	#publish(): void {
		this.setVariableValues(variableValues(this.device?.state ?? { input: null, frozen: null }))
		this.checkAllFeedbacks()
	}
}
