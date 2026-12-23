import Badge from '../common/Badge'

function ConnectionBadge({ mode, connected }) {
  if (mode === 'mock') return <Badge tone="gray">Mock data</Badge>
  if (connected) return <Badge tone="green">Live</Badge>
  return <Badge tone="amber">Connecting...</Badge>
}

export default ConnectionBadge