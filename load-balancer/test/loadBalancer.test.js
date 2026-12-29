import assert from 'node:assert/strict'
import fs from 'node:fs'
import http from 'node:http'
import os from 'node:os'
import path from 'node:path'
import { afterEach, test } from 'node:test'
import { setTimeout as wait } from 'node:timers/promises'
import { io } from 'socket.io-client'
import { createLoadBalancer } from '../src/app.js'

const cleanups = []
afterEach(async () => {
  for (const cleanup of cleanups.splice(0).reverse()) await cleanup()
})

// A small stand-in for a web server. `routes` can override single paths.
async function fakeServer(id, routes = {}, port = 0) {
  const seen = []
  const server = http.createServer((req, res) => {
    if (req.url === '/internal/files') return res.end('{"files":[]}')
    if (req.url !== '/health') seen.push(req)
    res.setHeader('X-Served-By', id)
    if (routes[req.url]) return routes[req.url](req, res)
    if (req.url === '/health') return res.end(JSON.stringify({ status: 'ok', server: id }))
    const body = `${id} ${req.url}`
    res.setHeader('ETag', `"${req.url}"`)
    res.setHeader('Content-Length', Buffer.byteLength(body))
    res.end(body)
  })
  await new Promise((resolve) => server.listen(port, '127.0.0.1', resolve))
  const stop = () =>
    new Promise((resolve) => {
      server.close(() => resolve())
      server.closeAllConnections()
    })
  cleanups.push(stop)
  return { url: `http://127.0.0.1:${server.address().port}`, port: server.address().port, seen, stop }
}

async function start(a, b, options = {}) {
  const uploadDir = fs.mkdtempSync(path.join(os.tmpdir(), 'lb-'))
  cleanups.push(() => fs.rmSync(uploadDir, { recursive: true, force: true }))
  const lb = createLoadBalancer(
    {
      port: 0,
      servers: [
        { id: 'server-a', name: 'Server A', url: a.url },
        { id: 'server-b', name: 'Server B', url: b.url },
      ],
      healthIntervalMs: 60_000, // off by default, so tests see the passive checks
      healthTimeoutMs: 300,
      healthFailThreshold: 2,
      proxyTimeoutMs: 400,
      cacheTtlSeconds: 30,
      cacheMaxEntries: 100,
      cacheMaxEntryBytes: 1000,
      logEventsPerSecond: 100,
      uploadDir,
      maxFileBytes: 1000,
      maxStorageBytes: 10_000,
      ...options,
    },
    { log: () => {} },
  )
  const port = await lb.start()
  cleanups.push(() => lb.stop())
  return Object.assign(lb, { url: `http://127.0.0.1:${port}`, port })
}

const pair = async (routesA, routesB) => [
  await fakeServer('server-a', routesA),
  await fakeServer('server-b', routesB),
]
const servedBy = (res) => res.headers.get('x-served-by')
const cacheOf = (res) => res.headers.get('x-cache')

test('round robin alternates between the servers', async () => {
  const lb = await start(...(await pair()))
  const order = []
  for (let i = 0; i < 6; i++) order.push(servedBy(await fetch(`${lb.url}/api/info`)))
  assert.deepEqual(order, ['server-a', 'server-b', 'server-a', 'server-b', 'server-a', 'server-b'])
})

test('static files: MISS, then HIT, then MISS after clearing the cache', async () => {
  const [a, b] = await pair()
  const lb = await start(a, b)
  const first = await fetch(`${lb.url}/images/x.jpg`)
  const second = await fetch(`${lb.url}/images/x.jpg`)
  assert.deepEqual([cacheOf(first), servedBy(first)], ['MISS', 'server-a'])
  assert.deepEqual([cacheOf(second), servedBy(second)], ['HIT', 'lb-cache'])
  assert.equal(await first.text(), await second.text())
  assert.equal(a.seen.length + b.seen.length, 1)

  const cleared = await fetch(`${lb.url}/lb/cache/clear`, { method: 'POST' })
  assert.deepEqual(await cleared.json(), { cleared: 1 })
  assert.equal(cacheOf(await fetch(`${lb.url}/images/x.jpg`)), 'MISS')
})

