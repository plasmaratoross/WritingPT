import { useEffect, useRef } from 'react';
import { Link, NavLink, Outlet, useLocation } from 'react-router-dom';
import { ThemeToggle } from './ThemeToggle';

interface NavItem {
  to: string;
  label: string;
  end?: boolean;
}

const NAV_ITEMS: readonly NavItem[] = [
  { to: '/', label: 'Home', end: true },
  { to: '/questions', label: 'Questions' },
  { to: '/history', label: 'History' },
  { to: '/progress', label: 'Progress' },
  { to: '/settings', label: 'Settings' },
];

export function AppLayout() {
  const mainRef = useRef<HTMLElement>(null);
  const location = useLocation();
  const previousPathRef = useRef<string | null>(null);

  // On client-side navigation, start at the top of the new screen and move
  // focus to <main> so keyboard and screen-reader users land on the new page.
  useEffect(() => {
    const path = location.pathname;
    if (previousPathRef.current !== null && previousPathRef.current !== path) {
      window.scrollTo(0, 0);
      mainRef.current?.focus();
    }
    previousPathRef.current = path;
  }, [location.pathname]);

  return (
    <div className="app-shell">
      <button
        type="button"
        className="skip-link"
        onClick={() => mainRef.current?.focus()}
      >
        Skip to content
      </button>
      <header className="site-header">
        <div className="site-header__inner">
          <Link className="brand" to="/" aria-label="Writing Lab home">
            <span className="brand__mark" aria-hidden="true">
              W
            </span>
            <span className="brand__name">Writing Lab</span>
          </Link>
          <nav className="site-nav" aria-label="Primary">
            {NAV_ITEMS.map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.end}
                className={({ isActive }) =>
                  isActive ? 'nav-link nav-link--active' : 'nav-link'
                }
              >
                {item.label}
              </NavLink>
            ))}
          </nav>
          <ThemeToggle />
        </div>
      </header>
      <main
        id="main-content"
        ref={mainRef}
        tabIndex={-1}
        className="site-main"
      >
        <Outlet />
      </main>
    </div>
  );
}
