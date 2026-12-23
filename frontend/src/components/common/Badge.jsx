const tones = {
  green: 'border-emerald-500/30 bg-emerald-500/15 text-emerald-300',
  amber: 'border-amber-500/30 bg-amber-500/15 text-amber-300',
  red: 'border-red-500/30 bg-red-500/15 text-red-300',
  gray: 'border-slate-500/30 bg-slate-500/15 text-slate-300',
}

function Badge({ tone = 'gray', children }) {
  return (
    <span
      className={`inline-block rounded-full border px-2.5 py-0.5 text-xs font-medium ${tones[tone]}`}
    >
      {children}
    </span>
  )
}

export default Badge