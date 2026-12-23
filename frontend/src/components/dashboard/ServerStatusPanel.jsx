import ServerCard from './ServerCard'

function ServerStatusPanel({ servers }) {
  if (servers.length === 0) {
    return <p className="text-slate-400">Waiting for server data...</p>
  }

  return (
    <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
      {servers.map((server) => (
        <ServerCard key={server.id} server={server} />
      ))}
    </div>
  )
}

export default ServerStatusPanel