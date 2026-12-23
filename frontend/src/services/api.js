async function request(path, options) {
  const response = await fetch(path, options)
  if (!response.ok) {
    throw new Error(`Request failed with status ${response.status}`)
  }
  return response
}

export async function getServerInfo() {
  const response = await request('/api/info')
  return {
    data: await response.json(),
    servedBy: response.headers.get('X-Served-By'),
    cache: response.headers.get('X-Cache'),
  }
}

export async function getLbStatus() {
  const response = await request('/lb/status')
  return response.json()
}

export async function getLbStats() {
  const response = await request('/lb/stats')
  return response.json()
}

export async function getRecentRequests(limit = 50) {
  const response = await request(`/lb/requests?limit=${limit}`)
  return response.json()
}

export async function clearCache() {
  const response = await request('/lb/cache/clear', { method: 'POST' })
  return response.json()
}