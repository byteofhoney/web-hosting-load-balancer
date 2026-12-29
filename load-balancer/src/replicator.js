import http from 'node:http'
import { pipeline } from 'node:stream/promises'

const IDLE_TIMEOUT_MS = 15_000

function call(server, method, path, { body, length } = {}) {
  return new Promise((resolve, reject) => {
    const req = http.request(server.url + path, {
      method,
      agent: false,
      headers: length === undefined ? {} : { 'Content-Length': length },
    })
    req.setTimeout(IDLE_TIMEOUT_MS, () => req.destroy(new Error('timed out')))
    req.on('error', reject)
    req.on('response', (res) => {
      let text = ''
      res.setEncoding('utf8')
      res.on('data', (chunk) => {
        text += chunk
      })
      res.on('error', reject)
      res.on('end', () => {
        if (res.statusCode >= 300) return reject(new Error(`status ${res.statusCode}: ${text.slice(0, 200)}`))
        try {
          resolve(JSON.parse(text))
        } catch {
          reject(new Error('unexpected answer. Is this server running the latest version?'))
        }
      })
    })
    if (body) pipeline(body, req).catch(reject)
    else req.end()
  })
}

// Copies every uploaded file to both servers. A server that was off or missed
// a file catches up as soon as it is reachable again.
export function createReplicator({ servers, fileStore, log = console.log }) {
  // Per server: the hashes it has, or null when we have to ask first.
  const states = new Map(
    servers.map((server) => [server, { has: null, running: false, lastError: '' }]),
  )
  let stopped = false

  async function sync(server) {
    const state = states.get(server)
    if (state.running) return // that run also picks up files added meanwhile
    state.running = true
    try {
      while (!stopped && server.status === 'up') {
        state.has ??= new Set((await call(server, 'GET', '/internal/files')).files)
        const missing = fileStore.hashes().find((hash) => !state.has.has(hash))
        if (!missing) break
        await call(server, 'PUT', `/internal/files/${missing}`, {
          body: fileStore.read(missing),
          length: fileStore.size(missing),
        })
        state.has?.add(missing)
        log(`[lb] Copied a file to ${server.name} (${missing.slice(0, 8)})`)
      }
      state.lastError = ''
    } catch (err) {
      // Tried again after the next health check.
      const message = err.code || err.message
      if (!stopped && message !== state.lastError) {
        log(`[lb] Could not copy files to ${server.name}: ${message}`)
      }
      state.lastError = message
    } finally {
      state.running = false
    }
  }

  return {
    has: (server, hash) => states.get(server).has?.has(hash) ?? false,

    // The server says it does not have this file after all.
    forget(server, hash) {
      states.get(server).has?.delete(hash)
      sync(server)
    },

    syncAll() {
      for (const server of servers) {
        // After a break its files may have changed, so ask again.
        if (server.status === 'down') states.get(server).has = null
        else sync(server)
      }
    },

    stop() {
      stopped = true
    },
  }
}
