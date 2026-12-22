import {
  SERVER_DEFS,
  STATIC_PATHS,
  PAGE_PATHS,
  API_PATHS,
  CLIENT_IPS,
  pick,
  randomBetween,
} from './mockData'

export function createMockSocket() {
  const listeners = {}
  let timers = []
  let state = null

  function emit(event, payload) {
    ;(listeners[event] || []).forEach((fn) => fn(payload))
  }

  function clearTimers() {
    timers.forEach((id) => {
      clearTimeout(id)
      clearInterval(id)
    })
    timers = []
  }

  function newState() {
    return {
      startedAt: Date.now(),
      counter: 0,
      rrIndex: 0,
      cache: new Map(),
      servers: SERVER_DEFS.map((def) => ({
        ...def,
        status: 'up',
        lastCheckedAt: new Date().toISOString(),
        responseTimeMs: randomBetween(3, 9),
        consecutiveFailures: 0,
        requestsHandled: 0,
      })),
      requests: [],
      totals: { total: 0, hits: 0, misses: 0, bypassed: 0 },
    }
  }

  function pickServer() {
    const { servers } = state
    for (let i = 0; i < servers.length; i++) {
      const index = (state.rrIndex + i) % servers.length
      if (servers[index].status === 'up') {
        state.rrIndex = (index + 1) % servers.length
        return servers[index]
      }
    }
    return null
  }

  function makeRequest(date = new Date()) {
    state.counter += 1
    const roll = Math.random()
    let type
    let path
    if (roll < 0.5) {
      type = 'static'
      path = pick(STATIC_PATHS)
    } else if (roll < 0.8) {
      type = 'page'
      path = pick(PAGE_PATHS)
    } else {
      type = 'api'
      path = pick(API_PATHS)
    }

    let server = null
    let cache = 'BYPASS'
    let cachedFrom = null
    let status = 200

    if (type === 'static' && state.cache.has(path)) {
      cache = 'HIT'
      cachedFrom = state.cache.get(path)
    } else {
      const chosen = pickServer()
      if (!chosen) {
        status = 503
      } else {
        server = chosen.id
        chosen.requestsHandled += 1
        if (type === 'static') {
          cache = 'MISS'
          state.cache.set(path, chosen.id)
        }
      }
    }

    state.totals.total += 1
    if (cache === 'HIT') state.totals.hits += 1
    else if (cache === 'MISS') state.totals.misses += 1
    else state.totals.bypassed += 1

    let sizeBytes = 200
    if (status === 503) sizeBytes = 60
    else if (type === 'static') sizeBytes = randomBetween(80000, 400000)
    else if (type === 'page') sizeBytes = randomBetween(600, 1500)

    const request = {
      id: `req_${String(state.counter).padStart(6, '0')}`,
      timestamp: date.toISOString(),
      method: 'GET',
      path,
      type,
      status,
      server,
      cache,
      cachedFrom,
      durationMs: cache === 'HIT' ? randomBetween(1, 4) : randomBetween(5, 40),
      sizeBytes,
      clientIp: pick(CLIENT_IPS),
    }

    state.requests.unshift(request)
    state.requests = state.requests.slice(0, 100)
    return request
  }

  function buildStats() {
    const { totals, servers } = state
    const cacheable = totals.hits + totals.misses
    return {
      totalRequests: totals.total,
      cacheHits: totals.hits,
      cacheMisses: totals.misses,
      bypassed: totals.bypassed,
      cacheHitRate: cacheable ? totals.hits / cacheable : 0,
      perServer: Object.fromEntries(
        servers.map((s) => [s.id, s.requestsHandled]),
      ),
      cacheEntries: state.cache.size,
      uptimeSeconds: Math.floor((Date.now() - state.startedAt) / 1000),
    }
  }

  function buildServersPayload() {
    return {
      servers: state.servers.map((s) => ({ ...s })),
      updatedAt: new Date().toISOString(),
    }
  }

  function healthCycle() {
    const now = new Date().toISOString()
    state.servers.forEach((s) => {
      s.lastCheckedAt = now
      s.responseTimeMs = s.status === 'up' ? randomBetween(3, 9) : null
    })
    emit('servers:status', buildServersPayload())
  }

  function setServerStatus(id, status) {
    const server = state.servers.find((s) => s.id === id)
    server.status = status
    server.consecutiveFailures = status === 'down' ? 3 : 0
    healthCycle()
  }

  const socket = {
    connected: false,

    on(event, fn) {
      if (!listeners[event]) listeners[event] = []
      listeners[event].push(fn)
      return socket
    },

    off(event, fn) {
      listeners[event] = (listeners[event] || []).filter((f) => f !== fn)
      return socket
    },

    connect() {
      clearTimers()
      state = newState()

      timers.push(
        setTimeout(() => {
          socket.connected = true
          emit('connect')

          for (let i = 19; i >= 0; i--) {
            makeRequest(new Date(Date.now() - i * 3000))
          }
          emit('snapshot', {
            servers: buildServersPayload().servers,
            requests: [...state.requests],
            stats: buildStats(),
          })

          timers.push(setInterval(() => emit('request:log', makeRequest()), 700))
          timers.push(setInterval(() => emit('stats:update', buildStats()), 2000))
          timers.push(setInterval(healthCycle, 5000))
          timers.push(setTimeout(() => setServerStatus('server-b', 'down'), 25000))
          timers.push(setTimeout(() => setServerStatus('server-b', 'up'), 40000))
        }, 300),
      )
      return socket
    },

    disconnect() {
      clearTimers()
      if (socket.connected) {
        socket.connected = false
        emit('disconnect')
      }
      return socket
    },
  }

  return socket
}