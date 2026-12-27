import os from 'node:os'
import { createLoadBalancer } from './app.js'
import { loadConfig } from './config.js'

function lanAddresses() {
  return Object.values(os.networkInterfaces())
    .flat()
    .filter((address) => address.family === 'IPv4' && !address.internal)
    .map((address) => address.address)
}

try {
  const config = loadConfig()
  const loadBalancer = createLoadBalancer(config)

  for (const signal of ['SIGINT', 'SIGTERM']) {
    process.on(signal, () => {
      console.log('[lb] Stopping')
      process.exit(0)
    })
  }

  const port = await loadBalancer.start()
  console.log(`[lb] Load balancer is listening on port ${port}`)
  for (const server of loadBalancer.servers) {
    console.log(`[lb]   ${server.name}: ${server.url} (${server.status})`)
  }
  console.log('[lb] Open the website from any device on this network:')
  for (const address of ['localhost', ...lanAddresses()]) {
    console.log(`[lb]   http://${address}:${port}    dashboard: http://${address}:${port}/dashboard`)
  }
} catch (err) {
  if (err.code === 'EADDRINUSE') {
    console.error(`[lb] Port ${err.port} is already in use. Stop the other program first.`)
  } else {
    console.error(`[lb] ${err.message}`)
  }
  process.exit(1)
}
