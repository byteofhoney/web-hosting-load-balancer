import crypto from 'node:crypto'
import fs from 'node:fs'
import path from 'node:path'
import { pipeline } from 'node:stream/promises'
import { Router } from 'express'

// Copies of the files that users uploaded. Only the load balancer uses these
// routes: it sends every upload here and fetches it again for downloads.
//
// A file is stored under the SHA-256 hash of its content. A damaged or altered
// copy has another hash, so it is refused.
const HASH = /^[a-f0-9]{64}$/

export function filesRoute({ uploadDir, maxFileBytes }) {
  const router = Router()
  const filesDir = path.join(uploadDir, 'files')
  const tempDir = path.join(uploadDir, 'temp')
  fs.rmSync(tempDir, { recursive: true, force: true }) // unfinished copies
  fs.mkdirSync(tempDir, { recursive: true })
  fs.mkdirSync(filesDir, { recursive: true })

  router.use('/internal/files', (req, res, next) => {
    res.set('Cache-Control', 'no-store')
    next()
  })

  router.get('/internal/files', (req, res) => {
    res.json({ files: fs.readdirSync(filesDir).filter((name) => HASH.test(name)) })
  })

  router.param('hash', (req, res, next, hash) => {
    if (HASH.test(hash)) next()
    else res.status(400).json({ error: 'Not a valid file hash' })
  })

  router.get('/internal/files/:hash', (req, res, next) => {
    res.type('application/octet-stream')
    res.sendFile(
      req.params.hash,
      { root: filesDir, cacheControl: false, etag: false, lastModified: false },
      (err) => {
        if (!err || res.headersSent) return
        if (err.status === 404) res.status(404).json({ error: 'File not found' })
        else next(err)
      },
    )
  })

  router.put('/internal/files/:hash', async (req, res, next) => {
    const { hash } = req.params
    const target = path.join(filesDir, hash)
    if (fs.existsSync(target)) {
      req.resume()
      return res.json({ stored: hash })
    }
    if (!(Number(req.headers['content-length']) <= maxFileBytes)) {
      req.resume()
      return res.status(413).json({ error: 'File is too large' })
    }

    const temp = path.join(tempDir, crypto.randomUUID())
    const sha256 = crypto.createHash('sha256')
    try {
      await pipeline(
        req,
        async function* (chunks) {
          for await (const chunk of chunks) {
            sha256.update(chunk)
            yield chunk
          }
        },
        fs.createWriteStream(temp),
      )
      if (sha256.digest('hex') !== hash) {
        await fs.promises.rm(temp, { force: true })
        return res.status(422).json({ error: 'Content does not match the hash' })
      }
      await fs.promises.rename(temp, target)
      res.status(201).json({ stored: hash })
    } catch (err) {
      await fs.promises.rm(temp, { force: true }).catch(() => {})
      if (!req.destroyed) next(err)
    }
  })

  return router
}
