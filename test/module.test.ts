import { InstanceStatus } from '@companion-module/base'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { INPUTS } from '../src/protocol.js'
import { FakeVp440 } from './fake-vp440.ts'
import { Harness } from './harness.js'

const eventually = async (assertion: () => void) => vi.waitFor(assertion, { timeout: 5000, interval: 10 })
const sleep = async (ms: number) => new Promise((resolve) => setTimeout(resolve, ms))
const setCommands = (device: FakeVp440) => device.received.filter((line) => /^#(ROUTE|VFRZ) /.test(line))

describe.each(['udp', 'tcp'] as const)('module over %s', (protocol) => {
	let device: FakeVp440
	let host: Harness

	beforeEach(async () => {
		device = new FakeVp440(protocol)
		await device.start()
		host = new Harness()
		await host.module.init(host.config(device.port, protocol))
		await eventually(() => expect(host.variables).toEqual({ input_name: 'HDMI 1', freeze: 'Off' }))
	})

	afterEach(async () => {
		await host.module.destroy()
		await device.stop()
	})

	it('reports OK and reads the device state on connect', () => {
		expect(host.status).toBe(InstanceStatus.Ok)
		expect(host.feedback('input_selected', { input: 0 })).toBe(true)
		expect(host.feedback('frozen')).toBe(false)
	})

	it.each(INPUTS)('switches to $name', async ({ id, name }) => {
		await host.press('select_input', { input: id })

		await eventually(() => expect(setCommands(device)).toEqual([`#ROUTE 12,1,${id}`]))
		expect(device.input).toBe(id)
		await eventually(() => expect(host.variables.input_name).toBe(name))
		for (const other of INPUTS) {
			expect(host.feedback('input_selected', { input: other.id })).toBe(other.id === id)
		}
	})

	it('freezes and unfreezes', async () => {
		await host.press('freeze', { mode: 'on' })
		await eventually(() => expect(host.feedback('frozen')).toBe(true))
		expect(device.frozen).toBe(true)
		expect(host.variables.freeze).toBe('On')

		await host.press('freeze', { mode: 'off' })
		await eventually(() => expect(host.feedback('frozen')).toBe(false))
		expect(device.frozen).toBe(false)
		expect(setCommands(device)).toEqual(['#VFRZ 1,1', '#VFRZ 1,0'])
	})

	it('toggles freeze', async () => {
		await host.press('freeze', { mode: 'toggle' })
		await eventually(() => expect(host.feedback('frozen')).toBe(true))
		await host.press('freeze', { mode: 'toggle' })
		await eventually(() => expect(host.feedback('frozen')).toBe(false))
		expect(device.frozen).toBe(false)
	})

	it('treats two quick toggle presses as freeze then unfreeze', async () => {
		await host.press('freeze', { mode: 'toggle' })
		await host.press('freeze', { mode: 'toggle' })

		await eventually(() => expect(setCommands(device)).toEqual(['#VFRZ 1,1', '#VFRZ 1,0']))
		await eventually(() => expect(host.variables.freeze).toBe('Off'))
		expect(device.frozen).toBe(false)
	})

	it('picks up changes made on the front panel', async () => {
		device.input = 4
		device.frozen = true

		await eventually(() => expect(host.variables).toEqual({ input_name: 'PC 1', freeze: 'On' }))
		expect(host.feedback('input_selected', { input: 4 })).toBe(true)
		expect(host.feedback('frozen')).toBe(true)
	})

	it('does not change feedback until the device confirms', async () => {
		device.silent = true
		await host.press('select_input', { input: 3 })
		await host.press('freeze', { mode: 'on' })
		await eventually(() => expect(device.frozen).toBe(true))

		expect(host.feedback('input_selected', { input: 3 })).toBe(false)
		expect(host.feedback('frozen')).toBe(false)
	})

	it('clears state when the device stops answering, then recovers', async () => {
		await host.press('freeze', { mode: 'on' })
		await eventually(() => expect(host.feedback('frozen')).toBe(true))

		device.silent = true
		await eventually(() => expect(host.status).toBe(InstanceStatus.ConnectionFailure))
		expect(host.variables).toEqual({ input_name: 'Unknown', freeze: 'Unknown' })
		expect(host.feedback('frozen')).toBe(false)
		expect(host.feedback('input_selected', { input: 0 })).toBe(false)

		// Several polls later the warning has still only been logged once
		await sleep(1200)
		expect(host.logs.filter((log) => log.startsWith('warn'))).toHaveLength(1)

		device.silent = false
		await eventually(() => expect(host.status).toBe(InstanceStatus.Ok))
		await eventually(() => expect(host.variables.freeze).toBe('On'))
	})

	it.each([9, -1, 'abc'])('does not send an invalid input (%s)', async (input) => {
		await host.press('select_input', { input })

		await sleep(50)
		expect(setCommands(device)).toEqual([])
		expect(host.logs).toContain(`error: Unknown input: ${input}`)
	})

	it('does not send an invalid freeze mode', async () => {
		await host.press('freeze', { mode: 'sideways' })

		await sleep(50)
		expect(setCommands(device)).toEqual([])
		expect(host.logs).toContain('error: Unknown freeze mode: sideways')
	})

	it('stops talking to the device once destroyed', async () => {
		await host.module.destroy()
		await sleep(50)
		device.received.length = 0

		await sleep(700)
		expect(device.received).toEqual([])
	})

	it('moves to a new device when the config changes', async () => {
		const second = new FakeVp440(protocol)
		second.input = 5
		await second.start()

		await host.module.configUpdated(host.config(second.port, protocol))
		await eventually(() => expect(host.variables.input_name).toBe('PC 2'))
		await host.press('select_input', { input: 1 })
		await eventually(() => expect(second.input).toBe(1))
		expect(device.input).toBe(0)

		await host.module.destroy()
		await second.stop()
	})
})

describe('TCP specifics', () => {
	it('reassembles replies split across packets', async () => {
		const device = new FakeVp440('tcp')
		device.fragment = true
		device.input = 2
		await device.start()
		const host = new Harness()
		await host.module.init(host.config(device.port, 'tcp'))

		await eventually(() => expect(host.variables).toEqual({ input_name: 'HDMI 3', freeze: 'Off' }))

		await host.module.destroy()
		await device.stop()
	})

	it('reconnects after the device restarts', async () => {
		const device = new FakeVp440('tcp')
		await device.start()
		const port = device.port
		const host = new Harness()
		await host.module.init(host.config(port, 'tcp'))
		await eventually(() => expect(host.status).toBe(InstanceStatus.Ok))

		await device.stop()
		await eventually(() => expect(host.status).toBe(InstanceStatus.ConnectionFailure))
		expect(host.variables.freeze).toBe('Unknown')
		await host.press('freeze', { mode: 'on' })
		expect(host.logs).toContain('warn: Command not sent: not connected to the VP-440')

		await device.start(port)
		await eventually(() => expect(host.status).toBe(InstanceStatus.Ok))

		await host.module.destroy()
		await device.stop()
	}, 15000)
})

describe('configuration and definitions', () => {
	it('reports a missing IP address instead of connecting', async () => {
		const host = new Harness()
		await host.module.init(host.config(50000, 'udp', { host: '  ' }))

		expect(host.status).toBe(InstanceStatus.BadConfig)
		expect(host.module.device).toBeNull()
		await host.press('freeze', { mode: 'toggle' })
		expect(host.logs).toContain('warn: Command not sent: not connected to the VP-440')
		await host.module.destroy()
	})

	it('lets the user set the IP address of the switcher', async () => {
		const device = new FakeVp440('udp')
		await device.start()
		const host = new Harness()
		// Start pointed at an address reserved for documentation, where nothing answers
		await host.module.init(host.config(device.port, 'udp', { host: '192.0.2.1' }))

		expect(host.module.getConfigFields()).toContainEqual(expect.objectContaining({ id: 'host', type: 'textinput' }))
		await sleep(700)
		expect(device.received).toEqual([])
		expect(host.status).not.toBe(InstanceStatus.Ok)

		await host.module.configUpdated(host.config(device.port, 'udp', { host: '127.0.0.1' }))
		await eventually(() => expect(host.status).toBe(InstanceStatus.Ok))
		await host.press('select_input', { input: 3 })
		await eventually(() => expect(device.input).toBe(3))

		await host.module.destroy()
		await device.stop()
	})

	it('offers presets that only refer to real actions and feedbacks', async () => {
		const host = new Harness()
		await host.module.init(host.config(50000, 'udp', { host: '' }))

		const listed = host.sections.flatMap((section) => section.definitions as string[])
		expect(listed.sort()).toEqual(Object.keys(host.presets).sort())
		expect(listed).toHaveLength(INPUTS.length + 1)
		for (const preset of Object.values(host.presets)) {
			for (const action of preset!.steps.flatMap((step) => step.down)) {
				expect(host.actions).toHaveProperty(String(action.actionId))
			}
			for (const feedback of preset!.feedbacks) {
				expect(host.feedbacks).toHaveProperty(String(feedback.feedbackId))
			}
		}
		await host.module.destroy()
	})
})
