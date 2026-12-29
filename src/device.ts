import { commands, parseReply, type Reply } from './protocol.js'
import { createTransport, type Protocol, type Transport } from './transport.js'

export interface DeviceState {
	/** null means unknown: not yet reported, or contact was lost */
	input: number | null
	frozen: boolean | null
}

export interface DeviceOptions {
	protocol: Protocol
	host: string
	port: number
	pollInterval: number
}

export interface DeviceEvents {
	state: (state: DeviceState) => void
	online: () => void
	offline: (reason: string) => void
	error: (message: string) => void
}

/** Missed polls before the device is considered unreachable */
const MISSED_POLLS = 3
/** How long an unconfirmed freeze request is trusted by toggle */
const PENDING_FREEZE_MS = 1000

/**
 * Connection to one VP-440. State only ever reflects what the device has reported,
 * so button feedback never claims something that was not confirmed.
 */
export class Vp440Device {
	readonly #options: DeviceOptions
	readonly #events: DeviceEvents
	#transport: Transport | null = null
	#pollTimer: NodeJS.Timeout | null = null
	#lastReply = 0
	#online = false
	#state: DeviceState = { input: null, frozen: null }
	#pendingFreeze: { frozen: boolean; at: number } | null = null

	constructor(options: DeviceOptions, events: DeviceEvents) {
		this.#options = options
		this.#events = events
	}

	get state(): Readonly<DeviceState> {
		return this.#state
	}

	connect(): void {
		this.#lastReply = Date.now()
		this.#transport = createTransport(this.#options.protocol, this.#options.host, this.#options.port, {
			open: () => this.#poll(),
			close: (reason) => this.#setOffline(reason),
			line: (line) => this.#handleLine(line),
		})
		this.#pollTimer = setInterval(() => this.#tick(), this.#options.pollInterval)
	}

	destroy(): void {
		if (this.#pollTimer) clearInterval(this.#pollTimer)
		this.#pollTimer = null
		this.#transport?.destroy()
		this.#transport = null
	}

	selectInput(input: number): boolean {
		const sent = this.#send(commands.setInput(input))
		if (sent) this.#send(commands.getInput())
		return sent
	}

	setFreeze(frozen: boolean): boolean {
		const sent = this.#send(commands.setFreeze(frozen))
		if (sent) {
			this.#pendingFreeze = { frozen, at: Date.now() }
			this.#send(commands.getFreeze())
		}
		return sent
	}

	/** Freezes if the current state is unknown */
	toggleFreeze(): boolean {
		// Two presses in quick succession must not both act on the same old state
		const pending = this.#pendingFreeze
		const current = pending && Date.now() - pending.at < PENDING_FREEZE_MS ? pending.frozen : this.#state.frozen
		return this.setFreeze(!current)
	}

	refresh(): void {
		this.#poll()
	}

	#send(command: string): boolean {
		return this.#transport?.send(command) ?? false
	}

	#tick(): void {
		if (Date.now() - this.#lastReply > this.#options.pollInterval * MISSED_POLLS) {
			this.#setOffline('No response from device')
		}
		this.#poll()
	}

	#poll(): void {
		this.#send(commands.handshake())
		this.#send(commands.getInput())
		this.#send(commands.getFreeze())
	}

	#handleLine(line: string): void {
		const reply = parseReply(line)
		if (!reply) return

		this.#lastReply = Date.now()
		if (!this.#online) {
			this.#online = true
			this.#events.online()
		}
		this.#apply(reply)
	}

	#apply(reply: Reply): void {
		switch (reply.type) {
			case 'input':
				this.#update({ input: reply.input })
				break
			case 'freeze':
				if (this.#pendingFreeze?.frozen === reply.frozen) this.#pendingFreeze = null
				this.#update({ frozen: reply.frozen })
				break
			case 'error':
				this.#events.error(`Device returned error ${reply.code} ${reply.command}`.trim())
				break
		}
	}

	#update(change: Partial<DeviceState>): void {
		const next = { ...this.#state, ...change }
		if (next.input === this.#state.input && next.frozen === this.#state.frozen) return
		this.#state = next
		this.#events.state(next)
	}

	#setOffline(reason: string): void {
		this.#online = false
		this.#pendingFreeze = null
		this.#update({ input: null, frozen: null })
		this.#events.offline(reason)
	}
}
