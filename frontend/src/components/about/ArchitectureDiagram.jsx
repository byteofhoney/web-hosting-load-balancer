const tones = {
  sky: 'border-sky-500/40 bg-sky-500/10',
  violet: 'border-violet-500/40 bg-violet-500/10',
  slate: 'border-slate-600 bg-slate-800',
}

function Box({ title, note, tone = 'slate' }) {
  return (
    <div className={`rounded-lg border px-4 py-3 text-center ${tones[tone]}`}>
      <p className="font-semibold">{title}</p>
      <p className="text-sm text-slate-300">{note}</p>
    </div>
  )
}

function Arrow({ label }) {
  return (
    <div className="py-2 text-center text-sm text-slate-400">↓ {label}</div>
  )
}

function ArchitectureDiagram() {
  return (
    <div className="mx-auto max-w-xl">
      <Box
        title="Browsers"
        note="Phones and laptops on the network"
        tone="sky"
      />
      <Arrow label="HTTP requests to port 8080" />
      <Box
        title="Load balancer"
        note="Round robin, health checks, cache"
        tone="violet"
      />
      <Arrow label="forwards each request" />
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <Box title="Server A" note="Express, port 3001" />
        <Box title="Server B" note="Express, port 3002" />
      </div>
      <p className="mt-4 text-center text-sm text-slate-400">
        The load balancer also sends live events to the dashboard (Socket.IO).
      </p>
    </div>
  )
}

export default ArchitectureDiagram