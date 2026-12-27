const MAX_RECENT = 100

// Counters plus the most recent requests, newest first.
export function createStats({ servers, cache }) {
  const startedAt = Date.now()
  const recent = []
  const totals = { total: 0, hits: 0, misses: 0, bypassed: 0 }

  return {
    // Adds an id to the finished request, counts it and returns the log item.
    record(details) {
      totals.total += 1
      if (details.cache === 'HIT') totals.hits += 1
      else if (details.cache === 'MISS') totals.misses += 1
      else totals.bypassed += 1

      const server = servers.find((s) => s.id === details.server)
      if (server) server.requestsHandled += 1

      const item = { id: `req_${String(totals.total).padStart(6, '0')}`, ...details }
      recent.unshift(item)
      if (recent.length > MAX_RECENT) recent.pop()
      return item
    },

    recent(limit = 50) {
      return recent.slice(0, limit)
    },

    summary() {
      const cacheable = totals.hits + totals.misses
      return {
        totalRequests: totals.total,
        cacheHits: totals.hits,
        cacheMisses: totals.misses,
        bypassed: totals.bypassed,
        cacheHitRate: cacheable ? totals.hits / cacheable : 0,
        perServer: Object.fromEntries(servers.map((s) => [s.id, s.requestsHandled])),
        cacheEntries: cache.size,
        uptimeSeconds: Math.floor((Date.now() - startedAt) / 1000),
      }
    },
  }
}
