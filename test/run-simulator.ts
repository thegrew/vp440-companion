// Runs the fake VP-440 so the module can be tried in Companion without hardware.
// Usage: yarn simulator [udp|tcp] [port] [bind address]
import { FakeVp440 } from './fake-vp440.ts'

const [protocol = 'udp', port = '50000', host = '127.0.0.1'] = process.argv.slice(2)
const device = new FakeVp440(protocol === 'tcp' ? 'tcp' : 'udp')
await device.start(Number(port), host)
console.log(`Fake VP-440 listening on ${device.protocol} ${host}:${device.port}. Ctrl+C to stop.`)

let last = ''
setInterval(() => {
	const now = `input=${device.input} frozen=${device.frozen}`
	if (now !== last) console.log(now)
	last = now
	device.received.length = 0
}, 200)
