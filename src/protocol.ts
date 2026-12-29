// Kramer Protocol 3000, limited to what this module needs.
// Source: VP-440 user manual P/N 2900-300476 Rev 9, "Protocol 3000".

/** Video inputs, indexed by the ID that ROUTE expects. */
export const INPUTS = [
	{ id: 0, name: 'HDMI 1' },
	{ id: 1, name: 'HDMI 2' },
	{ id: 2, name: 'HDMI 3' },
	{ id: 3, name: 'HDMI 4' },
	{ id: 4, name: 'PC 1' },
	{ id: 5, name: 'PC 2' },
] as const

export const DEFAULT_PORT = 50000

const LAYER_VIDEO_AUDIO = 12
const SCALER = 1

export function isInputId(value: unknown): value is number {
	return typeof value === 'number' && INPUTS.some((input) => input.id === value)
}

export function inputName(id: number): string {
	return INPUTS.find((input) => input.id === id)?.name ?? `Input ${id}`
}

export const commands = {
	handshake: (): string => '#\r',
	setInput(id: number): string {
		if (!isInputId(id)) throw new RangeError(`Invalid VP-440 input ID: ${id}`)
		return `#ROUTE ${LAYER_VIDEO_AUDIO},${SCALER},${id}\r`
	},
	getInput: (): string => `#ROUTE? ${LAYER_VIDEO_AUDIO},${SCALER}\r`,
	setFreeze: (on: boolean): string => `#VFRZ ${SCALER},${on ? 1 : 0}\r`,
	getFreeze: (): string => `#VFRZ? ${SCALER}\r`,
}

export type Reply =
	| { type: 'input'; input: number }
	| { type: 'freeze'; frozen: boolean }
	| { type: 'error'; command: string; code: number }
	/** A well formed device message that carries no state we track, e.g. the handshake OK */
	| { type: 'other'; body: string }

/** Parses one device line (without CR LF). Returns null if it is not a device message. */
export function parseReply(line: string): Reply | null {
	// The manual prints replies both as "~01@..." and "~ nn@..."
	const match = /^~\s*(?:\d+\s*@)?\s*(.*)$/.exec(line.trim())
	if (!match) return null
	const body = match[1].trim()

	const error = /^(?:(\S+)\s+)?ERR\s*(\d+)/i.exec(body)
	if (error) return { type: 'error', command: error[1] ?? '', code: Number(error[2]) }

	const route = /^ROUTE\s+(\d+)\s*,\s*(\d+)\s*,\s*(\d+)(?:\s+OK)?$/i.exec(body)
	if (route) {
		const [layer, scaler, input] = route.slice(1).map(Number)
		if (layer === LAYER_VIDEO_AUDIO && scaler === SCALER && isInputId(input)) return { type: 'input', input }
		return { type: 'other', body }
	}

	const freeze = /^VFRZ\s+(\d+)\s*,\s*([01])(?:\s+OK)?$/i.exec(body)
	if (freeze && Number(freeze[1]) === SCALER) return { type: 'freeze', frozen: freeze[2] === '1' }

	return { type: 'other', body }
}
