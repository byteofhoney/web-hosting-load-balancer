import http from 'node:http'

const RECHECK_DELAY_MS = 1000

function getHealth(server, timeoutMs) {
  return new Promise((resolve, reject) => {
    const req = http.get(
      `${server.url}/health`,
      // agent: false opens a new connection each time, which also proves that
      // the server still accepts connections.
      { agent: false, signal: AbortSignal.timeout(timeoutMs) },
      (res) => {
        let text = ''
        res.setEncoding('utf8')
        res.on('data', (chunk) => {
          text += chunk
        })
        res.on('error', reject)
        res.on('end', () => {
          if (res.statusCode !== 200) return reject(new Error(`status ${res.statusCode}`))
          try {
            resolve(JSON.parse(text))
          } catch {
            reject(new Error('the answer was not JSON'))
          }
        })
      },
    )
    req.on('error', reject)
  })
}

// Keeps the up/down state of every server.
//   Active check:  GET /health on a timer.
//   Passive check: the proxy calls markDown() when a real request fails.
export function createHealthChecker({ servers, config, onUpdate, log = console.log }) {
  let timer = null
  let cycleRunning = false
  const rechecks = new Set()
  const warned = new Set()

  function setStatus(server, status, reason) {
    if (server.status === status) return false
    server.status = status
    log(`[lb] ${server.name} is ${status.toUpperCase()}${reason ? ` (${reason})` : ''}`)
    return true
  }

  async function check(server) {
    const started = performance.now()
    let changed = false
    try {
      const body = await getHealth(server, config.healthTimeoutMs)
      server.responseTimeMs = Math.round(performance.now() - started)
      server.consecutiveFailures = 0
      changed = setStatus(server, 'up')

      if (body.server !== server.id && !warned.has(server.id)) {
        warned.add(server.id)
        log(`[lb] WARNING: ${server.url} says it is "${body.server}", expected "${server.id}". Check the URLs in .env`)
      }
    } catch (err) {
      server.responseTimeMs = null
      server.consecutiveFailures += 1
      if (server.consecutiveFailures >= config.healthFailThreshold) {
        changed = setStatus(server, 'down', err.name === 'AbortError' ? 'timed out' : err.code || err.message)
      }
    }
    server.lastCheckedAt = new Date().toISOString()
    return changed
  }

  async function runCycle() {
    if (cycleRunning) return
    cycleRunning = true
    try {
      await Promise.all(servers.map(check))
    } finally {
      cycleRunning = false
    }
    onUpdate()
  }

  return {
    async start() {
      await runCycle()
      timer = setInterval(runCycle, config.healthIntervalMs)
    },

    stop() {
      clearInterval(timer)
      rechecks.forEach(clearTimeout)
    },

    // A real request failed: stop using the server now, without waiting for the
    // timer. Check again after a second, so one short glitch does not keep a
    // healthy server out of rotation.
    markDown(server, err) {
      if (server.status === 'down') return
      server.consecutiveFailures += 1
      server.responseTimeMs = null
      setStatus(server, 'down', `request failed: ${err.code || err.message}`)
      onUpdate()

      const recheck = setTimeout(async () => {
        rechecks.delete(recheck)
        if (await check(server)) onUpdate()
      }, RECHECK_DELAY_MS)
      rechecks.add(recheck)
    },
  }
}
