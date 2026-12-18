import { Link } from 'react-router-dom'

function NotFound() {
  return (
    <section>
      <h1 className="mb-2 text-3xl font-bold">404: Page not found</h1>
      <Link to="/" className="text-sky-400 hover:underline">
        Go back home
      </Link>
    </section>
  )
}

export default NotFound