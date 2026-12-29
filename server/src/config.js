import path from 'node:path'
import { fileURLToPath } from 'node:url'

// The server/ folder. STATIC_DIR is relative to it, wherever the command is run from.
const SERVER_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')

function integer(env, name, fallback) {
  const raw = env[name]
  if (raw === undefined || raw === '') return fallback
  const value = Number(raw)
  if (!Number.isInteger(value) || value < 0) {
    throw new Error(`${name} must be a whole number, got "${raw}"`)
  }
  return value
}

export function loadConfig(env = process.env) {
  const serverId = env.SERVER_ID || 'server-a'

  return {
    port: integer(env, 'PORT', 3001),
    serverId,
    serverName: env.SERVER_NAME || 'Server A',
    staticDir: path.resolve(SERVER_ROOT, env.STATIC_DIR || '../frontend/dist'),
    cacheMaxAgeSeconds: integer(env, 'CACHE_MAX_AGE_SECONDS', 60),
    // Each server has its own folder, also when both run on one laptop.
    uploadDir: path.resolve(SERVER_ROOT, env.UPLOAD_DIR || `uploads/${serverId}`),
    maxFileBytes: integer(env, 'MAX_FILE_MB', 50) * 1024 * 1024,
    logRequests: env.LOG_REQUESTS !== 'false',
  }
}
