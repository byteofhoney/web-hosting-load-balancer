import { SERVER_NAMES } from '../../utils/constants'
import { formatPercent } from '../../utils/format'

const COLORS = {
  'server-a': 'bg-sky-500',
  'server-b': 'bg-violet-500',
  'lb-cache': 'bg-emerald-500',
}

function DistributionBar({ stats }) {
  const perServer = stats?.perServer ?? {}

  const segments = [
    ...Object.keys(SERVER_NAMES).map((id) => ({
      id,
      label: SERVER_NAMES[id],
      count: perServer[id] ?? 0,
    })),
    { id: 'lb-cache', label: 'LB cache', count: stats?.cacheHits ?? 0 },
  ]

  const total = segments.reduce((sum, s) => sum + s.count, 0)

  return (
    <div className="rounded-lg border border-slate-700 bg-slate-800 p-4">
      <h2 className="mb-3 text-lg font-semibold">Who answered the requests</h2>

      {total === 0 ? (
        <p className="text-sm text-slate-400">No requests yet.</p>
      ) : (
        <>
          <div className="flex h-4 overflow-hidden rounded-full bg-slate-700">
            {segments.map((s) => (
              <div
                key={s.id}
                className={COLORS[s.id]}
                style={{ width: `${(s.count / total) * 100}%` }}
              />
            ))}
          </div>
          <ul className="mt-3 flex flex-wrap gap-x-6 gap-y-1 text-sm">
            {segments.map((s) => (
              <li key={s.id} className="flex items-center gap-2">
                <span className={`inline-block h-3 w-3 rounded-full ${COLORS[s.id]}`} />
                <span>
                  {s.label}: {s.count} ({formatPercent(s.count / total)})
                </span>
              </li>
            ))}
          </ul>
        </>
      )}
    </div>
  )
}

export default DistributionBar