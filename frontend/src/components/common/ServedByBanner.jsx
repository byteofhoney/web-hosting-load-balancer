import { useCallback, useEffect, useState } from 'react'
import { getServerInfo } from '../../services/api'
import { SERVER_NAMES } from '../../utils/constants'
import { formatTime } from '../../utils/format'
import Badge from './Badge'

function ServedByBanner() {
  const [state, setState] = useState({ status: 'loading' })

  const load = useCallback(async () => {
    try {
      const result = await getServerInfo()
      setState({ status: 'ok', ...result })
    } catch {
      setState({ status: 'error' })
    }
  }, [])

  useEffect(() => {
    load()
  }, [load])

  function askAgain() {
    setState({ status: 'loading' })
    load()
  }

  return (
    <div className="rounded-lg border border-slate-700 bg-slate-800 p-5">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-lg font-semibold">Which server answered?</h2>
        <button
          type="button"
          onClick={askAgain}
          disabled={state.status === 'loading'}
          className="rounded-md border border-slate-600 bg-slate-900 px-3 py-1.5 text-sm hover:bg-slate-700 disabled:opacity-50"
        >
          Ask again
        </button>
      </div>

      {state.status === 'loading' && (
        <p className="text-slate-400">Asking the servers...</p>
      )}

      {state.status === 'error' && (
        <p className="text-amber-300">
          The backend is not reachable yet. Start the load balancer and the
          servers, then press Ask again.
        </p>
      )}

      {state.status === 'ok' && (
        <div className="space-y-2">
          <p className="text-2xl font-bold">
            {SERVER_NAMES[state.servedBy] || state.data.name}
          </p>
          <dl className="space-y-1 text-sm">
            <div className="flex justify-between gap-4">
              <dt className="text-slate-400">Port</dt>
              <dd>{state.data.port}</dd>
            </div>
            <div className="flex justify-between gap-4">
              <dt className="text-slate-400">Computer</dt>
              <dd>{state.data.hostname}</dd>
            </div>
            <div className="flex justify-between gap-4">
              <dt className="text-slate-400">Answered at</dt>
              <dd>{formatTime(state.data.time)}</dd>
            </div>
            <div className="flex justify-between gap-4">
              <dt className="text-slate-400">Cache result</dt>
              <dd>
                <Badge tone="gray">{state.cache || 'n/a'}</Badge>
              </dd>
            </div>
          </dl>
        </div>
      )}
    </div>
  )
}

export default ServedByBanner