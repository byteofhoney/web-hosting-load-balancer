import { useRef, useState } from 'react'
import { uploadFile } from '../../services/api'
import { formatBytes } from '../../utils/format'

function UploadBox({ maxFileBytes, onUploaded }) {
  const inputRef = useRef(null)
  const [busy, setBusy] = useState(false)
  const [progress, setProgress] = useState(0)
  const [message, setMessage] = useState(null)
  const [dragging, setDragging] = useState(false)

  async function send(file) {
    if (!file) return
    if (file.size === 0) {
      setMessage({ tone: 'error', text: 'That file is empty.' })
      return
    }
    if (maxFileBytes && file.size > maxFileBytes) {
      setMessage({
        tone: 'error',
        text: `That file is larger than ${formatBytes(maxFileBytes)}.`,
      })
      return
    }

    setBusy(true)
    setProgress(0)
    setMessage(null)
    try {
      await uploadFile(file, setProgress)
      setMessage({ tone: 'ok', text: `Uploaded ${file.name}` })
      onUploaded()
    } catch (err) {
      setMessage({ tone: 'error', text: err.message })
    } finally {
      setBusy(false)
      if (inputRef.current) inputRef.current.value = ''
    }
  }

  function handleDrop(event) {
    event.preventDefault()
    setDragging(false)
    if (!busy) send(event.dataTransfer.files[0])
  }

  return (
    <div
      onDragOver={(event) => {
        event.preventDefault()
        setDragging(true)
      }}
      onDragLeave={() => setDragging(false)}
      onDrop={handleDrop}
      className={`rounded-lg border-2 border-dashed p-6 text-center ${
        dragging ? 'border-sky-400 bg-sky-500/10' : 'border-slate-600 bg-slate-800'
      }`}
    >
      <p className="mb-3 text-slate-300">
        Drop a file here, or choose one.
        {maxFileBytes > 0 && ` Maximum size: ${formatBytes(maxFileBytes)}.`}
      </p>

      <input
        ref={inputRef}
        type="file"
        className="hidden"
        onChange={(event) => send(event.target.files[0])}
      />
      <button
        type="button"
        disabled={busy}
        onClick={() => inputRef.current.click()}
        className="rounded-md bg-sky-500 px-4 py-2 font-medium text-slate-900 hover:bg-sky-400 disabled:opacity-50"
      >
        {busy ? 'Uploading...' : 'Choose a file'}
      </button>

      {busy && (
        <div className="mx-auto mt-4 max-w-md">
          <div className="h-2 overflow-hidden rounded-full bg-slate-700">
            <div
              className="h-full bg-sky-500"
              style={{ width: `${Math.round(progress * 100)}%` }}
            />
          </div>
          <p className="mt-1 text-sm text-slate-400">
            {Math.round(progress * 100)}%
          </p>
        </div>
      )}

      {message && (
        <p
          className={`mt-4 text-sm ${
            message.tone === 'ok' ? 'text-emerald-300' : 'text-red-300'
          }`}
        >
          {message.text}
        </p>
      )}
    </div>
  )
}

export default UploadBox