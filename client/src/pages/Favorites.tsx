import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { api } from '../lib/api';
import PageHeader from '../components/PageHeader';

export default function Favorites() {
  const { data, error } = useQuery({ queryKey: ['favorites'], queryFn: api.favorites });

  return (
    <div className="mx-auto max-w-lg px-4 pb-28 safe-top">
      <PageHeader title="Favorites" />
      {error && <p className="text-sm text-danger">{(error as Error).message}</p>}

      {data && data.favorites.length > 0 && (
        <div className="card fade-up">
          <ul className="divide-y divide-line/50">
            {data.favorites.map((f) => (
              <li key={f.id}>
                <Link
                  to={`/song/${f.id}`}
                  className="flex items-center gap-3 px-4 py-3 active:bg-line/40"
                >
                  <div className="min-w-0 flex-1">
                    <div className="truncate font-medium text-ink">{f.song}</div>
                    <div className="truncate text-sm text-faint">{f.artist}</div>
                  </div>
                  {f.offline && (
                    <span className="shrink-0 font-mono text-[10px] uppercase tracking-wider text-good">
                      saved
                    </span>
                  )}
                </Link>
              </li>
            ))}
          </ul>
        </div>
      )}

      {data && data.favorites.length === 0 && (
        <div className="fade-up flex flex-col items-center py-16 text-center">
          <svg width="40" height="40" viewBox="0 0 20 20" fill="none" className="text-faint">
            <path
              d="M10 16.5S3 12.3 3 7.6C3 5.4 4.7 3.7 6.8 3.7c1.3 0 2.5.6 3.2 1.7.7-1.1 1.9-1.7 3.2-1.7 2.1 0 3.8 1.7 3.8 3.9 0 4.7-7 8.9-7 8.9z"
              stroke="currentColor"
              strokeWidth="1.2"
              strokeLinejoin="round"
            />
          </svg>
          <p className="mt-3 max-w-64 text-sm text-faint">
            Tap the heart on any song to keep it here. Saved songs open even when Ultimate Guitar
            is down.
          </p>
        </div>
      )}
    </div>
  );
}
