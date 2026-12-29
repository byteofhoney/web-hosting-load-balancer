const SYSTEMS = [
  [/iPhone/, 'iPhone'],
  [/iPad/, 'iPad'],
  [/Android/, 'Android'],
  [/Windows/, 'Windows'],
  [/CrOS/, 'Chromebook'],
  [/Macintosh/, 'Mac'],
  [/Linux/, 'Linux'],
]

// Order matters: Edge and Opera also call themselves Chrome, and Chrome also
// calls itself Safari.
const BROWSERS = [
  [/Edg/, 'Edge'],
  [/OPR/, 'Opera'],
  [/SamsungBrowser/, 'Samsung Internet'],
  [/Firefox|FxiOS/, 'Firefox'],
  [/Chrome|CriOS/, 'Chrome'],
  [/Safari/, 'Safari'],
]

// Turns the browser's User-Agent header into a short name such as
// "Chrome on Android". Returns null if it is not recognised.
export function deviceName(userAgent = '') {
  const find = (list) => list.find(([pattern]) => pattern.test(userAgent))?.[1]
  const system = find(SYSTEMS)
  const browser = find(BROWSERS)
  return browser && system ? `${browser} on ${system}` : system || browser || null
}
