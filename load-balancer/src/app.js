import http from 'node:http'
import { Server } from 'socket.io'
import { createBalancer } from './balancer.js'
import { createCache } from './cache.js'
import { createControlRoutes } from './controlRoutes.js'
import { createEvents } from './events.js'
import { createHealthChecker } from './healthChecker.js'
import { createProxy } from './proxy.js'
import { createStats } from './stats.js'

// Builds every part and connects them. index.js runs it; the tests do too.
export function createLoadBalancer(config, { log = console.log } = {}) {
  const servers = config.servers.map((server) => ({
    ...server,
    status: 'down', // until the first health check says otherwise
    lastCheckedAt: null,
    responseTimeMs: null,
    consecutiveFailures: 0,
    requestsHandled: 0,
  }))

  const cache = createCache({
    ttlSeconds: config.cacheTtlSeconds,
    maxEntries: config.cacheMaxEntries,
    maxEntryBytes: config.cacheMaxEntryBytes,
  })
  const stats = createStats({ servers, cache })
  const balancer = createBalancer(servers)
  const controlRoutes = createControlRoutes({ servers, stats, cache })

  let proxy
  const httpServer = http.createServer((req, res) => {
    if (req.url === '/lb' || req.url.startsWith('/lb/')) controlRoutes(req, res)
    else proxy(req, res)
  })
  httpServer.keepAliveTimeout = 65_000
  httpServer.headersTimeout = 66_000

  // Socket.IO answers /socket.io/* itself and leaves the rest to the handler above.
  const io = new Server(httpServer, { serveClient: false })
  const events = createEvents({
    io,
    servers,
    stats,
    logEventsPerSecond: config.logEventsPerSecond,
  })
  const health = createHealthChecker({ servers, config, log, onUpdate: events.serversChanged })
  proxy = createProxy({
    config,
    balancer,
    health,
    cache,
    onFinished: (details) => events.requestFinished(stats.record(details)),
  })

  return {
    httpServer,
    servers,

    async start() {
      await health.start() // know who is up before accepting the first browser
      await new Promise((resolve, reject) => {
        httpServer.once('error', reject)
        httpServer.listen(config.port, '0.0.0.0', resolve)
      })
      return httpServer.address().port
    },

    async stop() {
      health.stop()
      events.stop()
      httpServer.closeAllConnections()
      await io.close()
    },
  }
}
