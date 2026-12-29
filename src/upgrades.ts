import type { CompanionStaticUpgradeScript } from '@companion-module/base'
import type { ModuleConfig } from './config.js'

// Add a script here whenever a release changes saved config, action or feedback options
export const UpgradeScripts: CompanionStaticUpgradeScript<ModuleConfig>[] = []
