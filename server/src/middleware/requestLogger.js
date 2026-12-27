// One console line per finished request. Health checks are left out: they
// arrive every 5 seconds and would hide the real traffic.
export function requestLogger(serverId) {
  return (req, res, next) => {
    if (req.path !== '/health') {
      res.on('finish', () => {
        console.log(`[${serverId}] ${req.method} ${req.originalUrl} ${res.statusCode}`)
      })
    }
    next()
  }
}
