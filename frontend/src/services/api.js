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

export async function getFiles() {
  const response = await request('/api/files')
  return response.json()
}

export const downloadUrl = (id) => `/api/files/${id}/download`

export const viewUrl = (id) => `/api/files/${id}/view`

// fetch cannot report upload progress, so this uses XMLHttpRequest.
// The file itself is the request body, and its name goes in the address.
export function uploadFile(file, onProgress) {
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest()
    xhr.open('POST', `/api/files?name=${encodeURIComponent(file.name)}`)
    xhr.setRequestHeader('Content-Type', 'application/octet-stream')

    xhr.upload.onprogress = (event) => {
      if (event.lengthComputable && onProgress) {
        onProgress(event.loaded / event.total)
      }
    }

    xhr.onload = () => {
      let body = null
      try {
        body = JSON.parse(xhr.responseText)
      } catch {
        body = null
      }
      if (xhr.status >= 200 && xhr.status < 300) {
        resolve(body?.file)
      } else {
        reject(new Error(body?.error || `Upload failed (status ${xhr.status})`))
      }
    }

    xhr.onerror = () => reject(new Error('Could not reach the load balancer'))
    xhr.send(file)
  })
}