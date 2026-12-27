import useDocumentTitle from '../hooks/useDocumentTitle'
const photos = [
  { file: 'server-rack.jpg', title: 'Server rack' },
  { file: 'network-cables.jpg', title: 'Network cables' },
  { file: 'network-switch.jpg', title: 'Network switch' },
  { file: 'data-center.jpg', title: 'Data center' },
  { file: 'fiber-optic.jpg', title: 'Fiber optic' },
  { file: 'global-network.jpg', title: 'Global network' },
  { file: 'wifi-router.jpg', title: 'Wi-Fi router' },
  { file: 'coding-laptop.jpg', title: 'Coding laptop' },
]

function Gallery() {
  useDocumentTitle('Gallery')
  return (
    <section>
      <h1 className="mb-2 text-3xl font-bold">Gallery</h1>
      <p className="mb-6 text-slate-300">
        These images are static files. Every time one is requested, the load
        balancer either answers from its cache or asks a server.
      </p>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {photos.map((photo) => (
          <figure
            key={photo.file}
            className="overflow-hidden rounded-lg border border-slate-700 bg-slate-800"
          >
            <img
              src={`/images/${photo.file}`}
              alt={photo.title}
              className="h-40 w-full object-cover"
            />
            <figcaption className="px-3 py-2 text-sm text-slate-300">
              {photo.title}
            </figcaption>
          </figure>
        ))}
      </div>
    </section>
  )
}

export default Gallery 