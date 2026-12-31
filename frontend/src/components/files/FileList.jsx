import FileRow from './FileRow'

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
        <FileRow key={file.id} file={file} hosts={hosts} />
      ))}
    </ul>
  )
}

export default FileList