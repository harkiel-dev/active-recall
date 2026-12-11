// client/src/components/ui/Navbar.jsx
import { useState } from 'react';
import { NavLink, useNavigate } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';

export default function Navbar() {
  const { user, isAuthenticated, logout } = useAuth();
  const navigate = useNavigate();
  const [menuOpen, setMenuOpen] = useState(false);

  if (!isAuthenticated) return null;

  function handleLogout() {
    logout();
    setMenuOpen(false);
    navigate('/auth');
  }

  const navLinks = [
    { to: '/', label: 'Dashboard' },
    { to: '/create', label: 'New Study Set' },
    { to: '/chat', label: 'AI Chat' },
    { to: '/progress', label: 'Progress' },
  ];

  return (
    <>
      <header className="sticky top-0 z-30 border-b border-slate-200 bg-white/95 backdrop-blur">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-3">
          <div className="flex items-center gap-6">
            <NavLink
              to="/"
              className="min-h-11 inline-flex items-center gap-2 text-lg font-bold tracking-tight text-slate-900"
            >
              <span className="h-2.5 w-2.5 rounded-full bg-indigo-600" />
              <span>ActiveRecall</span>
            </NavLink>

            <nav className="hidden md:flex items-center gap-2">
              {navLinks.map((link) => (
                <NavLink
                  key={link.to}
                  to={link.to}
                  end={link.to === '/'}
                  className={({ isActive }) =>
                    `min-h-11 inline-flex items-center rounded-lg px-3.5 py-2 text-sm font-medium transition ${
                      isActive
                        ? 'bg-indigo-50 text-indigo-700'
                        : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                    }`
                  }
                >
                  {link.label}
                </NavLink>
              ))}
            </nav>
          </div>

          <div className="flex items-center gap-2">
            <span className="hidden sm:inline text-sm text-slate-600">
              {user?.name || user?.email}
            </span>
            <button
              type="button"
              onClick={handleLogout}
              className="hidden md:inline-flex min-h-11 items-center rounded-lg border border-slate-300 px-3.5 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
            >
              Sign out
            </button>
            <button
              type="button"
              onClick={() => setMenuOpen((prev) => !prev)}
              aria-expanded={menuOpen}
              aria-label="Toggle account menu"
              className="md:hidden min-h-11 min-w-11 inline-flex items-center justify-center rounded-lg border border-slate-300 text-slate-700 hover:bg-slate-50"
            >
              {menuOpen ? '✕' : '☰'}
            </button>
          </div>
        </div>

        {menuOpen && (
          <div className="md:hidden border-t border-slate-200 bg-white px-4 py-3 space-y-2">
            <p className="text-xs font-medium text-slate-500 truncate">
              Signed in as {user?.email}
            </p>
            <button
              type="button"
              onClick={handleLogout}
              className="w-full min-h-11 rounded-lg bg-slate-100 px-4 py-2 text-left text-sm font-medium text-slate-800 hover:bg-slate-200"
            >
              Sign out
            </button>
          </div>
        )}
      </header>

      {/* Mobile bottom tab bar */}
      <nav
        aria-label="Mobile navigation"
        className="md:hidden fixed bottom-0 inset-x-0 z-30 grid grid-cols-4 border-t border-slate-200 bg-white px-2 py-1.5"
      >
        {navLinks.map((link) => (
          <NavLink
            key={link.to}
            to={link.to}
            end={link.to === '/'}
            className={({ isActive }) =>
              `min-h-11 flex items-center justify-center rounded-lg text-xs font-semibold ${
                isActive
                  ? 'bg-indigo-600 text-white'
                  : 'text-slate-600 hover:bg-slate-100'
              }`
            }
          >
            {link.label}
          </NavLink>
        ))}
      </nav>
    </>
  );
}