import CacheBadge from './CacheBadge'
import ServerBadge from './ServerBadge'
import { formatTime } from '../../utils/format'

function statusClass(status) {
  if (status >= 500) return 'font-semibold text-red-300'
  if (status >= 400) return 'text-amber-300'
  return 'text-slate-200'
}

function RequestLogTable({ requests }) {
  if (requests.length === 0) {
    return (
      <div className="rounded-lg border border-slate-700 bg-slate-800 p-6 text-center text-slate-400">
        Waiting for requests...
      </div>
    )
  }

  return (
    <div className="max-h-[28rem] overflow-auto rounded-lg border border-slate-700">
      <table className="w-full min-w-[40rem] text-left text-sm">
        <thead className="sticky top-0 bg-slate-800 text-slate-400">
          <tr>
            <th className="px-3 py-2 font-medium">Time</th>
            <th className="px-3 py-2 font-medium">Method</th>
            <th className="px-3 py-2 font-medium">Path</th>
            <th className="px-3 py-2 font-medium">Type</th>
            <th className="px-3 py-2 font-medium">Handled by</th>
            <th className="px-3 py-2 font-medium">Cache</th>
            <th className="px-3 py-2 font-medium">Status</th>
            <th className="px-3 py-2 font-medium">Duration</th>
          </tr>
        </thead>
        <tbody>
          {requests.map((req) => (
            <tr
              key={req.id}
              className={`border-t border-slate-700 ${
                req.status >= 500 ? 'bg-red-500/10' : ''
              }`}
            >
              <td className="whitespace-nowrap px-3 py-2">
                {formatTime(req.timestamp)}
              </td>
              <td className="px-3 py-2">{req.method}</td>
              <td className="px-3 py-2 font-mono text-xs">{req.path}</td>
              <td className="px-3 py-2">{req.type}</td>
              <td className="px-3 py-2">
                <ServerBadge request={req} />
              </td>
              <td className="px-3 py-2">
                <CacheBadge value={req.cache} />
              </td>
              <td className={`px-3 py-2 ${statusClass(req.status)}`}>
                {req.status}
              </td>
              <td className="whitespace-nowrap px-3 py-2">{req.durationMs} ms</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

export default RequestLogTable