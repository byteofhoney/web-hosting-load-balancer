import crypto from 'node:crypto'
import fs from 'node:fs'
import path from 'node:path'
import express from 'express'

// Express builds its default ETag from the file size and modification time.
// Two laptops that each ran "npm run build" have different modification times,
// so the same file would get a different ETag on each server and a browser
// would download it again instead of getting 304. Hashing the content gives
// the same ETag on both servers.
function createEtagLookup() {
  const known = new Map()
  return (filePath, stat) => {
    const version = `${stat.size}-${stat.mtimeMs}`
    const saved = known.get(filePath)
    if (saved?.version === version) return saved.etag

    const hash = crypto.createHash('sha1').update(fs.readFileSync(filePath)).digest('base64url')
    const etag = `"${hash}"`
    known.set(filePath, { version, etag })
    return etag
  }
}

export function staticFiles({ staticDir, cacheMaxAgeSeconds }) {
  const router = express.Router()
  const indexPath = path.join(staticDir, 'index.html')
  const etagFor = createEtagLookup()

  const setHeaders = (res, filePath, stat) => {
    res.set('ETag', etagFor(filePath, stat))
    res.set(
      'Cache-Control',
      path.basename(filePath) === 'index.html'
        ? 'no-cache'
        : `public, max-age=${cacheMaxAgeSeconds}`,
    )
  }

  router.use(
    express.static(staticDir, { cacheControl: false, lastModified: false, setHeaders }),
  )

  // Nothing matched. A missing file must be a real 404. If it returned
  // index.html, the browser would try to run HTML as JavaScript (blank page).
  // Any other path is a React Router page, so it gets index.html.
  router.use((req, res) => {
    if (req.method !== 'GET' && req.method !== 'HEAD') {
      return res.status(404).set('Cache-Control', 'no-store').json({ error: 'Not found' })
    }
    if (path.extname(req.path) !== '' || /^\/(assets|images)\//.test(req.path)) {
      return res.status(404).set('Cache-Control', 'no-store').type('text').send('File not found')
    }
    setHeaders(res, indexPath, fs.statSync(indexPath))
    res.sendFile(indexPath, { cacheControl: false, lastModified: false })
  })

  return router
}
