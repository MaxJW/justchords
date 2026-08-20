import { NavLink, Outlet, useLocation } from 'react-router-dom';

function SearchIcon() {
  return (
    <svg width="20" height="20" viewBox="0 0 20 20" fill="none" aria-hidden="true">
      <circle cx="8.5" cy="8.5" r="5.5" stroke="currentColor" strokeWidth="1.7" />
      <path d="M13 13l4 4" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" />
    </svg>
  );
}

function NoteIcon() {
  return (
    <svg width="20" height="20" viewBox="0 0 20 20" fill="none" aria-hidden="true">
      <path
        d="M7 15.5V4.5l8-2v11"
        stroke="currentColor"
        strokeWidth="1.7"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <circle cx="4.8" cy="15.5" r="2.3" stroke="currentColor" strokeWidth="1.7" />
      <circle cx="12.8" cy="13.5" r="2.3" stroke="currentColor" strokeWidth="1.7" />
    </svg>
  );
}

function HeartIcon() {
  return (
    <svg width="20" height="20" viewBox="0 0 20 20" fill="none" aria-hidden="true">
      <path
        d="M10 16.5S3 12.3 3 7.6C3 5.4 4.7 3.7 6.8 3.7c1.3 0 2.5.6 3.2 1.7.7-1.1 1.9-1.7 3.2-1.7 2.1 0 3.8 1.7 3.8 3.9 0 4.7-7 8.9-7 8.9z"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinejoin="round"
      />
    </svg>
  );
}

const tabs = [
  { to: '/', label: 'Search', icon: SearchIcon },
  { to: '/spotify', label: 'Spotify', icon: NoteIcon },
  { to: '/favorites', label: 'Favorites', icon: HeartIcon },
];

export default function App() {
  const location = useLocation();
  // The song page brings its own bottom bar (transpose controls).
  const hideNav = location.pathname.startsWith('/song/');

  return (
    <div className="theme-fade min-h-dvh bg-surface text-ink">
      <Outlet />
      {!hideNav && (
        <nav className="fixed inset-x-0 bottom-0 border-t border-line bg-surface/95 backdrop-blur safe-bottom">
          <div className="mx-auto flex max-w-lg">
            {tabs.map((t) => (
              <NavLink
                key={t.to}
                to={t.to}
                end={t.to === '/'}
                className={({ isActive }) =>
                  `flex flex-1 flex-col items-center gap-0.5 py-2 text-[11px] font-medium ${
                    isActive ? 'text-accent' : 'text-faint'
                  }`
                }
              >
                {({ isActive }) => (
                  <>
                    <span
                      className={`rounded-full px-4 py-1 transition-colors duration-200 ${
                        isActive ? 'bg-accent/15' : ''
                      }`}
                    >
                      <t.icon />
                    </span>
                    {t.label}
                  </>
                )}
              </NavLink>
            ))}
          </div>
        </nav>
      )}
    </div>
  );
}