test('pages and the API are never cached', async () => {
  const lb = await start(...(await pair()))
  for (const path of ['/', '/gallery', '/api/info', '/', '/gallery', '/api/info']) {
    assert.equal(cacheOf(await fetch(lb.url + path)), 'BYPASS')
  }
})

test('cached files expire', async () => {
  const lb = await start(...(await pair()), { cacheTtlSeconds: 0.1 })
  await fetch(`${lb.url}/assets/a.js`)
  await wait(150)
  assert.equal(cacheOf(await fetch(`${lb.url}/assets/a.js`)), 'MISS')
})

test('a browser with a current copy gets 304, from a server or from the cache', async () => {
  const lb = await start(...(await pair()))
  const headers = { 'If-None-Match': 'W/"/images/x.jpg"' }
  const miss = await fetch(`${lb.url}/images/x.jpg`, { headers })
  const hit = await fetch(`${lb.url}/images/x.jpg`, { headers })
  assert.deepEqual([miss.status, cacheOf(miss)], [304, 'MISS'])
  assert.deepEqual([hit.status, cacheOf(hit)], [304, 'HIT'])
  const full = await fetch(`${lb.url}/images/x.jpg`)
  assert.equal(full.status, 200)
  assert.match(await full.text(), /images/)
})

test('files over the size limit are passed through complete, not cached', async () => {
  const big = Buffer.alloc(300_000, 'x')
  const route = { '/images/big.jpg': (req, res) => res.setHeader('Content-Length', big.length) && res.end(big) }
  const lb = await start(...(await pair(route, route)))
  for (let i = 0; i < 2; i++) {
    const res = await fetch(`${lb.url}/images/big.jpg`)
    assert.equal(cacheOf(res), 'MISS')
    assert.equal((await res.arrayBuffer()).byteLength, big.length)
  }
})

test('a stopped server costs no failed requests and comes back by itself', async () => {
  const [a, b] = await pair()
  const lb = await start(a, b, { healthIntervalMs: 100 })
  await b.stop()
  for (let i = 0; i < 20; i++) {
    const res = await fetch(`${lb.url}/api/info`)
    assert.equal(res.status, 200)
    assert.equal(servedBy(res), 'server-a')
  }
  assert.equal(lb.servers[1].status, 'down')

  await fakeServer('server-b', {}, b.port)
  await wait(400)
  assert.equal(lb.servers[1].status, 'up')
  const both = new Set()
  for (let i = 0; i < 4; i++) both.add(servedBy(await fetch(`${lb.url}/api/info`)))
  assert.equal(both.size, 2)
})

test('a server that hangs, or dies halfway through a file, is replaced by the other one', async () => {
  const [a, b] = await pair({
    '/api/slow': () => {},
    '/images/half.jpg': (req, res) => {
      res.setHeader('Content-Length', 500)
      res.write('only the start')
      setTimeout(() => res.destroy(), 20)
    },
  })
  const lb = await start(a, b)
  assert.equal(servedBy(await fetch(`${lb.url}/api/slow`)), 'server-b')
  await wait(1200) // server A is checked again after a second
  assert.equal(lb.servers[0].status, 'up')
  const half = await fetch(`${lb.url}/images/half.jpg`)
  assert.equal(await half.text(), 'server-b /images/half.jpg')
})

test('a file missing on one server is fetched from the other', async () => {
  const lb = await start(
    ...(await pair({
      '/assets/new.js': (req, res) => {
        res.writeHead(404, { 'Content-Length': 2 })
        res.end('no')
      },
    })),
  )
  const res = await fetch(`${lb.url}/assets/new.js`)
  assert.deepEqual([res.status, servedBy(res)], [200, 'server-b'])
})

test('no server left: 503 as JSON, and the log item matches the contract', async () => {
  const [a, b] = await pair()
  const lb = await start(a, b)
  await Promise.all([a.stop(), b.stop()])
  const res = await fetch(`${lb.url}/api/info`)
  assert.equal(res.status, 503)
  assert.ok((await res.json()).error)
  await wait(20)
  const { requests } = await (await fetch(`${lb.url}/lb/requests?limit=1`)).json()
  assert.deepEqual(
    [requests[0].status, requests[0].server, requests[0].cache],
    [503, null, 'BYPASS'],
  )
})

