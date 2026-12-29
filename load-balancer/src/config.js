import path from 'node:path'
import { fileURLToPath } from 'node:url'

// The load-balancer/ folder. UPLOAD_DIR is relative to it.
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const MB = 1024 * 1024

function integer(env, name, fallback) {
  const raw = env[name]
  if (raw === undefined || raw === '') return fallback
  const value = Number(raw)
  if (!Number.isInteger(value) || value < 0) {
    throw new Error(`${name} must be a whole number, got "${raw}"`)
  }
  return value
}

function serverUrl(env, name, fallback) {
  const raw = (env[name] || fallback).trim()
  let url
  try {
    url = new URL(raw)
  } catch {
    throw new Error(`${name} is not a valid URL: "${raw}". Example: http://192.168.43.11:3001`)
  }
  if (url.protocol !== 'http:') throw new Error(`${name} must start with http://, got "${raw}"`)
  return url.origin
}

export function loadConfig(env = process.env) {
  return {
    port: integer(env, 'PORT', 8080),
    servers: [
      { id: 'server-a', name: 'Server A', url: serverUrl(env, 'SERVER_A_URL', 'http://127.0.0.1:3001') },
      { id: 'server-b', name: 'Server B', url: serverUrl(env, 'SERVER_B_URL', 'http://127.0.0.1:3002') },
    ],
    healthIntervalMs: integer(env, 'HEALTH_INTERVAL_MS', 5000),
    healthTimeoutMs: integer(env, 'HEALTH_TIMEOUT_MS', 2000),
    healthFailThreshold: integer(env, 'HEALTH_FAIL_THRESHOLD', 2),
    proxyTimeoutMs: integer(env, 'PROXY_TIMEOUT_MS', 4000),
    cacheTtlSeconds: integer(env, 'CACHE_TTL_SECONDS', 30),
    cacheMaxEntries: integer(env, 'CACHE_MAX_ENTRIES', 100),
    cacheMaxEntryBytes: integer(env, 'CACHE_MAX_ENTRY_BYTES', 2 * 1024 * 1024),
    logEventsPerSecond: integer(env, 'LOG_EVENTS_PER_SECOND', 100),
    uploadDir: path.resolve(ROOT, env.UPLOAD_DIR || 'uploads'),
    maxFileBytes: integer(env, 'MAX_FILE_MB', 50) * MB,
    maxStorageBytes: integer(env, 'MAX_STORAGE_MB', 5120) * MB,
  }
}
