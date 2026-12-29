// Runs the real module class with a minimal stand-in for the Companion host.
import type {
	CompanionActionDefinition,
	CompanionBooleanFeedbackDefinition,
	CompanionOptionValues,
	CompanionPresetDefinitions,
	CompanionPresetSection,
} from '@companion-module/base'
import type { ModuleConfig } from '../src/config.js'
import ModuleInstance from '../src/main.js'

export class Harness {
	status = ''
	statusMessage: string | null = null
	logs: string[] = []
	variables: Record<string, unknown> = {}
	feedbackChecks = 0
	actions: Record<string, CompanionActionDefinition> = {}
	feedbacks: Record<string, CompanionBooleanFeedbackDefinition> = {}
	presets: CompanionPresetDefinitions = {}
	sections: CompanionPresetSection[] = []
	readonly module: ModuleInstance

	constructor() {
		const ignore = () => {}
		this.module = new ModuleInstance({
			_isInstanceContext: true,
			id: 'test',
			label: 'vp440',
			upgradeScripts: [],
			saveConfig: ignore,
			updateStatus: (status: string, message: string | null) => {
				this.status = status
				this.statusMessage = message
			},
			setActionDefinitions: (actions: Harness['actions']) => (this.actions = actions),
			setFeedbackDefinitions: (feedbacks: Harness['feedbacks']) => (this.feedbacks = feedbacks),
			setPresetDefinitions: (sections: CompanionPresetSection[], presets: CompanionPresetDefinitions) => {
				this.sections = sections
				this.presets = presets
			},
			setVariableDefinitions: ignore,
			setVariableValues: (values: Record<string, unknown>) => Object.assign(this.variables, values),
			getVariableValue: (id: string) => this.variables[id],
			checkAllFeedbacks: () => this.feedbackChecks++,
		})
		this.module.log = (level, message) => {
			this.logs.push(`${level}: ${message}`)
		}
	}

	async press(actionId: string, options: CompanionOptionValues = {}): Promise<void> {
		const event = { id: 'a', controlId: 'c', actionId, surfaceId: undefined, options }
		await this.actions[actionId].callback(event, undefined as never)
	}

	feedback(feedbackId: string, options: CompanionOptionValues = {}): boolean {
		const event = { type: 'boolean' as const, id: 'f', controlId: 'c', feedbackId, options, previousOptions: null }
		return this.feedbacks[feedbackId].callback(event, undefined as never) as boolean
	}

	config(port: number, protocol: ModuleConfig['protocol'], extra: Partial<ModuleConfig> = {}): ModuleConfig {
		return { host: '127.0.0.1', port, protocol, pollInterval: 500, ...extra }
	}
}
