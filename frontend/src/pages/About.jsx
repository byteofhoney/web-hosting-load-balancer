import ArchitectureDiagram from '../components/about/ArchitectureDiagram'
import useDocumentTitle from '../hooks/useDocumentTitle'
const steps = [
  'Your browser asks the load balancer for a page or a file.',
  'If the file is in the load balancer cache, it answers immediately (cache HIT).',
  'Otherwise it picks the next healthy server in turn (round robin).',
  'The server sends the file back through the load balancer to your browser.',
  'Static files are saved in the cache for the next visitor (cache MISS the first time).',
  'The dashboard receives an event for every request and updates live.',
]

const stack = [
  {
    area: 'Frontend',
    items: ['React + Vite', 'Tailwind CSS', 'React Router', 'Socket.IO client'],
  },
  {
    area: 'Backend',
    items: ['Node.js', 'Express (web servers)', 'Node http module (load balancer)', 'Socket.IO'],
  },
  {
    area: 'Tools',
    items: ['Git and GitHub', 'Browser DevTools', 'Wireshark'],
  },
]

const concepts = [
  'Client-server model',
  'IP addresses and ports on a LAN',
  'HTTP requests, responses and headers',
  'Load balancing (round robin)',
  'Health checks and failover',
  'Browser caching and proxy caching',
  'File sharing with copies on every laptop',
]

function About() {
  useDocumentTitle('About')
  return (
    <div className="space-y-10">
      <section className="space-y-3">
        <h1 className="text-3xl font-bold">About this project</h1>
        <p className="max-w-3xl text-slate-300">
          It's small web hosting
          system that runs on a local network. Two web servers host the same
          website and a load balancer in front of them shares the work. It
          detects when a server stops and it caches files to answer faster.
        </p>
      </section>

      <section className="space-y-3">
        <h2 className="text-2xl font-semibold">What is a load balancer?</h2>
        <p className="max-w-3xl text-slate-300">
          Imagine a shop with one receptionist and two workers. Every customer
          talks only to the receptionist, who sends each one to the next free
          worker. The customer never needs to know there are two workers. Here,
          the receptionist is the load balancer and the workers are the servers.
        </p>
      </section>

      <section className="space-y-4">
        <h2 className="text-2xl font-semibold">Architecture</h2>
        <ArchitectureDiagram />
      </section>

      <section className="space-y-3">
        <h2 className="text-2xl font-semibold">How one request travels</h2>
        <ol className="max-w-3xl list-inside list-decimal space-y-2 text-slate-300">
          {steps.map((step) => (
            <li key={step}>{step}</li>
          ))}
        </ol>
      </section>

      <section className="space-y-3">
        <h2 className="text-2xl font-semibold">Tech stack</h2>
        <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
          {stack.map((group) => (
            <div
              key={group.area}
              className="rounded-lg border border-slate-700 bg-slate-800 p-4"
            >
              <h3 className="mb-2 font-semibold">{group.area}</h3>
              <ul className="space-y-1 text-sm text-slate-300">
                {group.items.map((item) => (
                  <li key={item}>{item}</li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      </section>

      <section className="space-y-3">
        <h2 className="text-2xl font-semibold">Networking concepts used</h2>
        <ul className="grid grid-cols-1 gap-2 text-slate-300 sm:grid-cols-2">
          {concepts.map((concept) => (
            <li
              key={concept}
              className="rounded-md border border-slate-700 bg-slate-800 px-3 py-2 text-sm"
            >
              {concept}
            </li>
          ))}
        </ul>
      </section>
    </div>
  )
}

export default About