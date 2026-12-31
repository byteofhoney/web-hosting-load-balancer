import { NavLink } from 'react-router-dom'

const links = [
  { to: '/', label: 'Home' },
  { to: '/gallery', label: 'Gallery' },
  { to: '/files', label: 'Files' },
  { to: '/about', label: 'About' },
  { to: '/dashboard', label: 'Dashboard' },
]

// One point splitting into two
function Logo() {
  return (
    <svg viewBox="0 0 32 32" className="h-7 w-7" aria-hidden="true">
      <rect width="32" height="32" rx="8" fill="#0d1424" stroke="#1c2740" />
      <path
        d="M16 10 L9 22 M16 10 L23 22"
        stroke="#5b6b8c"
        strokeWidth="1.8"
        strokeLinecap="round"
        fill="none"
      />
      <circle cx="16" cy="9" r="3.2" fill="#22d3ee" />
      <circle cx="8.5" cy="23" r="3.2" fill="#a78bfa" />
      <circle cx="23.5" cy="23" r="3.2" fill="#a78bfa" />
    </svg>
  )
}

function Navbar() {
  return (
    <header className="sticky top-0 z-20 border-b border-slate-700 bg-slate-900/85 backdrop-blur">
      <nav
        aria-label="Main"
        className="mx-auto flex max-w-6xl items-center gap-4 px-4"
      >
        <NavLink to="/" className="flex shrink-0 items-center gap-2.5 py-3">
          <Logo />
          <span className="hidden font-semibold tracking-tight sm:inline">
            Web Hosting LB
          </span>
        </NavLink>

        <ul className="-mb-px flex flex-1 gap-1 overflow-x-auto">
          {links.map((link) => (
            <li key={link.to}>
              <NavLink
                to={link.to}
                end={link.to === '/'}
                className={({ isActive }) =>
                  `block whitespace-nowrap border-b-2 px-3 py-4 text-sm font-medium transition-colors ${
                    isActive
                      ? 'border-sky-400 text-white'
                      : 'border-transparent text-slate-300 hover:text-white'
                  }`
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