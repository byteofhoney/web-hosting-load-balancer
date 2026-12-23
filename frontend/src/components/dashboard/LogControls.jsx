const selectClass =
  'rounded-md border border-slate-600 bg-slate-800 px-2 py-1.5 text-sm text-slate-100'
const buttonClass =
  'rounded-md border border-slate-600 bg-slate-800 px-3 py-1.5 text-sm hover:bg-slate-700'

function LogControls({
  paused,
  onTogglePause,
  onClear,
  typeFilter,
  onTypeChange,
  cacheFilter,
  onCacheChange,
  shown,
}) {
  return (
    <div className="flex flex-wrap items-center gap-3">
      <button type="button" onClick={onTogglePause} className={buttonClass}>
        {paused ? 'Resume' : 'Pause'}
      </button>
      <button type="button" onClick={onClear} className={buttonClass}>
        Clear log
      </button>

      <label className="flex items-center gap-2 text-sm text-slate-300">
        Type
        <select
          value={typeFilter}
          onChange={(e) => onTypeChange(e.target.value)}
          className={selectClass}
        >
          <option value="all">All</option>
          <option value="page">Page</option>
          <option value="static">Static</option>
          <option value="api">API</option>
        </select>
      </label>

      <label className="flex items-center gap-2 text-sm text-slate-300">
        Cache
        <select
          value={cacheFilter}
          onChange={(e) => onCacheChange(e.target.value)}
          className={selectClass}
        >
          <option value="all">All</option>
          <option value="HIT">HIT</option>
          <option value="MISS">MISS</option>
          <option value="BYPASS">BYPASS</option>
        </select>
      </label>

      <span className="text-sm text-slate-400">
        {shown} shown{paused ? ' (paused)' : ''}
      </span>
    </div>
  )
}

export default LogControls