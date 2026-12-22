import useDashboardSocket from '../hooks/useDashboardSocket'

function Dashboard() {
  const { mode, connected, servers, requests, stats } = useDashboardSocket()

  return (
    <section>
      <h1 className="mb-2 text-3xl font-bold">Dashboard</h1>
      <p className="mb-4 text-slate-300">
        Mode: {mode} | Connected: {connected ? 'yes' : 'no'} | Requests in log:{' '}
        {requests.length}
      </p>
      <pre className="overflow-x-auto rounded-lg bg-slate-800 p-3 text-xs">
        {JSON.stringify({ servers, stats, latestRequest: requests[0] }, null, 2)}
      </pre>
    </section>
  )
}

export default Dashboard