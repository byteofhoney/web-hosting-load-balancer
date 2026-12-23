import { useEffect, useState } from 'react'
import { socket, USE_MOCK } from '../services/socket'
import { MAX_LOG_ITEMS } from '../utils/constants'

function useDashboardSocket() {
  const [connected, setConnected] = useState(socket.connected)
  const [servers, setServers] = useState([])
  const [requests, setRequests] = useState([])
  const [stats, setStats] = useState(null)

  useEffect(() => {
    const onConnect = () => setConnected(true)
    const onDisconnect = () => setConnected(false)
    const onSnapshot = (data) => {
      setServers(data.servers)
      setRequests(data.requests)
      setStats(data.stats)
    }
    const onRequest = (item) =>
      setRequests((prev) => [item, ...prev].slice(0, MAX_LOG_ITEMS))
    const onStatus = (data) => setServers(data.servers)
    const onStats = (data) => setStats(data)

    socket.on('connect', onConnect)
    socket.on('disconnect', onDisconnect)
    socket.on('snapshot', onSnapshot)
    socket.on('request:log', onRequest)
    socket.on('servers:status', onStatus)
    socket.on('stats:update', onStats)

    socket.connect()

    return () => {
      socket.off('connect', onConnect)
      socket.off('disconnect', onDisconnect)
      socket.off('snapshot', onSnapshot)
      socket.off('request:log', onRequest)
      socket.off('servers:status', onStatus)
      socket.off('stats:update', onStats)
      socket.disconnect()
    }
  }, [])

  const clearRequests = () => setRequests([])

  return {
    mode: USE_MOCK ? 'mock' : 'live',
    connected,
    servers,
    requests,
    stats,
    clearRequests,
  }
}

export default useDashboardSocket