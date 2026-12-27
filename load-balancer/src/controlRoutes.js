import { serversPayload } from './events.js'

function sendJson(res, status, body, headers = {}) {
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store',
    ...headers,
  })
  res.end(JSON.stringify(body))
}

// The /lb/* endpoints. They are answered here and never reach a web server.
export function createControlRoutes({ servers, stats, cache }) {
  const routes = {
    '/lb/health': {
      GET: () => ({
        status: 'ok',
        role: 'load-balancer',
        uptimeSeconds: stats.summary().uptimeSeconds,
      }),
    },
    '/lb/status': { GET: () => serversPayload(servers) },
    '/lb/stats': { GET: () => stats.summary() },
    '/lb/requests': {
      GET: (query) => {
        const limit = Number.parseInt(query.get('limit') ?? '50', 10)
        if (!(limit >= 1)) return { error: 'limit must be a number from 1 to 100' }
        return { requests: stats.recent(Math.min(limit, 100)) }
      },
    },
    '/lb/cache/clear': { POST: () => ({ cleared: cache.clear() }) },
  }

  return (req, res) => {
    req.resume() // these endpoints do not use a request body
    const [pathname, query = ''] = req.url.split('?')
    const route = routes[pathname]
    if (!route) return sendJson(res, 404, { error: 'Not found' })

    const handler = route[req.method]
    if (!handler) {
      return sendJson(res, 405, { error: 'Method not allowed' }, { Allow: Object.keys(route).join(', ') })
    }
    const body = handler(new URLSearchParams(query))
    sendJson(res, body.error ? 400 : 200, body)
  }
}
