const STATS_INTERVAL_MS = 2000

export function serversPayload(servers) {
  return {
    servers: servers.map((s) => ({ ...s })),
    updatedAt: new Date().toISOString(),
  }
}

// Everything the dashboard receives over Socket.IO. Shapes: docs/CONTRACT.md
export function createEvents({ io, servers, stats, logEventsPerSecond }) {
  let sentThisSecond = 0

  io.on('connection', (socket) => {
    socket.emit('snapshot', {
      servers: serversPayload(servers).servers,
      requests: stats.recent(50),
      stats: stats.summary(),
    })
  })

  const statsTimer = setInterval(() => io.emit('stats:update', stats.summary()), STATS_INTERVAL_MS)
  const secondTimer = setInterval(() => {
    sentThisSecond = 0
  }, 1000)

  return {
    // A browser cannot draw thousands of table rows per second, so rows above
    // the limit are not sent. They are still counted in the statistics.
    requestFinished(item) {
      if (sentThisSecond >= logEventsPerSecond) return
      sentThisSecond += 1
      io.emit('request:log', item)
    },

    serversChanged() {
      io.emit('servers:status', serversPayload(servers))
    },

    stop() {
      clearInterval(statsTimer)
      clearInterval(secondTimer)
    },
  }
}
