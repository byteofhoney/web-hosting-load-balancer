// Labels every response with the server that produced it.
export function servedBy(serverId) {
  return (req, res, next) => {
    res.set('X-Served-By', serverId)
    next()
  }
}
