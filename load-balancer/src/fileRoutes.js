import { once } from 'node:events'
import http from 'node:http'
import { deviceName } from './deviceName.js'
import { trackRequest } from './trackRequest.js'

const LB = { id: 'load-balancer', name: 'Load balancer' }

function sendJson(res, status, body, headers = {}) {
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store',
    ...headers,
  })
  res.end(JSON.stringify(body))
}

// "bytes=100-199" -> { start, end }. null: send everything. false: impossible.
function parseRange(header, size) {
  const match = /^bytes=(\d*)-(\d*)$/.exec(header || '')
  if (!match || (!match[1] && !match[2])) return null
  let [, start, end] = match
  if (start === '') {
    start = Math.max(0, size - Number(end))
    end = size - 1
  } else {
    start = Number(start)
    end = end === '' ? size - 1 : Math.min(Number(end), size - 1)
  }
  return start <= end && start < size ? { start, end } : false
}

// Reads a stream, but gives up when nothing arrives for a while. Time spent
// waiting for a slow browser does not count.
async function* readWithTimeout(stream, timeoutMs) {
  const reader = stream[Symbol.asyncIterator]()
  try {
    while (true) {
      const timer = setTimeout(
        () => stream.destroy(Object.assign(new Error('stopped sending'), { code: 'TIMEOUT' })),
        timeoutMs,
      )
      const { done, value } = await reader.next().finally(() => clearTimeout(timer))
      if (done) return
      yield value
    }
  } finally {
    stream.destroy()
  }
}

