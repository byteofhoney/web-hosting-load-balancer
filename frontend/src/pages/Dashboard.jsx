import useDashboardSocket from '../hooks/useDashboardSocket'
import ConnectionBadge from '../components/dashboard/ConnectionBadge'
import DownAlert from '../components/dashboard/DownAlert'
import StatsRow from '../components/dashboard/StatsRow'
import ServerStatusPanel from '../components/dashboard/ServerStatusPanel'

function Dashboard() {
  const { mode, connected, servers, stats } = useDashboardSocket()

  return (
    <section className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h1 className="text-3xl font-bold">Dashboard</h1>
        <ConnectionBadge mode={mode} connected={connected} />
      </div>
      <DownAlert servers={servers} />
      <StatsRow stats={stats} />
      <ServerStatusPanel servers={servers} />
    </section>
  )
}

export default Dashboard