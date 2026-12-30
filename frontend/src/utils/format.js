export function formatTime(iso) {
  if (!iso) return '-'
  return new Date(iso).toLocaleTimeString([], { hour12: false })
}

export function formatPercent(value) {
  return `${Math.round(value * 100)}%`
}

export function formatMs(ms) {
  return ms === null || ms === undefined ? '-' : `${ms} ms`
}

export function formatBytes(bytes) {
  if (bytes < 1024) return `${bytes} B`
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`
  return `${(bytes / 1024 / 1024).toFixed(1)} MB`
}

export function formatDateTime(iso) {
  return iso ? new Date(iso).toLocaleString([], { hour12: false }) : '-'
}