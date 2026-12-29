// Watches one request until it ends and then reports it for the log and the
// statistics. The caller fills in `result` along the way. `browserLeft` is a
// signal that fires if the browser disconnects before the reply is complete.
export function trackRequest(req, res, type, onFinished) {
  const started = performance.now()
  const result = { server: null, cache: 'BYPASS', cachedFrom: null, sizeBytes: 0 }
  const clientIp = (req.socket.remoteAddress || '').replace(/^::ffff:/, '')
  const left = new AbortController()

  res.on('error', () => {})
  res.on('close', () => {
    const complete = res.writableFinished
    if (!complete) left.abort()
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

  return { result, clientIp, browserLeft: left.signal }
}
