import { useState } from 'react'
import { clearCache } from '../../services/api'

function ClearCacheButton({ disabled }) {
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState('')

  async function handleClick() {
    setBusy(true)
    setMessage('')
    try {
      const result = await clearCache()
      setMessage(`Cleared ${result.cleared} cached files`)
    } catch {
      setMessage('Could not clear the cache')
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="flex items-center gap-3">
      <button
        type="button"
        onClick={handleClick}
        disabled={disabled || busy}
        title={disabled ? 'Not available in mock mode' : 'Empty the load balancer cache'}
        className="rounded-md border border-slate-600 bg-slate-800 px-3 py-1.5 text-sm hover:bg-slate-700 disabled:cursor-not-allowed disabled:opacity-50"
      >
        {busy ? 'Clearing...' : 'Clear LB cache'}
      </button>
      {message && <span className="text-sm text-slate-300">{message}</span>}
    </div>
  )
}

export default ClearCacheButton