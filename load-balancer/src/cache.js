const STATIC_FILE = /\.(js|css|png|jpe?g|svg|ico|woff2)$/i

export function isStaticPath(pathname) {
  if (pathname.startsWith('/api/') || pathname.startsWith('/lb/')) return false
  return (
    pathname.startsWith('/assets/') ||
    pathname.startsWith('/images/') ||
    STATIC_FILE.test(pathname)
  )
}

// In-memory cache with a time limit (TTL), a maximum number of entries and a
// maximum entry size. A Map remembers insertion order, so its first key is
// always the oldest entry.
export function createCache({ ttlSeconds, maxEntries, maxEntryBytes }) {
  const entries = new Map()

  function removeExpired() {
    const now = Date.now()
    for (const [key, entry] of entries) {
      if (entry.expiresAt <= now) entries.delete(key)
    }
  }

  return {
    maxEntryBytes,

    get(key) {
      const entry = entries.get(key)
      if (!entry) return null
      if (entry.expiresAt <= Date.now()) {
        entries.delete(key)
        return null
      }
      return entry
    },

    set(key, { headers, body, serverId }) {
      if (body.length > maxEntryBytes || maxEntries === 0 || ttlSeconds === 0) return
      entries.delete(key)
      if (entries.size >= maxEntries) entries.delete(entries.keys().next().value)
      entries.set(key, { headers, body, serverId, expiresAt: Date.now() + ttlSeconds * 1000 })
    },

    clear() {
      removeExpired()
      const cleared = entries.size
      entries.clear()
      return cleared
    },

    get size() {
      removeExpired()
      return entries.size
    },
  }
}
