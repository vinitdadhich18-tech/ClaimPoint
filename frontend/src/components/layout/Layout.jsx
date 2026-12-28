import { useState } from 'react';
import { Link, NavLink, useNavigate } from 'react-router-dom';
import { Menu, X, ShieldCheck, LogOut } from 'lucide-react';
import { apiRequest } from '../../services/api';
import { t } from '../../i18n';

const USE_MOCKS = import.meta.env.VITE_USE_MOCKS === 'true';

const NAV_LINKS = [
  { to: '/listings', label: 'nav.browse' },
  { to: '/report', label: 'nav.report' },
  { to: '/dashboard', label: 'nav.dashboard' },
  { to: '/auth', label: 'nav.signIn' },
  { to: '/admin', label: 'nav.adminLogin' },
];

export function Layout({ children }) {
  const [menuOpen, setMenuOpen] = useState(false);
  const navigate = useNavigate();

  async function handleSignOut() {
    try {
      await apiRequest('/auth/logout', { method: 'POST' });
    } catch {
      // Proceed to clear local state and redirect even if offline
    } finally {
      setMenuOpen(false);
      navigate('/auth');
    }
  }

  return (
    <div className="flex min-h-screen flex-col bg-[var(--color-ivory)] text-[var(--color-charcoal)]">
      <a href="#main-content" className="skip-link">
        Skip to main content
      </a>

      {USE_MOCKS && (
        <div
          role="status"
          className="bg-[var(--color-ochre)] px-4 py-1.5 text-center text-xs font-semibold tracking-wide text-[var(--color-paper)]"
        >
          MOCK DATA — Development preview only. Backend endpoints are not wired yet.
        </div>
      )}

      <header className="border-b border-[var(--color-stone)] bg-[var(--color-paper)]">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-3 sm:px-6">
          <Link
            to="/"
            className="flex items-center gap-2 font-[var(--font-display)] text-xl font-semibold text-[var(--color-forest)]"
          >
            <ShieldCheck className="h-5 w-5" aria-hidden="true" />
            <span>{t('app.name')}</span>
          </Link>

          <nav aria-label="Primary" className="hidden items-center gap-6 md:flex">
            {NAV_LINKS.map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                className={({ isActive }) =>
                  `min-h-[44px] inline-flex items-center text-sm font-medium transition-colors ${
                    isActive
                      ? 'text-[var(--color-forest)] underline underline-offset-4'
                      : 'text-[var(--color-muted)] hover:text-[var(--color-charcoal)]'
                  }`
                }
              >
                {t(item.label)}
              </NavLink>
            ))}
            <button
              type="button"
              onClick={handleSignOut}
              className="inline-flex min-h-[44px] items-center gap-1.5 text-sm font-medium text-[var(--color-muted)] hover:text-[var(--color-danger)]"
            >
              <LogOut className="h-4 w-4" aria-hidden="true" />
              <span>Sign Out</span>
            </button>
          </nav>

          <button
            type="button"
            onClick={() => setMenuOpen((prev) => !prev)}
            aria-label={menuOpen ? 'Close menu' : 'Open menu'}
            aria-expanded={menuOpen}
            className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-[4px] border border-[var(--color-stone)] md:hidden"
          >
            {menuOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>

        {menuOpen && (
          <nav aria-label="Mobile" className="border-t border-[var(--color-stone)] px-4 py-3 md:hidden">
            <div className="flex flex-col gap-1">
              {NAV_LINKS.map((item) => (
                <NavLink
                  key={item.to}
                  to={item.to}
                  onClick={() => setMenuOpen(false)}
                  className="min-h-[44px] flex items-center rounded-[4px] px-3 text-sm font-medium hover:bg-[var(--color-sage)]"
                >
                  {t(item.label)}
                </NavLink>
              ))}
              <button
                type="button"
                onClick={handleSignOut}
                className="flex min-h-[44px] items-center gap-2 rounded-[4px] px-3 text-left text-sm font-medium text-[var(--color-danger)] hover:bg-[var(--color-sage)]"
              >
                <LogOut className="h-4 w-4" aria-hidden="true" />
                <span>Sign Out</span>
              </button>
            </div>
          </nav>
        )}
      </header>

      <main id="main-content" className="mx-auto w-full max-w-6xl flex-1 px-4 py-8 sm:px-6">
        {children}
      </main>

      <footer className="border-t border-[var(--color-stone)] bg-[var(--color-paper)] py-8 text-sm text-[var(--color-muted)]">
        <div className="mx-auto flex max-w-6xl flex-col justify-between gap-4 px-4 sm:flex-row sm:px-6">
          <div>
            <p className="font-medium text-[var(--color-charcoal)]">{t('app.name')}</p>
            <p className="mt-1">Central Campus Lost &amp; Found Office · Mon–Fri 09:00–17:00</p>
          </div>
          <div className="flex gap-6">
            <Link to="/listings" className="hover:text-[var(--color-forest)]">
              Browse
            </Link>
            <Link to="/report" className="hover:text-[var(--color-forest)]">
              Report Item
            </Link>
            {import.meta.env.DEV && (
              <Link to="/dev/styleguide" className="hover:text-[var(--color-forest)]">
                Styleguide
              </Link>
            )}
          </div>
        </div>
      </footer>
    </div>
  );
}
