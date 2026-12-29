// A stand-in for a VP-440, built from the Protocol 3000 section of the manual.
// It listens on real UDP and TCP sockets, so the module is exercised end to end.
import dgram from 'node:dgram'
import net from 'node:net'

export class FakeVp440 {
	input = 0
	frozen = false
	/** When true the device receives commands but never answers */
	silent = false
	/** Every command line received, without the CR */
	received: string[] = []
	/** Split TCP replies into single bytes, to prove they are reassembled */
	fragment = false

	readonly protocol: 'udp' | 'tcp'
	port = 0
	#udp: dgram.Socket | null = null
	#tcp: net.Server | null = null
	#clients = new Set<net.Socket>()

	constructor(protocol: 'udp' | 'tcp') {
		this.protocol = protocol
	}

	async start(port = 0, host = '127.0.0.1'): Promise<void> {
		if (this.protocol === 'udp') {
			const udp = dgram.createSocket('udp4')
			this.#udp = udp
			udp.on('message', (data, from) => {
				this.#receive(data.toString('ascii'), (reply) => udp.send(reply, from.port, from.address))
			})
			await new Promise<void>((resolve) => udp.bind(port, host, resolve))
			this.port = udp.address().port
		} else {
			const tcp = net.createServer((client) => {
				this.#clients.add(client)
				client.on('close', () => this.#clients.delete(client))
				client.on('error', () => client.destroy())
				let buffer = ''
				client.on('data', (data) => {
					const lines = (buffer + data.toString('ascii')).split('\r')
					buffer = lines.pop() ?? ''
					for (const line of lines) this.#receive(`${line}\r`, (reply) => this.#write(client, reply))
				})
			})
			this.#tcp = tcp
			await new Promise<void>((resolve) => tcp.listen(port, host, resolve))
			this.port = (tcp.address() as net.AddressInfo).port
		}
	}

	async stop(): Promise<void> {
		for (const client of this.#clients) client.destroy()
		const udp = this.#udp
		const tcp = this.#tcp
		this.#udp = null
		this.#tcp = null
		if (udp) await new Promise<void>((resolve) => udp.close(() => resolve()))
		if (tcp) await new Promise<void>((resolve) => tcp.close(() => resolve()))
	}

	#write(client: net.Socket, reply: string): void {
		if (!this.fragment) {
			client.write(reply)
			return
		}
		client.setNoDelay(true)
		for (const char of reply) client.write(char)
	}

	#receive(data: string, reply: (text: string) => void): void {
		for (const line of data.split('\r')) {
			if (!line) continue
			this.received.push(line)
			const answer = this.#handle(line)
			if (!this.silent) reply(`~01@${answer}\r\n`)
		}
	}

	#handle(line: string): string {
		if (line === '#') return ' OK'

		const [command, params = ''] = line.slice(1).split(' ')
		const values = params.split(',').map(Number)

		switch (command) {
			case 'ROUTE':
				if (values[0] !== 12 || values[1] !== 1 || !(values[2] >= 0 && values[2] <= 5)) return 'ROUTE ERR 003'
				this.input = values[2]
				return `ROUTE 12,1,${this.input}`
			case 'ROUTE?':
				return `ROUTE 12,1,${this.input}`
			case 'VFRZ':
				if (values[0] !== 1 || (values[1] !== 0 && values[1] !== 1)) return 'VFRZ ERR 003'
				this.frozen = values[1] === 1
				return `VFRZ 1,${values[1]}`
			case 'VFRZ?':
				return `VFRZ 1,${this.frozen ? 1 : 0}`
			default:
				return 'ERR 002'
		}
	}
}
