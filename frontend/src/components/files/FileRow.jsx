import { useState } from 'react'
import Badge from '../common/Badge'
import { downloadUrl, viewUrl } from '../../services/api'
import { formatBytes, formatDateTime } from '../../utils/format'
import { fileExtension, isHtmlFile, PREVIEW_MAX_BYTES } from '../../utils/files'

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

function Thumbnail({ file }) {
  if (file.hasPreview) {
    return (
      <img
        src={viewUrl(file.id)}
        alt={file.name}
        loading="lazy"
        className="h-16 w-16 shrink-0 rounded-md object-cover"
      />
    )
  }
  return (
    <div className="flex h-16 w-16 shrink-0 items-center justify-center rounded-md bg-slate-700 text-xs font-semibold text-slate-300">
      {fileExtension(file.name)}
    </div>
  )
}

function FileRow({ file, hosts }) {
  const [preview, setPreview] = useState({ status: 'closed', html: '' })
  const isHtml = isHtmlFile(file.name)
  const tooBig = file.sizeBytes > PREVIEW_MAX_BYTES
  const isOpen = preview.status !== 'closed'

  async function openPreview() {
    setPreview({ status: 'loading', html: '' })
    try {
      const response = await fetch(downloadUrl(file.id))
      if (!response.ok) throw new Error('Could not load the file')
      const html = await response.text()
      setPreview({ status: 'ready', html })
    } catch {
      setPreview({ status: 'error', html: '' })
    }
  }

  function closePreview() {
    setPreview({ status: 'closed', html: '' })
  }

  return (
    <li className="space-y-3 rounded-lg border border-slate-700 bg-slate-800 p-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex min-w-0 items-center gap-4">
          <Thumbnail file={file} />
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
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {isHtml && tooBig && (
            <span className="text-xs text-slate-400">Too large to preview</span>
          )}
          {isHtml && !tooBig && (
            <button
              type="button"
              onClick={isOpen ? closePreview : openPreview}
              disabled={preview.status === 'loading'}
              className="rounded-md border border-slate-600 px-4 py-2 text-sm hover:bg-slate-700 disabled:opacity-50"
            >
              {isOpen ? 'Close preview' : 'Preview'}
            </button>
          )}
          <a
            href={downloadUrl(file.id)}
            download
            className="rounded-md border border-slate-600 px-4 py-2 text-center text-sm hover:bg-slate-700"
          >
            Download
          </a>
        </div>
      </div>

      {preview.status === 'loading' && (
        <p className="text-sm text-slate-400">Loading preview...</p>
      )}

      {preview.status === 'error' && (
        <p className="text-sm text-red-300">Could not load the preview.</p>
      )}

      {preview.status === 'ready' && (
        <div className="space-y-2">
          <p className="text-xs text-slate-400">
            Scripts are turned off in this preview. Separate images or CSS
            files may not show.
          </p>
          <iframe
            sandbox=""
            srcDoc={preview.html}
            title={`Preview of ${file.name}`}
            referrerPolicy="no-referrer"
            className="h-96 w-full rounded-md border border-slate-600 bg-white"
          />
        </div>
      )}
    </li>
  )
}

export default FileRow