test('a failed POST is not sent twice, but moves on if the server never got it', async () => {
  const [a, b] = await pair({ '/api/order': (req) => req.socket.destroy() })
  const lb = await start(a, b)
  const lost = await fetch(`${lb.url}/api/order`, { method: 'POST', body: 'x' })
  assert.equal(lost.status, 503)
  assert.equal(b.seen.length, 0)

  await wait(1200)
  await fetch(`${lb.url}/api/info`) // server B's turn, so A is next
  await a.stop()
  const moved = await fetch(`${lb.url}/api/order`, { method: 'POST', body: 'x' })
  assert.equal(servedBy(moved), 'server-b')
})

test('a browser that disconnects does not take a server down', async () => {
  const slow = { '/api/slow': (req, res) => setTimeout(() => res.end('ok'), 200) }
  const lb = await start(...(await pair(slow, slow)))
  await assert.rejects(fetch(`${lb.url}/api/slow`, { signal: AbortSignal.timeout(50) }))
  await wait(300)
  assert.deepEqual(lb.servers.map((s) => s.status), ['up', 'up'])
})

test('one failed health check is ignored, two mark the server down', async () => {
  const [a, b] = await pair()
  const lb = await start(a, b, { healthIntervalMs: 200 })
  await b.stop()
  await wait(300)
  assert.equal(lb.servers[1].consecutiveFailures, 1)
  assert.equal(lb.servers[1].status, 'up')
  await wait(200)
  assert.equal(lb.servers[1].status, 'down')
})

test('/lb endpoints', async () => {
  const lb = await start(...(await pair()))
  const get = async (path) => (await fetch(lb.url + path)).json()
  assert.deepEqual(Object.keys(await get('/lb/health')), ['status', 'role', 'uptimeSeconds'])
  assert.deepEqual(Object.keys(await get('/lb/status')), ['servers', 'updatedAt'])
  assert.equal((await fetch(`${lb.url}/lb/nothing`)).status, 404)
  assert.equal((await fetch(`${lb.url}/lb/cache/clear`)).status, 405)
  assert.equal((await fetch(`${lb.url}/lb/requests?limit=abc`)).status, 400)
  assert.equal((await get('/lb/stats')).totalRequests, 0, '/lb requests are not logged')
})

test('dashboard events match the contract', async () => {
  const lb = await start(...(await pair()))
  await fetch(`${lb.url}/images/x.jpg`)

  const socket = io(lb.url)
  cleanups.push(() => socket.disconnect())
  const next = (event) => new Promise((resolve) => socket.once(event, resolve))

  const snapshot = await next('snapshot')
  assert.deepEqual(Object.keys(snapshot), ['servers', 'requests', 'stats'])
  assert.deepEqual(Object.keys(snapshot.servers[0]).sort(), [
    'consecutiveFailures', 'id', 'lastCheckedAt', 'name', 'requestsHandled', 'responseTimeMs', 'status', 'url',
  ])
  assert.deepEqual(Object.keys(snapshot.stats), [
    'totalRequests', 'cacheHits', 'cacheMisses', 'bypassed', 'cacheHitRate', 'perServer', 'cacheEntries', 'uptimeSeconds',
  ])

  const logged = next('request:log')
  await fetch(`${lb.url}/images/x.jpg`)
  const item = await logged
  assert.deepEqual(Object.keys(item), [
    'id', 'timestamp', 'method', 'path', 'type', 'status', 'server', 'cache', 'cachedFrom', 'durationMs', 'sizeBytes', 'clientIp',
  ])
  assert.deepEqual([item.cache, item.server, item.cachedFrom, item.type], ['HIT', null, 'server-a', 'static'])

  const stats = await next('stats:update')
  assert.deepEqual([stats.totalRequests, stats.cacheHits, stats.cacheHitRate], [2, 1, 0.5])
})
