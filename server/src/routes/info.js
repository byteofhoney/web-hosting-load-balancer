import os from 'node:os'
import { Router } from 'express'

export function infoRoute({ serverId, serverName, port }) {
  const router = Router()

  router.use('/api', (req, res, next) => {
    res.set('Cache-Control', 'no-store')
    next()
  })

  router.get('/api/info', (req, res) => {
    res.json({
      server: serverId,
      name: serverName,
      port,
      hostname: os.hostname(),
      time: new Date().toISOString(),
    })
  })

  // Unknown API paths answer with JSON, never with index.html.
  router.use('/api', (req, res) => {
    res.status(404).json({ error: 'Not found' })
  })

  return router
}