// The /api/files endpoints. Uploads are stored on this laptop and copied to
// both servers. Downloads are then shared between all three laptops in turn.
export function createFileRoutes({ config, servers, fileStore, replicator, health, onFinished, log = console.log }) {
  const hosts = [LB, ...servers]
  // Separate turns for downloads and previews, so that showing the page does
  // not change whose turn it is to serve the next download.
  const turns = { download: 0, view: 0 }

  const isUp = (host) => host === LB || host.status === 'up'
  const hasCopy = (host, hash) => host === LB || replicator.has(host, hash)

  function nextHost(kind, hash, tried) {
    for (let i = 0; i < hosts.length; i++) {
      const index = (turns[kind] + i) % hosts.length
      const host = hosts[index]
      if (!tried.has(host) && isUp(host) && hasCopy(host, hash)) {
        turns[kind] = (index + 1) % hosts.length
        return host
      }
    }
    return null
  }

  // Opens the file on one laptop, from byte `start` up to and including `end`.
  async function open(host, hash, start, end) {
    if (host === LB) {
      const stream = fileStore.read(hash, { start, end })
      await once(stream, 'open')
      return stream
    }
    return new Promise((resolve, reject) => {
      const req = http.get(`${host.url}/internal/files/${hash}`, {
        agent: false,
        headers: { Range: `bytes=${start}-${end}` },
      })
      const timer = setTimeout(
        () => req.destroy(Object.assign(new Error('timed out'), { code: 'TIMEOUT' })),
        config.proxyTimeoutMs,
      )
      req.on('error', (err) => {
        clearTimeout(timer)
        reject(err)
      })
      req.on('response', (res) => {
        clearTimeout(timer)
        if (res.statusCode === 206) return resolve(res)
        res.destroy()
        reject(Object.assign(new Error(`status ${res.statusCode}`), { missing: res.statusCode === 404 }))
      })
    })
  }

  async function sendFile(req, res, file, kind, { result, browserLeft }) {
    const range = parseRange(req.headers.range, file.sizeBytes)
    if (range === false) {
      return sendJson(res, 416, { error: 'Range not available' }, { 'Content-Range': `bytes */${file.sizeBytes}` })
    }
    const { start, end } = range || { start: 0, end: file.sizeBytes - 1 }
    const asciiName = file.name.replace(/[^\x20-\x7e]|["\\%]/g, '_')
    const headers = {
      'Content-Type': kind === 'view' ? file.type : 'application/octet-stream',
      'Content-Length': end - start + 1,
      'Content-Disposition':
        kind === 'view'
          ? 'inline'
          : `attachment; filename="${asciiName}"; filename*=UTF-8''${encodeURIComponent(file.name).replace(/['()*]/g, (c) => `%${c.charCodeAt(0).toString(16).toUpperCase()}`)}`,
      // A preview never changes, so the browser may keep it. A download always
      // comes back here, so that the next laptop gets its turn.
      'Cache-Control': kind === 'view' ? 'public, max-age=86400, immutable' : 'no-store',
      'Accept-Ranges': 'bytes',
      'X-Content-Type-Options': 'nosniff',
      ...(range && { 'Content-Range': `bytes ${start}-${end}/${file.sizeBytes}` }),
    }
    if (req.method === 'HEAD') {
      res.writeHead(range ? 206 : 200, headers)
      return res.end()
    }

    // If a laptop fails halfway, the next one continues from the same byte and
    // the user's download simply goes on.
    const tried = new Set()
    let position = start
    while (position <= end) {
      const host = nextHost(kind, file.hash, tried)
      if (!host) break
      tried.add(host)
      try {
        const stream = await open(host, file.hash, position, end)
        if (browserLeft.aborted) {
          stream.destroy()
          return
        }
        if (!res.headersSent) {
          if (host === LB) result.cache = 'HIT'
          else result.server = host.id
          res.writeHead(range ? 206 : 200, {
            ...headers,
            'X-Served-By': host === LB ? 'lb-cache' : host.id,
            'X-Cache': result.cache,
          })
        }
        for await (const chunk of readWithTimeout(stream, config.proxyTimeoutMs)) {
          position += chunk.length
          result.sizeBytes += chunk.length
          if (!res.write(chunk)) await once(res, 'drain', { signal: browserLeft })
        }
        if (position <= end) throw new Error('the file ended early')
      } catch (err) {
        if (browserLeft.aborted) return
        log(`[lb] ${host.name} could not send "${file.name}": ${err.code || err.message}`)
        if (err.missing) replicator.forget(host, file.hash)
        else if (host !== LB) health.markDown(host, err)
      }
    }

    if (position > end) res.end()
    else if (res.headersSent) res.destroy()
    else sendJson(res, 503, { error: 'No laptop can send this file right now' }, { 'Retry-After': '5' })
  }

  function describe({ hash, ...file }) {
    return { source: null, ...file, copies: hosts.filter((host) => isUp(host) && hasCopy(host, hash)).map((host) => host.id) }
  }

  function list(res) {
    sendJson(res, 200, {
      files: fileStore.list().map(describe),
      hosts: hosts.map(({ id, name, status = 'up' }) => ({ id, name, status })),
      maxFileBytes: config.maxFileBytes,
    })
  }

  async function upload(req, res, query, { browserLeft, clientIp }) {
    try {
      const file = await fileStore.save(req, {
        name: query.get('name'),
        bytes: Number(req.headers['content-length']),
        source: { ip: clientIp, device: deviceName(req.headers['user-agent']) },
      })
      log(`[lb] Received "${file.name}" (${file.sizeBytes} bytes) from ${clientIp}`)
      sendJson(res, 201, { file: describe(file) })
      replicator.syncAll()
    } catch (err) {
      if (browserLeft.aborted || req.socket.destroyed) return
      if (!err.status) log(`[lb] Upload failed: ${err.message}`)
      sendJson(res, err.status || 500, { error: err.status ? err.message : 'The file could not be saved' }, { Connection: 'close' })
      // Keep reading for a moment. Closing at once could make the browser miss
      // the error message.
      req.resume()
      setTimeout(() => req.destroy(), 5000).unref()
    }
  }

  return (req, res) => {
    const [pathname, search = ''] = req.url.split('?')
    // The page asks for the list every few seconds. Like /lb/*, that is not
    // logged, because it would hide the real traffic.
    if (pathname === '/api/files' && req.method === 'GET') return list(res)

    const tracked = trackRequest(req, res, 'api', onFinished)
    if (pathname === '/api/files') {
      if (req.method === 'POST') return upload(req, res, new URLSearchParams(search), tracked)
      req.resume()
      return sendJson(res, 405, { error: 'Method not allowed' }, { Allow: 'GET, POST' })
    }

    req.resume()
    const [, id, kind] = /^\/api\/files\/([^/]+)\/(download|view)$/.exec(pathname) || []
    const file = fileStore.get(id)
    if (!file || (kind === 'view' && !file.hasPreview)) return sendJson(res, 404, { error: 'File not found' })
    if (req.method !== 'GET' && req.method !== 'HEAD') {
      return sendJson(res, 405, { error: 'Method not allowed' }, { Allow: 'GET, HEAD' })
    }
    sendFile(req, res, file, kind, tracked).catch((err) => {
      log(`[lb] Unexpected error: ${err.stack}`)
      res.destroy()
    })
  }
}
