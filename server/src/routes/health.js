import { Router } from 'express'

export function healthRoute({ serverId }) {
  const router = Router()
  router.get('/health', (req, res) => {
    res.set('Cache-Control', 'no-store')
    res.json({
      status: 'ok',
      server: serverId,
      uptimeSeconds: Math.floor(process.uptime()),
    })
  })
  return router
}
