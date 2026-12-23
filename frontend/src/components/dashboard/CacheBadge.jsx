import Badge from '../common/Badge'

const tones = { HIT: 'green', MISS: 'amber', BYPASS: 'gray' }

function CacheBadge({ value }) {
  return <Badge tone={tones[value] || 'gray'}>{value}</Badge>
}

export default CacheBadge