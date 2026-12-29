import express from 'express'
import { requestLogger } from './middleware/requestLogger.js'
import { servedBy } from './middleware/servedBy.js'
import { staticFiles } from './middleware/staticFiles.js'
import { filesRoute } from './routes/files.js'
import { healthRoute } from './routes/health.js'
import { infoRoute } from './routes/info.js'

export function createApp(config) {
  const app = express()
  app.disable('x-powered-by')

  app.use(servedBy(config.serverId))
  if (config.logRequests) app.use(requestLogger(config.serverId))
  app.use(healthRoute(config))
  app.use(infoRoute(config))
  app.use(filesRoute(config))
  app.use(staticFiles(config))

  // Last stop for unexpected errors. The four arguments tell Express what it is.
  app.use((err, req, res, next) => {
    if (res.headersSent) return next(err)
    const status = err.status || err.statusCode || 500
    if (status >= 500) console.error(`[${config.serverId}]`, err)
    res.set('Cache-Control', 'no-store')
    res.status(status).json({ error: status >= 500 ? 'Internal server error' : err.message })
  })

  return app
}
