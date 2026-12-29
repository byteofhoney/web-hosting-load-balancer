import fs from 'node:fs'
import path from 'node:path'
import { createApp } from './app.js'
import { loadConfig } from './config.js'

const config = loadConfig()

if (!fs.existsSync(path.join(config.staticDir, 'index.html'))) {
  console.error(`[${config.serverId}] No built website in ${config.staticDir}`)
  console.error('Build it first: cd frontend, npm ci, npm run build')
  process.exit(1)
}

const server = createApp(config).listen(config.port, '0.0.0.0', () => {
  console.log(`[${config.serverId}] ${config.serverName} is listening on port ${config.port}`)
  console.log(`[${config.serverId}] Serving ${config.staticDir}`)
})

// The load balancer reuses its connections. Keep idle ones open longer than the
// 5 second default so they are not closed just as it sends the next request.
server.keepAliveTimeout = 65_000
server.headersTimeout = 66_000
server.requestTimeout = 30 * 60_000 // copying a large file over slow Wi-Fi takes time

server.on('error', (err) => {
  if (err.code === 'EADDRINUSE') {
    console.error(`[${config.serverId}] Port ${config.port} is already in use. Stop the other program first.`)
  } else {
    console.error(`[${config.serverId}] ${err.message}`)
  }
  process.exit(1)
})

for (const signal of ['SIGINT', 'SIGTERM']) {
  process.on(signal, () => {
    console.log(`[${config.serverId}] Stopping`)
    process.exit(0)
  })
}
