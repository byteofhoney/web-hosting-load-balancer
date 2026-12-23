import Badge from '../common/Badge'
import { formatMs, formatTime } from '../../utils/format'

function ServerCard({ server }) {
  const isUp = server.status === 'up'

  return (
    <div
      className={`rounded-lg border p-4 ${
        isUp ? 'border-slate-700 bg-slate-800' : 'border-red-500/50 bg-red-500/10'
      }`}
    >
      <div className="mb-3 flex items-center justify-between">
        <h2 className="text-lg font-semibold">{server.name}</h2>
        <Badge tone={isUp ? 'green' : 'red'}>{isUp ? 'UP' : 'DOWN'}</Badge>
      </div>
      <dl className="space-y-1 text-sm">
        <div className="flex justify-between gap-4">
          <dt className="text-slate-400">URL</dt>
          <dd className="truncate">{server.url}</dd>
        </div>
        <div className="flex justify-between gap-4">
          <dt className="text-slate-400">Response time</dt>
          <dd>{formatMs(server.responseTimeMs)}</dd>
        </div>
        <div className="flex justify-between gap-4">
          <dt className="text-slate-400">Last check</dt>
          <dd>{formatTime(server.lastCheckedAt)}</dd>
        </div>
        <div className="flex justify-between gap-4">
          <dt className="text-slate-400">Requests handled</dt>
          <dd>{server.requestsHandled}</dd>
        </div>
      </dl>
    </div>
  )
}

export default ServerCard