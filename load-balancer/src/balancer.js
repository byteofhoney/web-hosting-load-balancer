// Round robin: servers take turns, and a server that is down loses its turn.
export function createBalancer(servers) {
  let nextIndex = 0

  return {
    // `skip` holds servers already tried for this request.
    next(skip = new Set()) {
      for (let i = 0; i < servers.length; i++) {
        const index = (nextIndex + i) % servers.length
        const server = servers[index]
        if (server.status === 'up' && !skip.has(server)) {
          nextIndex = (index + 1) % servers.length
          return server
        }
      }
      return null
    },
  }
}
