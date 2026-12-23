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