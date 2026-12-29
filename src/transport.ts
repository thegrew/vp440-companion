import { TCPHelper, UDPHelper } from '@companion-module/base'

export type Protocol = 'udp' | 'tcp'

export interface TransportEvents {
	/** One complete line from the device, without line endings */
	line: (line: string) => void
	/** The link is ready for sending */
	open: () => void
	/** The link was lost. TCP reconnects by itself */
	close: (reason: string) => void
}

export interface Transport {
	/** Returns false if the command could not be sent */
	send(command: string): boolean
	destroy(): void
}

const MAX_BUFFER = 4096

export function createTransport(protocol: Protocol, host: string, port: number, events: TransportEvents): Transport {
	return protocol === 'tcp' ? tcpTransport(host, port, events) : udpTransport(host, port, events)
}

function udpTransport(host: string, port: number, events: TransportEvents): Transport {
	const socket = new UDPHelper(host, port)

	socket.on('listening', () => events.open())
	socket.on('error', (err) => events.close(err.message))
	socket.on('data', (data) => {
		// A datagram is self contained, and may hold several replies
		for (const line of data.toString('ascii').split(/[\r\n]+/)) {
			if (line) events.line(line)
		}
	})

	return {
		send(command) {
			if (socket.isDestroyed) return false
			socket.send(command)
			return true
		},
		destroy: () => socket.destroy(),
	}
}

function tcpTransport(host: string, port: number, events: TransportEvents): Transport {
	const socket = new TCPHelper(host, port)
	let buffer = ''

	socket.on('connect', () => {
		buffer = ''
		events.open()
	})
	socket.on('end', () => events.close('Connection closed by device'))
	socket.on('error', (err) => events.close(err.message))
	socket.on('data', (data) => {
		// TCP is a stream, so a reply can be split over several packets
		const lines = (buffer + data.toString('ascii')).split(/[\r\n]+/)
		buffer = lines.pop() ?? ''
		if (buffer.length > MAX_BUFFER) buffer = ''
		for (const line of lines) {
			if (line) events.line(line)
		}
	})

	return {
		// TCPHelper throws, rather than returning false, once the peer has closed the socket
		send: (command) => !socket.isDestroyed && socket.isConnected && socket.send(command),
		destroy: () => socket.destroy(),
	}
}
