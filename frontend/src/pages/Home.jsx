import { Link } from 'react-router-dom'
import ServedByBanner from '../components/common/ServedByBanner'
import useDocumentTitle from '../hooks/useDocumentTitle'
const ideas = [
  {
    title: 'Load balancing',
    text: 'One address for everyone. Requests are shared between two servers in turn.',
  },
  {
    title: 'Failover',
    text: 'If a server stops, the load balancer notices and sends traffic to the other one.',
  },
  {
    title: 'Caching',
    text: 'Images and files are remembered by the browser and by the load balancer.',
  },
]

function Home() {
  useDocumentTitle('Home')
  return (
    <div className="space-y-10">
      <section className="space-y-4">
        <h1 className="text-4xl font-bold">Web Hosting Load Balancer</h1>
        <p className="max-w-2xl text-lg text-slate-300">
          This website runs on two servers behind a load balancer on a local
          network. Every request you make is handled by one of them, and the
          dashboard shows it live.
        </p>
        <div className="flex flex-wrap gap-3">
          <Link
            to="/dashboard"
            className="rounded-md bg-sky-500 px-4 py-2 font-medium text-slate-900 hover:bg-sky-400"
          >
            Open dashboard
          </Link>
          <Link
            to="/gallery"
            className="rounded-md border border-slate-600 px-4 py-2 hover:bg-slate-800"
          >
            Open gallery
          </Link>
                    <Link
            to="/files"
            className="rounded-md border border-slate-600 px-4 py-2 hover:bg-slate-800"
          >
            Share files
          </Link>
        </div>
      </section>

      <ServedByBanner />

      <section className="grid grid-cols-1 gap-4 md:grid-cols-3">
        {ideas.map((idea) => (
          <div
            key={idea.title}
            className="rounded-lg border border-slate-700 bg-slate-800 p-4"
          >
            <h2 className="mb-1 text-lg font-semibold">{idea.title}</h2>
            <p className="text-sm text-slate-300">{idea.text}</p>
          </div>
        ))}
      </section>
    </div>
  )
}

export default Home