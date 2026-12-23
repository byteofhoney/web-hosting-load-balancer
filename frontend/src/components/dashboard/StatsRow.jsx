import StatCard from './StatCard'
import { formatPercent } from '../../utils/format'

function StatsRow({ stats }) {
  const dash = '-'
  return (
    <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
      <StatCard label="Total requests" value={stats ? stats.totalRequests : dash} />
      <StatCard label="Cache hits" value={stats ? stats.cacheHits : dash} />
      <StatCard label="Cache misses" value={stats ? stats.cacheMisses : dash} />
      <StatCard
        label="Cache hit rate"
        value={stats ? formatPercent(stats.cacheHitRate) : dash}
      />
    </div>
  )
}

export default StatsRow