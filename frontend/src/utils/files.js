export const PREVIEW_MAX_BYTES = 1024 * 1024

export function fileExtension(name) {
  const dot = name.lastIndexOf('.')
  return dot > 0 ? name.slice(dot + 1, dot + 6).toUpperCase() : 'FILE'
}

export function isHtmlFile(name) {
  const lower = name.toLowerCase()
  return lower.endsWith('.html') || lower.endsWith('.htm')
}