import { Link, NavLink } from 'react-router-dom'

const navItems = [
  { to: '/', label: 'Home', public: true },
  { to: '/dashboard', label: 'Dashboard', authOnly: true },
  { to: '/charities', label: 'Charities', authOnly: true },
  { to: '/subscribe', label: 'Subscribe', authOnly: true },
  { to: '/draw', label: 'Draw', authOnly: true },
  { to: '/admin', label: 'Admin', adminOnly: true },
]

export default function Navbar({ session, profile }) {
  const isAuthenticated = Boolean(session)
  const isAdmin = Boolean(profile?.is_admin)

  return (
    <nav className="sticky top-0 z-30 bg-slate-950/95 backdrop-blur border-b border-white/10">
      <div className="mx-auto flex max-w-6xl items-center justify-between px-6 py-4 text-sm font-semibold text-slate-100">
        <Link to="/" className="text-lg font-bold tracking-tight text-white">
          Digital Heroes
        </Link>
        <div className="flex items-center gap-6">
          {navItems
            .filter((item) => {
              if (item.adminOnly) return isAdmin
              if (item.authOnly) return isAuthenticated
              return true
            })
            .map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                className={({ isActive }) =>
                  `text-xs uppercase tracking-[0.4em] transition ${
                    isActive ? 'text-emerald-300' : 'text-slate-400 hover:text-slate-100'
                  }`
                }
              >
                {item.label}
              </NavLink>
            ))}
          {isAuthenticated ? (
            <Link to="/dashboard" className="rounded-full bg-emerald-400 px-5 py-2 text-slate-950">
              My Locker
            </Link>
          ) : (
            <Link to="/login" className="rounded-full border border-white/20 px-5 py-2 text-slate-100">
              Login
            </Link>
          )}
        </div>
      </div>
    </nav>
  )
}
