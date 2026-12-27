import http from 'node:http'
import { pipeline } from 'node:stream/promises'
import { isStaticPath } from './cache.js'

const MAX_REQUEST_BODY_BYTES = 1024 * 1024
const SAFE_METHODS = new Set(['GET', 'HEAD', 'OPTIONS'])

// These errors happen before the request reaches a server, so it is always
// safe to send it to another one.
const NEVER_ARRIVED = new Set(['ECONNREFUSED', 'EHOSTUNREACH', 'ENETUNREACH', 'EHOSTDOWN', 'ENOTFOUND'])

// Headers about a single connection. A proxy must not pass them on.
const HOP_BY_HOP = [
  'connection',
  'keep-alive',
  'proxy-authenticate',
  'proxy-authorization',
  'proxy-connection',
  'te',
  'trailer',
  'transfer-encoding',
  'upgrade',
]

function withoutHopByHop(headers) {
  const copy = { ...headers }
  for (const name of HOP_BY_HOP) delete copy[name]
  return copy
}

function requestType(method, pathname) {
  if (pathname === '/api' || pathname.startsWith('/api/')) return 'api'
  if (isStaticPath(pathname)) return 'static'
  if (method === 'GET' && pathname !== '/health') return 'page'
  return 'other'
}

// True when the browser already has this exact version of the file.
function browserHasCurrentCopy(req, headers) {
  const sent = req.headers['if-none-match']
  if (!sent || !headers.etag) return false
  const plain = (tag) => tag.trim().replace(/^W\//, '')
  return sent.split(',').some((tag) => plain(tag) === plain(headers.etag))
}

async function readBody(stream, limit = Infinity) {
  const chunks = []
  let size = 0
  for await (const chunk of stream) {
    size += chunk.length
    if (size > limit) throw Object.assign(new Error('Request body is too large'), { status: 413 })
    chunks.push(chunk)
  }
  return Buffer.concat(chunks)
}

export function createProxy({ config, balancer, health, cache, onFinished }) {
  // Connections to the servers stay open and are reused.
  const agent = new http.Agent({ keepAlive: true, maxSockets: 256, maxFreeSockets: 64 })

  // Sends the request to one server. Resolves with either a complete `body`
  // or, for a response too large to hold in memory, a `stream`.
  function askServer(server, req, { headers, body, signal, useAgent = true }) {
    return new Promise((resolve, reject) => {
      const outgoing = http.request(server.url + req.url, {
        method: req.method,
        headers,
        signal,
        agent: useAgent ? agent : false,
      })

      const timer = setTimeout(() => {
        outgoing.destroy(Object.assign(new Error('timed out'), { code: 'TIMEOUT' }))
      }, config.proxyTimeoutMs)

      let finished = false
      const fail = (err) => {
        if (finished) return
        finished = true
        clearTimeout(timer)
        // An idle connection can be closed by the server at the very moment it
        // is reused. That is not a broken server: try once on a new connection.
        const wasStale = outgoing.reusedSocket && err.code === 'ECONNRESET' && !signal.aborted
        if (useAgent && wasStale && SAFE_METHODS.has(req.method)) {
          resolve(askServer(server, req, { headers, body, signal, useAgent: false }))
        } else {
          reject(err)
        }
      }

      outgoing.on('error', fail)
      outgoing.on('response', async (incoming) => {
        const answer = {
          server,
          status: incoming.statusCode,
          headers: withoutHopByHop(incoming.headers),
        }
        const hasBody =
          req.method !== 'HEAD' && incoming.statusCode !== 204 && incoming.statusCode !== 304
        const length = Number(incoming.headers['content-length'])

        if (hasBody && !(length <= config.cacheMaxEntryBytes)) {
          finished = true
          clearTimeout(timer)
          resolve({ ...answer, stream: incoming })
          return
        }
        try {
          // Read the whole answer before replying to the browser. If the server
          // dies halfway, the other server can still be asked.
          const complete = await readBody(incoming)
          clearTimeout(timer)
          resolve({ ...answer, body: complete, hasBody })
        } catch (err) {
          fail(err)
        }
      })
      outgoing.end(body)
    })
  }

  // Asks the next server, and one more if that fails. Returns null when no
  // server could answer.
  async function forward(req, options, isStatic) {
    const tried = new Set()
    let missing = null

    while (tried.size < 2) {
      const server = balancer.next(tried)
      if (!server) break
      tried.add(server)
      try {
        const answer = await askServer(server, req, options)
        // The two laptops may hold different builds of the website. If one does
        // not have a file, the other one may.
        if (isStatic && answer.status === 404 && !missing) {
          missing = answer
          answer.stream?.destroy()
          continue
        }
        return answer
      } catch (err) {
        if (options.signal.aborted) throw err // the browser left; the server is fine
        health.markDown(server, err)
        if (!SAFE_METHODS.has(req.method) && !NEVER_ARRIVED.has(err.code)) break
      }
    }
    return missing?.body ? missing : null
  }

  return async function handle(req, res) {
    const started = performance.now()
    const pathname = req.url.split('?')[0]
    const type = requestType(req.method, pathname)
    const cacheable = req.method === 'GET' && type === 'static' && !req.headers.range
    const result = { server: null, cache: 'BYPASS', cachedFrom: null, sizeBytes: 0 }
    const clientIp = (req.socket.remoteAddress || '').replace(/^::ffff:/, '')

    // If the browser disconnects early, stop the request to the server too.
    const browserLeft = new AbortController()

    res.on('error', () => {})
    res.on('close', () => {
      const complete = res.writableFinished
      if (!complete) browserLeft.abort()
      onFinished({
        timestamp: new Date().toISOString(),
        method: req.method,
        path: req.url,
        type,
        status: complete || res.headersSent ? res.statusCode : 499, // 499: browser left first
        server: result.server,
        cache: result.cache,
        cachedFrom: result.cachedFrom,
        durationMs: Math.round((performance.now() - started) * 10) / 10,
        sizeBytes: result.sizeBytes,
        clientIp,
      })
    })

    function send(status, headers, body) {
      result.sizeBytes = body ? body.length : 0
      res.writeHead(status, { ...headers, 'x-cache': result.cache })
      res.end(body)
    }

    function sendError(status, message, headers = {}) {
      const body = Buffer.from(JSON.stringify({ error: message }))
      send(
        status,
        {
          'content-type': 'application/json; charset=utf-8',
          'content-length': body.length,
          'cache-control': 'no-store',
          ...headers,
        },
        body,
      )
    }

    // Sends a complete file, or 304 if the browser's own copy is current.
    function sendFile(headers, body) {
      if (browserHasCurrentCopy(req, headers)) {
        const { 'content-length': _length, 'content-type': _type, ...rest } = headers
        return send(304, rest)
      }
      return send(200, { ...headers, 'content-length': body.length }, body)
    }

    try {
      // 1. The load balancer's own cache.
      if (cacheable) {
        const saved = cache.get(req.url)
        if (saved) {
          result.cache = 'HIT'
          result.cachedFrom = saved.serverId
          return sendFile({ ...saved.headers, 'x-served-by': 'lb-cache' }, saved.body)
        }
      }

      // 2. Prepare the request for a server.
      const headers = withoutHopByHop(req.headers)
      headers['x-forwarded-for'] = clientIp
      headers['x-forwarded-host'] = req.headers.host || ''
      headers['x-forwarded-proto'] = 'http'
      if (cacheable) {
        // Always fetch the full file so it can be cached. sendFile() decides
        // afterwards whether the browser needs it or only a 304.
        delete headers['if-none-match']
        delete headers['if-modified-since']
      }

      let body
      if (req.headers['content-length'] || req.headers['transfer-encoding']) {
        body = await readBody(req, MAX_REQUEST_BODY_BYTES)
        headers['content-length'] = body.length
      }

      // 3. Ask a server, with one retry on the other one.
      const answer = await forward(req, { headers, body, signal: browserLeft.signal }, cacheable)
      if (!answer) {
        return sendError(503, 'No web server is available', { 'retry-after': '5' })
      }

      result.server = answer.server.id
      if (cacheable) result.cache = 'MISS'

      // 4. Too large to hold in memory: pass it through piece by piece.
      if (answer.stream) {
        res.writeHead(answer.status, { ...answer.headers, 'x-cache': result.cache })
        answer.stream.on('data', (chunk) => {
          result.sizeBytes += chunk.length
        })
        await pipeline(answer.stream, res)
        return
      }

      // 5. Save it if allowed, then reply.
      if (cacheable && answer.status === 200) {
        const mayStore =
          !/no-store|private/.test(answer.headers['cache-control'] || '') &&
          !answer.headers['set-cookie']
        if (mayStore) {
          cache.set(req.url, {
            headers: answer.headers,
            body: answer.body,
            serverId: answer.server.id,
          })
        }
        return sendFile(answer.headers, answer.body)
      }
      send(answer.status, answer.headers, answer.hasBody ? answer.body : undefined)
    } catch (err) {
      if (browserLeft.signal.aborted) return
      if (res.headersSent) {
        res.destroy()
        return
      }
      if (err.status === 413) return sendError(413, err.message, { connection: 'close' })
      console.error('[lb] Unexpected error:', err)
      sendError(500, 'Internal load balancer error')
    }
  }
}
