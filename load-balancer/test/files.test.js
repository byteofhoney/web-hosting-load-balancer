// Uploads and downloads with the real web servers from ../server.
import assert from 'node:assert/strict'
import crypto from 'node:crypto'
import fs from 'node:fs'
import http from 'node:http'
import os from 'node:os'
import path from 'node:path'
import { afterEach, test } from 'node:test'
import { setTimeout as wait } from 'node:timers/promises'
import { createApp } from '../../server/src/app.js'
import { createLoadBalancer } from '../src/app.js'

const MB = 1024 * 1024
const PNG = Buffer.concat([Buffer.from('\x89PNG\r\n\x1a\n', 'latin1'), crypto.randomBytes(5000)])
const cleanups = []
afterEach(async () => {
  for (const cleanup of cleanups.splice(0).reverse()) await cleanup()
})

function tempDir() {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'files-'))
  cleanups.push(() => fs.rmSync(dir, { recursive: true, force: true, maxRetries: 5 }))
  return dir
}

async function webServer(id, { port = 0, uploadDir = tempDir(), before } = {}) {
  const staticDir = tempDir()
  fs.writeFileSync(path.join(staticDir, 'index.html'), 'site')
  const app = createApp({
    port, serverId: id, serverName: id, staticDir, uploadDir,
    maxFileBytes: 50 * MB, cacheMaxAgeSeconds: 60, logRequests: false,
  })
  const server = http.createServer((req, res) => (before?.(req, res) ? undefined : app(req, res)))
  await new Promise((resolve) => server.listen(port, '127.0.0.1', resolve))
  const stop = () =>
    new Promise((resolve) => {
      server.close(() => resolve())
      server.closeAllConnections()
    })
  cleanups.push(stop)
  return { port: server.address().port, uploadDir, stop }
}

async function start(a, b, options = {}) {
  const lb = createLoadBalancer(
    {
      port: 0,
      servers: [
        { id: 'server-a', name: 'Server A', url: `http://127.0.0.1:${a.port}` },
        { id: 'server-b', name: 'Server B', url: `http://127.0.0.1:${b.port}` },
      ],
      healthIntervalMs: 100, healthTimeoutMs: 1000, healthFailThreshold: 2, proxyTimeoutMs: 500,
      cacheTtlSeconds: 30, cacheMaxEntries: 10, cacheMaxEntryBytes: MB, logEventsPerSecond: 100,
      uploadDir: tempDir(), maxFileBytes: 50 * MB, maxStorageBytes: 120 * MB,
      ...options,
    },
    { log: () => {} },
  )
  const port = await lb.start()
  cleanups.push(() => lb.stop())
  const url = `http://127.0.0.1:${port}`
  return Object.assign(lb, {
    url,
    upload: (name, body) => fetch(`${url}/api/files?name=${encodeURIComponent(name)}`, { method: 'POST', body }),
    list: async () => (await fetch(`${url}/api/files`)).json(),
    download: (id, headers) => fetch(`${url}/api/files/${id}/download`, { headers }),
    async copied(count = 3) {
      for (let i = 0; i < 100; i++) {
        const { files } = await this.list()
        if (files.every((f) => f.copies.length === count)) return files
        await wait(50)
      }
      assert.fail('files were not copied in time')
    },
  })
}

const bytes = async (res) => Buffer.from(await res.arrayBuffer())
const servedBy = (res) => res.headers.get('x-served-by')

test('an upload is copied to every laptop and downloads take turns', async () => {
  const lb = await start(await webServer('server-a'), await webServer('server-b'))
  const uploaded = await lb.upload('photo.png', PNG)
  assert.equal(uploaded.status, 201)
  const { file } = await uploaded.json()
  assert.deepEqual([file.name, file.sizeBytes, file.type, file.hasPreview], ['photo.png', PNG.length, 'image/png', true])
  assert.equal('hash' in file, false)

  const [listed] = await lb.copied()
  assert.deepEqual(listed.copies, ['load-balancer', 'server-a', 'server-b'])

  const order = []
  for (let i = 0; i < 6; i++) {
    // Previews in between must not disturb the turns.
    assert.equal((await fetch(`${lb.url}/api/files/${file.id}/view`)).headers.get('content-type'), 'image/png')
    const res = await lb.download(file.id)
    assert.equal(res.headers.get('cache-control'), 'no-store')
    assert.ok((await bytes(res)).equals(PNG))
    order.push(servedBy(res))
  }
  assert.deepEqual(order, ['lb-cache', 'server-a', 'server-b', 'lb-cache', 'server-a', 'server-b'])
})

test('the source of an upload is saved and survives a restart', async () => {
  const a = await webServer('server-a')
  const b = await webServer('server-b')
  const uploadDir = tempDir()
  const lb = await start(a, b, { uploadDir })
  const agents = {
    'Chrome on Android': 'Mozilla/5.0 (Linux; Android 10; K) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0.0.0 Mobile Safari/537.36',
    'Safari on iPhone': 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1',
    'Edge on Windows': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0.0.0 Safari/537.36 Edg/140.0.0.0',
  }
  for (const [device, agent] of Object.entries(agents)) {
    await fetch(`${lb.url}/api/files?name=${encodeURIComponent(device)}`, {
      method: 'POST', body: device, headers: { 'User-Agent': agent },
    })
  }
  const again = await start(a, b, { uploadDir })
  const { files } = await again.list()
  assert.equal(files.length, 3)
  for (const file of files) assert.deepEqual(file.source, { ip: '127.0.0.1', device: file.name })
})

