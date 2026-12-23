function DownAlert({ servers }) {
  const down = servers.filter((s) => s.status === 'down')
  if (down.length === 0) return null

  const allDown = down.length === servers.length
  const names = down.map((s) => s.name).join(' and ')

  return (
    <div
      role="alert"
      className="rounded-lg border border-red-500/50 bg-red-500/15 px-4 py-3 text-red-200"
    >
      {allDown
        ? 'All servers are down. Requests will fail with 503.'
        : `${names} is down. Traffic is going to the remaining server.`}
    </div>
  )
}

export default DownAlert