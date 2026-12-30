import { NavLink } from 'react-router-dom'

const links = [
  { to: '/', label: 'Home' },
  { to: '/gallery', label: 'Gallery' },
  { to: '/files', label: 'Files' },
  { to: '/about', label: 'About' },
  { to: '/dashboard', label: 'Dashboard' },
]

function Navbar() {
  return (
    <header className="border-b border-slate-700 bg-slate-800">
      <nav className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-2 px-4 py-3">
        <span className="font-bold">Web Hosting LB</span>
        <ul className="flex gap-4">
          {links.map((link) => (
            <li key={link.to}>
              <NavLink
                to={link.to}
                end={link.to === '/'}
                className={({ isActive }) =>
                  isActive
                    ? 'font-semibold text-sky-400'
                    : 'text-slate-300 hover:text-white'
                }
              >
                {link.label}
              </NavLink>
            </li>
          ))}
        </ul>
      </nav>
    </header>
  )
}

export default Navbar