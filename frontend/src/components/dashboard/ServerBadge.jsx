import Badge from '../common/Badge'
import { SERVER_NAMES } from '../../utils/constants'

function ServerBadge({ request }) {
  const { server, cache, cachedFrom, path, status } = request
  const isFileRequest = path.startsWith('/api/files')

  if (server) {
    return <Badge tone="gray">{SERVER_NAMES[server] || server}</Badge>
  }
  // Uploads and downloads served from the load balancer's own disk
  if (isFileRequest && status < 500) {
    return <Badge tone="gray">Load balancer</Badge>
  }
  if (cache === 'HIT') {
    const from = SERVER_NAMES[cachedFrom] || cachedFrom
    return <Badge tone="green">{from ? `LB cache (${from})` : 'LB cache'}</Badge>
  }
  return <Badge tone="red">No server</Badge>
}

export default ServerBadge