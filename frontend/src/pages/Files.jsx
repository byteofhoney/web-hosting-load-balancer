import useDocumentTitle from '../hooks/useDocumentTitle'
import useFiles from '../hooks/useFiles'
import UploadBox from '../components/files/UploadBox'
import FileList from '../components/files/FileList'

function Files() {
  useDocumentTitle('Files')
  const { files, hosts, maxFileBytes, status, refresh } = useFiles()

  return (
    <section className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold">Files</h1>
        <p className="mt-2 max-w-3xl text-slate-300">
          Share files with anyone on the same network. Each upload is saved on
          the load balancer and copied to both servers. Downloads are shared
          between the three laptops in turn.
        </p>
      </div>

      <UploadBox maxFileBytes={maxFileBytes} onUploaded={refresh} />

      {status === 'error' && (
        <div className="rounded-lg border border-amber-500/40 bg-amber-500/10 px-4 py-3 text-amber-200">
          Cannot reach the load balancer. Check that it is running. This page
          will try again by itself.
        </div>
      )}

      {status === 'loading' && <p className="text-slate-400">Loading files...</p>}

      {(status === 'ok' || files.length > 0) && (
        <FileList files={files} hosts={hosts} />
      )}
    </section>
  )
}

export default Files