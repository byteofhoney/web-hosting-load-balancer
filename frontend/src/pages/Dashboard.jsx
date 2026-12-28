import { useState } from 'react'
import useDashboardSocket from '../hooks/useDashboardSocket'
import ConnectionBadge from '../components/dashboard/ConnectionBadge'
import ClearCacheButton from '../components/dashboard/ClearCacheButton'
import DownAlert from '../components/dashboard/DownAlert'
import StatsRow from '../components/dashboard/StatsRow'
import ServerStatusPanel from '../components/dashboard/ServerStatusPanel'
import DistributionBar from '../components/dashboard/DistributionBar'
import LogControls from '../components/dashboard/LogControls'
import RequestLogTable from '../components/dashboard/RequestLogTable'
import useDocumentTitle from '../hooks/useDocumentTitle'
function Dashboard() {
  useDocumentTitle('Dashboard')
  const { mode, connected, servers, requests, stats, clearRequests } =
    useDashboardSocket()

  const [paused, setPaused] = useState(false)
  const [frozen, setFrozen] = useState([])
  const [typeFilter, setTypeFilter] = useState('all')
  const [cacheFilter, setCacheFilter] = useState('all')

  function togglePause() {
    if (!paused) setFrozen(requests)
    setPaused(!paused)
  }

  function handleClear() {
    clearRequests()
    setFrozen([])
  }

  const source = paused ? frozen : requests
  const visible = source.filter(
    (req) =>
      (typeFilter === 'all' || req.type === typeFilter) &&
      (cacheFilter === 'all' || req.cache === cacheFilter),
  )

  return (
    <section className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-3xl font-bold">Dashboard</h1>
        <div className="flex flex-wrap items-center gap-3">
          <ClearCacheButton disabled={mode === 'mock'} />
          <ConnectionBadge mode={mode} connected={connected} />
        </div>
      </div>

      <DownAlert servers={servers} />
      {mode === 'live' && !connected && (
        <div className="rounded-lg border border-amber-500/40 bg-amber-500/10 px-4 py-3 text-amber-200">
          Cannot reach the load balancer. Check that it is running. This page
          will reconnect by itself.
        </div>
      )}
      
      <StatsRow stats={stats} />
      <ServerStatusPanel servers={servers} />
      <DistributionBar stats={stats} />

      <div className="space-y-3">
        <h2 className="text-xl font-semibold">Live request log</h2>
        <LogControls
          paused={paused}
          onTogglePause={togglePause}
          onClear={handleClear}
          typeFilter={typeFilter}
          onTypeChange={setTypeFilter}
          cacheFilter={cacheFilter}
          onCacheChange={setCacheFilter}
          shown={visible.length}
        />
        <RequestLogTable requests={visible} />
      </div>
    </section>
  )
}

export default Dashboard