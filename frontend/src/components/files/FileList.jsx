import Badge from '../common/Badge'
import { downloadUrl } from '../../services/api'
import { formatBytes, formatDateTime } from '../../utils/format'

function CopyBadges({ file, hosts }) {
  return (
    <div className="flex flex-wrap gap-2">
      {hosts.map((host) => {
        if (file.copies.includes(host.id)) {
          return (
            <Badge key={host.id} tone="green">
              {host.name}
            </Badge>
          )
        }
        if (host.status === 'down') {
          return (
            <Badge key={host.id} tone="red">
              {host.name} (down)
            </Badge>
          )
        }
        return (
          <Badge key={host.id} tone="amber">
            {host.name} (copying)
          </Badge>
        )
      })}
    </div>
  )
}

function uploader(source) {
  if (!source) return 'Unknown'
  return source.device ? `${source.device} (${source.ip})` : source.ip
}

function FileList({ files, hosts }) {
  if (files.length === 0) {
    return (
      <div className="rounded-lg border border-slate-700 bg-slate-800 p-6 text-center text-slate-400">
        No files yet. Upload the first one.
      </div>
    )
  }

  return (
    <ul className="space-y-3">
      {files.map((file) => (
        <li
          key={file.id}
          className="flex flex-col gap-3 rounded-lg border border-slate-700 bg-slate-800 p-4 sm:flex-row sm:items-center sm:justify-between"
        >
          <div className="min-w-0 space-y-1">
            <p className="truncate font-semibold" title={file.name}>
              {file.name}
            </p>
            <p className="text-sm text-slate-400">
              {formatBytes(file.sizeBytes)} · {formatDateTime(file.uploadedAt)} ·{' '}
              {uploader(file.source)}
            </p>
            <CopyBadges file={file} hosts={hosts} />
          </div>
          <a
            href={downloadUrl(file.id)}
            download
            className="rounded-md border border-slate-600 px-4 py-2 text-center text-sm hover:bg-slate-700"
          >
            Download
          </a>
        </li>
      ))}
    </ul>
  )
}

export default FileList