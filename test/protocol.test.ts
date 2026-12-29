import { describe, expect, it } from 'vitest'
import { commands, INPUTS, inputName, parseReply } from '../src/protocol.js'

describe('commands', () => {
	it('matches the syntax in the manual', () => {
		// The manual's own example: route HDMI 3 to the output
		expect(commands.setInput(2)).toBe('#ROUTE 12,1,2\r')
		expect(commands.getInput()).toBe('#ROUTE? 12,1\r')
		expect(commands.setFreeze(true)).toBe('#VFRZ 1,1\r')
		expect(commands.setFreeze(false)).toBe('#VFRZ 1,0\r')
		expect(commands.getFreeze()).toBe('#VFRZ? 1\r')
		expect(commands.handshake()).toBe('#\r')
	})

	it('numbers the inputs as the manual does', () => {
		expect(INPUTS.map((i) => `${i.id}=${i.name}`)).toEqual([
			'0=HDMI 1',
			'1=HDMI 2',
			'2=HDMI 3',
			'3=HDMI 4',
			'4=PC 1',
			'5=PC 2',
		])
		expect(inputName(4)).toBe('PC 1')
	})

	it.each([-1, 6, 1.5, Number.NaN])('refuses to build a command for input %s', (id) => {
		expect(() => commands.setInput(id)).toThrow(RangeError)
	})
})

describe('parseReply', () => {
	it.each(['~01@ROUTE 12,1,5', '~ 01@ROUTE 12,1,5', '~nn@ROUTE 12,1,5', '~01@ROUTE 12, 1, 5', '~01@ROUTE 12,1,5 OK'])(
		'reads the input from "%s"',
		(line) => {
			// "nn" is the manual's placeholder for a machine number, not something a device sends
			const expected = line.includes('nn@') ? { type: 'other' } : { type: 'input', input: 5 }
			expect(parseReply(line)).toMatchObject(expected)
		},
	)

	it('reads the freeze state', () => {
		expect(parseReply('~01@VFRZ 1,1')).toEqual({ type: 'freeze', frozen: true })
		expect(parseReply('~01@VFRZ 1,0')).toEqual({ type: 'freeze', frozen: false })
	})

	it('reads both forms of error', () => {
		expect(parseReply('~01@ERR 002')).toEqual({ type: 'error', command: '', code: 2 })
		expect(parseReply('~01@VFRZ ERR 003')).toEqual({ type: 'error', command: 'VFRZ', code: 3 })
	})

	it('ignores state for other layers, outputs and input numbers', () => {
		for (const line of ['~01@ROUTE 1,1,2', '~01@ROUTE 12,2,2', '~01@ROUTE 12,1,9', '~01@VFRZ 2,1', '~01@ OK']) {
			expect(parseReply(line)?.type).toBe('other')
		}
	})

	it.each(['', 'garbage', '#ROUTE 12,1,2', 'ROUTE 12,1,2'])('rejects "%s"', (line) => {
		expect(parseReply(line)).toBeNull()
	})
})
