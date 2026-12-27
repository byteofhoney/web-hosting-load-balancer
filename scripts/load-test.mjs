// Acts like many people using the website at the same time.
//
//   node scripts/load-test.mjs --url http://192.168.43.10:8080 --users 25 --seconds 30
//
// Every user has their own connections (6, like a real browser) and repeats:
// open the page, download its scripts, styles and all gallery images, call the
// API, then pause. Nothing is cached on the user side, which is harder on the
// system than real browsers are.
import http from 'node:http'
import { parseArgs } from 'node:util'

const { values } = parseArgs({
  options: {
    url: { type: 'string', default: 'http://localhost:8080' },
    users: { type: 'string', default: '25' },
    seconds: { type: 'string', default: '30' },
    pause: { type: 'string', default: '1000' }, // milliseconds between visits
  },
})
const base = values.url.replace(/\/$/, '')
const users = Number(values.users)
const seconds = Number(values.seconds)
const pause = Number(values.pause)
if (![users, seconds].every((n) => n > 0) || !(pause >= 0)) {
  console.error('--users and --seconds must be numbers above 0, --pause 0 or more')
  process.exit(1)
}

const IMAGES = [
  'server-rack', 'network-cables', 'network-switch', 'data-center',
  'fiber-optic', 'global-network', 'wifi-router', 'coding-laptop',
].map((name) => `/images/${name}.jpg`)

const times = []
const answeredBy = {}
const failures = {}
let visits = 0
let bytes = 0

function get(agent, path) {
  const started = performance.now()
  return new Promise((resolve) => {
    const failed = (reason) => {
      failures[reason] = (failures[reason] || 0) + 1
      resolve('')
    }
    const req = http.get(base + path, { agent, timeout: 15_000 }, (res) => {
      const chunks = []
      res.on('data', (chunk) => chunks.push(chunk))
      res.on('error', () => failed(`${path}: connection lost`))
      res.on('end', () => {
        const body = Buffer.concat(chunks)
        const expected = Number(res.headers['content-length'] ?? body.length)
        if (res.statusCode !== 200) return failed(`${path}: status ${res.statusCode}`)
        if (body.length !== expected) return failed(`${path}: incomplete file`)
        times.push(performance.now() - started)
        bytes += body.length
        const who = res.headers['x-served-by'] || 'unknown'
        answeredBy[who] = (answeredBy[who] || 0) + 1
        resolve(body.toString('latin1'))
      })
    })
    req.on('timeout', () => req.destroy(new Error('timed out')))
    req.on('error', (err) => failed(`${path}: ${err.code || err.message}`))
  })
}

async function user(endAt) {
  const agent = new http.Agent({ keepAlive: true, maxSockets: 6 })
  while (Date.now() < endAt) {
    const html = await get(agent, '/')
    const assets = [...html.matchAll(/(?:src|href)="(\/assets\/[^"]+)"/g)].map((m) => m[1])
    await Promise.all([...assets, ...IMAGES, '/api/info'].map((path) => get(agent, path)))
    visits += 1
    await new Promise((resolve) => setTimeout(resolve, pause * (0.5 + Math.random())))
  }
  agent.destroy()
}

console.log(`${users} users on ${base} for ${seconds} seconds...`)
const started = performance.now()
await Promise.all(Array.from({ length: users }, () => user(Date.now() + seconds * 1000)))
const elapsed = (performance.now() - started) / 1000

times.sort((x, y) => x - y)
const percentile = (p) => (times[Math.min(times.length - 1, Math.floor(times.length * p))] ?? 0).toFixed(1)
const failed = Object.values(failures).reduce((sum, n) => sum + n, 0)

console.log(`Full page visits:  ${visits}`)
console.log(`Requests:          ${times.length + failed} (${Math.round(times.length / elapsed)} per second, ${(bytes / 1e6 / elapsed).toFixed(1)} MB per second)`)
console.log(`Failed:            ${failed}`)
console.log(`Response time:     half under ${percentile(0.5)} ms, 95% under ${percentile(0.95)} ms, slowest ${percentile(1)} ms`)
console.log('Answered by:      ', answeredBy)
if (failed) console.log('Failures:         ', failures)
process.exit(failed || !times.length ? 1 : 0)
