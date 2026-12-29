import crypto from 'node:crypto'
import fs from 'node:fs'
import path from 'node:path'
import { pipeline } from 'node:stream/promises'

const MAX_PREVIEW_BYTES = 10 * 1024 * 1024
const mb = (bytes) => Math.round(bytes / 1024 / 1024)

export class FileError extends Error {
  constructor(status, message) {
    super(message)
    this.status = status
  }
}

// Looks at the first bytes instead of trusting the file name, so a web page
// renamed to photo.jpg is never shown as an image.
function imageType(start) {
  const text = start.toString('latin1')
  if (text.startsWith('\xff\xd8\xff')) return 'image/jpeg'
  if (text.startsWith('\x89PNG\r\n\x1a\n')) return 'image/png'
  if (text.startsWith('GIF87a') || text.startsWith('GIF89a')) return 'image/gif'
  if (text.startsWith('RIFF') && text.slice(8, 12) === 'WEBP') return 'image/webp'
  return null
}

// Removes folders, control characters and invisible characters that can
// disguise a file extension.
function cleanName(name) {
  const cleaned = String(name || '')
    .split(/[\\/]/)
    .pop()
    .replace(/[\p{Cc}\p{Cf}]/gu, '')
    .toWellFormed()
    .trim()
  if (cleaned.length <= 150) return cleaned || 'file'
  const extension = path.extname(cleaned).slice(0, 20)
  return cleaned.slice(0, 150 - extension.length).toWellFormed() + extension
}

// The uploaded files on this laptop's disk.
//   uploads/files/<hash>   the content, named after its SHA-256 hash
//   uploads/info/<id>.json name, size, upload time and source
// Both survive a restart.
export function createFileStore({ uploadDir, maxFileBytes, maxStorageBytes }) {
  const filesDir = path.join(uploadDir, 'files')
  const infoDir = path.join(uploadDir, 'info')
  const tempDir = path.join(uploadDir, 'temp')
  fs.rmSync(tempDir, { recursive: true, force: true }) // unfinished uploads
  for (const dir of [filesDir, infoDir, tempDir]) fs.mkdirSync(dir, { recursive: true })

  const files = new Map() // id -> file info
  const sizes = new Map() // hash -> bytes on disk
  let arriving = 0 // bytes promised by uploads that are still running

  for (const name of fs.readdirSync(infoDir)) {
    try {
      const file = JSON.parse(fs.readFileSync(path.join(infoDir, name), 'utf8'))
      if (fs.statSync(path.join(filesDir, file.hash)).size !== file.sizeBytes) continue
      files.set(file.id, file)
      sizes.set(file.hash, file.sizeBytes)
    } catch {
      // Damaged or incomplete entry: leave it out.
    }
  }

  const usedBytes = () => [...sizes.values()].reduce((sum, size) => sum + size, 0)

  return {
    get: (id) => files.get(id),
    list: () => [...files.values()].sort((a, b) => b.uploadedAt.localeCompare(a.uploadedAt)),
    hashes: () => [...sizes.keys()],
    size: (hash) => sizes.get(hash),
    read: (hash, range) => fs.createReadStream(path.join(filesDir, hash), range),

    // Throws before any data is read if the file cannot be accepted.
    checkSize(bytes) {
      if (!(bytes > 0)) throw new FileError(400, 'The file is empty')
      if (bytes > maxFileBytes) {
        throw new FileError(413, `The file is larger than ${mb(maxFileBytes)} MB`)
      }
      if (usedBytes() + arriving + bytes > maxStorageBytes) {
        throw new FileError(507, 'The storage for shared files is full')
      }
    },

    // Writes piece by piece, so a 50 MB upload does not need 50 MB of memory.
    async save(stream, { name, bytes, source }) {
      this.checkSize(bytes)
      arriving += bytes
      const id = crypto.randomUUID()
      const temp = path.join(tempDir, id)
      const sha256 = crypto.createHash('sha256')
      let start = Buffer.alloc(0)
      try {
        await pipeline(
          stream,
          async function* (chunks) {
            for await (const chunk of chunks) {
              if (start.length < 16) start = Buffer.concat([start, chunk.subarray(0, 16)])
              sha256.update(chunk)
              yield chunk
            }
          },
          fs.createWriteStream(temp),
        )
        const hash = sha256.digest('hex')
        if (sizes.has(hash)) await fs.promises.rm(temp) // same content uploaded before
        else await fs.promises.rename(temp, path.join(filesDir, hash))
        sizes.set(hash, bytes)

        const type = imageType(start)
        const file = {
          id,
          name: cleanName(name),
          sizeBytes: bytes,
          type: type || 'application/octet-stream',
          hasPreview: type !== null && bytes <= MAX_PREVIEW_BYTES,
          uploadedAt: new Date().toISOString(),
          source,
          hash,
        }
        await fs.promises.writeFile(path.join(infoDir, `${id}.json`), JSON.stringify(file))
        files.set(id, file)
        return file
      } finally {
        arriving -= bytes
        await fs.promises.rm(temp, { force: true }).catch(() => {})
      }
    },
  }
}
