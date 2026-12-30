import { useCallback, useEffect, useState } from 'react'
import { getFiles } from '../services/api'

const POLL_MS = 3000

function useFiles() {
  const [data, setData] = useState({ files: [], hosts: [], maxFileBytes: 0 })
  const [status, setStatus] = useState('loading')

  const refresh = useCallback(async () => {
    try {
      const result = await getFiles()
      setData(result)
      setStatus('ok')
    } catch {
      setStatus('error')
    }
  }, [])

  useEffect(() => {
    refresh()
    const timer = setInterval(refresh, POLL_MS)
    return () => clearInterval(timer)
  }, [refresh])

  return { ...data, status, refresh }
}

export default useFiles