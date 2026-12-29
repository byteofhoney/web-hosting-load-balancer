import assert from 'node:assert/strict'
import crypto from 'node:crypto'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { after, before, test } from 'node:test'
import { createApp } from '../src/app.js'

const dirs = []
const servers = []
let a
let b

function website(date) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'site-'))
  dirs.push(dir)
  fs.mkdirSync(path.join(dir, 'assets'))
  fs.writeFileSync(path.join(dir, 'index.html'), '<!doctype html><title>Site</title>')
  fs.writeFileSync(path.join(dir, 'assets', 'app-1.js'), 'console.log(1)')
  for (const file of ['index.html', 'assets/app-1.js']) fs.utimesSync(path.join(dir, file), date, date)
  return dir
}

async function start(serverId, staticDir) {
  const app = createApp({
    port: 3001,
    serverId,
    serverName: serverId,
    staticDir,
    uploadDir: path.join(staticDir, '..', `uploads-${path.basename(staticDir)}`),
    maxFileBytes: 1000,
    cacheMaxAgeSeconds: 60,
    logRequests: false,
  })
  const server = await new Promise((resolve) => {
    const s = app.listen(0, '127.0.0.1', () => resolve(s))
  })
  servers.push(server)
  return `http://127.0.0.1:${server.address().port}`
}

before(async () => {
  a = await start('server-a', website(new Date('2026-01-01')))
  b = await start('server-b', website(new Date('2026-06-01')))
})

after(() => {
  servers.forEach((s) => {
    s.closeAllConnections()
    s.close()
  })
  for (const dir of dirs) {
    fs.rmSync(dir, { recursive: true })
    fs.rmSync(path.join(dir, '..', `uploads-${path.basename(dir)}`), { recursive: true, force: true })
  }
})

test('/health and /api/info follow the contract', async () => {
  const health = await fetch(`${a}/health`)
  assert.equal(health.headers.get('x-served-by'), 'server-a')
  assert.equal(health.headers.get('cache-control'), 'no-store')
  const body = await health.json()
  assert.equal(body.status, 'ok')
  assert.equal(body.server, 'server-a')
  assert.equal(typeof body.uptimeSeconds, 'number')

  const info = await fetch(`${a}/api/info`)
  assert.equal(info.headers.get('cache-control'), 'no-store')
  assert.deepEqual(Object.keys(await info.json()), ['server', 'name', 'port', 'hostname', 'time'])
})

test('pages get index.html with no-cache', async () => {
  for (const page of ['/', '/gallery', '/dashboard', '/some/unknown/page']) {
    const res = await fetch(a + page)
    assert.equal(res.status, 200)
    assert.equal(res.headers.get('cache-control'), 'no-cache')
    assert.match(await res.text(), /<title>Site/)
  }
})

test('static files get max-age, missing files and API paths get 404', async () => {
  const ok = await fetch(`${a}/assets/app-1.js`)
  assert.equal(ok.headers.get('cache-control'), 'public, max-age=60')
  for (const missing of ['/assets/old.js', '/images/none.jpg', '/api/none']) {
    const res = await fetch(a + missing)
    assert.equal(res.status, 404)
    assert.doesNotMatch(await res.text(), /<title>/)
  }
})

test('both servers give the same ETag even when the files were built at different times', async () => {
  for (const file of ['/', '/gallery', '/assets/app-1.js']) {
    const etag = (await fetch(a + file)).headers.get('etag')
    // max-age=0 is what a browser sends on a normal reload.
    const res = await fetch(b + file, {
      headers: { 'If-None-Match': etag, 'Cache-Control': 'max-age=0' },
    })
    assert.equal(res.status, 304, file)
  }
})

test('copies of uploads are checked against their hash', async () => {
  const body = 'hello'
  const hash = crypto.createHash('sha256').update(body).digest('hex')
  const put = (name, content) => fetch(`${a}/internal/files/${name}`, { method: 'PUT', body: content })

  assert.equal((await put(hash, 'something else')).status, 422)
  assert.equal((await fetch(`${a}/internal/files/${hash}`)).status, 404)
  assert.equal((await put(hash, 'x'.repeat(1001))).status, 413)
  assert.equal((await put('not-a-hash', body)).status, 400)

  assert.equal((await put(hash, body)).status, 201)
  assert.deepEqual(await (await fetch(`${a}/internal/files`)).json(), { files: [hash] })
  const part = await fetch(`${a}/internal/files/${hash}`, { headers: { Range: 'bytes=1-3' } })
  assert.deepEqual([part.status, await part.text()], [206, 'ell'])
})