test('exactly 50 MB is accepted, one byte more is refused', async () => {
  const lb = await start(await webServer('server-a'), await webServer('server-b'))
  const big = crypto.randomBytes(50 * MB)
  assert.equal((await lb.upload('big.zip', big)).status, 201)
  const [file] = await lb.copied()
  for (let i = 0; i < 3; i++) assert.ok((await bytes(await lb.download(file.id))).equals(big))

  const tooBig = await lb.upload('bigger.zip', Buffer.alloc(50 * MB + 1))
  assert.equal(tooBig.status, 413)
  assert.match((await tooBig.json()).error, /50 MB/)
  assert.equal((await lb.upload('empty.txt', '')).status, 400)
  assert.equal((await lb.upload('2.zip', crypto.randomBytes(50 * MB))).status, 201)
  assert.equal((await lb.upload('3.zip', crypto.randomBytes(50 * MB))).status, 507, 'storage is full')
  assert.equal((await lb.list()).files.length, 2)
})

test('a laptop that fails halfway through is replaced without breaking the download', async () => {
  const content = crypto.randomBytes(3 * MB)
  const breaks = (how) => (req, res) => {
    if (req.method !== 'GET' || !req.url.startsWith('/internal/files/')) return false
    const from = Number(/bytes=(\d+)/.exec(req.headers.range)[1])
    res.writeHead(206, { 'Content-Length': content.length - from })
    res.write(content.subarray(from, from + MB))
    if (how === 'dies') setTimeout(() => res.destroy(), 30) // the other one just goes silent
    return true
  }
  const lb = await start(
    await webServer('server-a', { before: breaks('dies') }),
    await webServer('server-b', { before: breaks('hangs') }),
  )
  await lb.upload('movie.mp4', content)
  const [file] = await lb.copied()
  await bytes(await lb.download(file.id)) // the load balancer's turn
  const res = await lb.download(file.id) // server A dies, server B hangs, the load balancer finishes
  assert.equal(servedBy(res), 'server-a')
  assert.ok((await bytes(res)).equals(content))
})

test('a server that was off catches up, and files survive a restart', async () => {
  const a = await webServer('server-a')
  const b = await webServer('server-b')
  const uploadDir = tempDir()
  const lb = await start(a, b, { uploadDir })
  await b.stop()
  await wait(400)
  await lb.upload('notes.txt', 'some notes')
  const [file] = await lb.copied(2)
  assert.deepEqual(file.copies, ['load-balancer', 'server-a'])

  await webServer('server-b', { port: b.port, uploadDir: b.uploadDir })
  await lb.copied(3)

  const again = await start(a, b, { uploadDir })
  const [same] = await again.copied(3)
  assert.deepEqual([same.id, same.name], [file.id, 'notes.txt'])
  assert.equal(await (await again.download(file.id)).text(), 'some notes')
})

test('an interrupted download can be resumed', async () => {
  const lb = await start(await webServer('server-a'), await webServer('server-b'))
  await lb.upload('abc.txt', 'abcdefghij')
  const [file] = await lb.copied()
  for (const [range, expected] of [['bytes=4-', 'efghij'], ['bytes=0-2', 'abc'], ['bytes=-3', 'hij']]) {
    const res = await lb.download(file.id, { Range: range })
    assert.deepEqual([res.status, await res.text()], [206, expected])
  }
  assert.equal((await lb.download(file.id, { Range: 'bytes=50-' })).status, 416)
})

test('uploads cannot run in the browser or escape their folder', async () => {
  const lb = await start(await webServer('server-a'), await webServer('server-b'))
  const { file } = await (await lb.upload('../../evil "x"\r\n.png', '<script>alert(1)</script>')).json()
  assert.equal(file.name, 'evil "x".png')
  assert.equal(file.hasPreview, false)
  assert.equal((await fetch(`${lb.url}/api/files/${file.id}/view`)).status, 404)
  const res = await lb.download(file.id)
  assert.equal(res.headers.get('content-type'), 'application/octet-stream')
  assert.equal(res.headers.get('x-content-type-options'), 'nosniff')
  assert.match(res.headers.get('content-disposition'), /^attachment; filename="evil _x_\.png"/)

  const urdu = await (await lb.upload('تصویر.png', PNG)).json()
  assert.equal(urdu.file.name, 'تصویر.png')
  assert.match((await lb.download(urdu.file.id)).headers.get('content-disposition'), /filename\*=UTF-8''%D8/)
})

test('browsers cannot reach the internal routes, and odd requests get clear errors', async () => {
  const lb = await start(await webServer('server-a'), await webServer('server-b'))
  for (const url of ['/internal/files', '/INTERNAL/files', '/api/files/none/download', '/api/files/x']) {
    assert.equal((await fetch(lb.url + url)).status, 404, url)
  }
  assert.equal((await fetch(`${lb.url}/api/files`, { method: 'DELETE' })).status, 405)
})

test('a cancelled upload leaves nothing behind', async () => {
  const uploadDir = tempDir()
  const lb = await start(await webServer('server-a'), await webServer('server-b'), { uploadDir })
  const req = http.request(`${lb.url}/api/files?name=x`, { method: 'POST', headers: { 'Content-Length': 1000 } })
  req.on('error', () => {})
  req.write('partial')
  await wait(100)
  req.destroy()
  await wait(200)
  assert.deepEqual((await lb.list()).files, [])
  assert.deepEqual(fs.readdirSync(path.join(uploadDir, 'temp')), [])
  assert.deepEqual(lb.servers.map((s) => s.status), ['up', 'up'])
})
