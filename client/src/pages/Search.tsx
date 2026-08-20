import { useEffect, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { api } from '../lib/api';
import { getHistory } from '../lib/history';
import PageHeader from '../components/PageHeader';

function Rating({ rating, votes }: { rating: number; votes: number }) {
  return (
    <span className="shrink-0 font-mono text-xs text-faint">
      <span className="text-accent">★</span> {rating.toFixed(1)}
      <span className="mx-1 opacity-50">·</span>
      {votes >= 1000 ? `${(votes / 1000).toFixed(votes >= 10000 ? 0 : 1)}k` : votes}
    </span>
  );
}

export default function Search() {
  const [params, setParams] = useSearchParams();
  const initial = params.get('q') ?? '';
  const [input, setInput] = useState(initial);
  const [query, setQuery] = useState(initial);
  const history = useMemo(getHistory, []);

  // Debounce typing; Spotify hand-off arrives via ?q= and searches immediately.
  useEffect(() => {
    const t = setTimeout(() => {
      const trimmed = input.trim();
      setQuery(trimmed);
      setParams(trimmed ? { q: trimmed } : {}, { replace: true });
    }, 400);
    return () => clearTimeout(t);
  }, [input, setParams]);

  const { data, isFetching, error } = useQuery({
    queryKey: ['search', query],
    queryFn: () => api.search(query),
    enabled: query.length > 1,
  });

  return (
    <div className="mx-auto max-w-lg px-4 pb-28 safe-top">
      <PageHeader
        title={
          <>
            Just<span className="text-accent">Chords</span>
          </>
        }
      />

      <div className="relative">
        <svg
          className="pointer-events-none absolute top-1/2 left-4 -translate-y-1/2 text-faint"
          width="18"
          height="18"
          viewBox="0 0 20 20"
          fill="none"
          aria-hidden="true"
        >
          <circle cx="8.5" cy="8.5" r="5.5" stroke="currentColor" strokeWidth="1.7" />
          <path d="M13 13l4 4" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" />
        </svg>
        <input
          type="search"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder="Song or artist…"
          autoFocus={!initial}
          className="theme-fade w-full rounded-full border border-line bg-raised py-3 pr-11 pl-11 text-base text-ink outline-none [&::-webkit-search-cancel-button]:appearance-none placeholder:text-faint focus:border-accent"
        />
        {input && (
          <button
            onClick={() => setInput('')}
            aria-label="Clear search"
            className="absolute top-1/2 right-3 flex h-6 w-6 -translate-y-1/2 items-center justify-center rounded-full bg-line text-xs text-faint"
          >
            ✕
          </button>
        )}
      </div>

      {isFetching && <p className="px-1 py-4 text-sm text-faint">Searching…</p>}
      {error && <p className="px-1 py-4 text-sm text-danger">{(error as Error).message}</p>}
      {data?.stale && (
        <p className="px-1 py-2 text-xs text-accent">
          Ultimate Guitar unreachable — showing saved results.
        </p>
      )}

      {data && data.results.length > 0 && (
        <div className="card fade-up mt-4">
          <ul className="divide-y divide-line/50">
            {data.results.map((r) => (
              <li key={r.id}>
                <Link to={`/song/${r.id}`} className="flex items-center gap-3 px-4 py-3 active:bg-line/40">
                  <div className="min-w-0 flex-1">
                    <div className="flex items-baseline gap-1.5">
                      <span className="truncate font-medium text-ink">{r.song}</span>
                      {r.version > 1 && (
                        <span className="shrink-0 rounded border border-line px-1 font-mono text-[10px] text-faint">
                          v{r.version}
                        </span>
                      )}
                    </div>
                    <div className="truncate text-sm text-faint">{r.artist}</div>
                  </div>
                  <Rating rating={r.rating} votes={r.votes} />
                </Link>
              </li>
            ))}
          </ul>
        </div>
      )}

      {data && data.results.length === 0 && (
        <p className="py-10 text-center text-faint">No chord versions found.</p>
      )}

      {!query && history.length > 0 && (
        <div className="fade-up mt-6">
          <div className="px-1 pb-2 text-[11px] font-semibold uppercase tracking-[0.14em] text-faint">
            Recently viewed
          </div>
          <div className="card">
            <ul className="divide-y divide-line/50">
              {history.map((h) => (
                <li key={h.id}>
                  <Link
                    to={`/song/${h.id}`}
                    className="flex items-center gap-3 px-4 py-3 active:bg-line/40"
                  >
                    <div className="min-w-0 flex-1">
                      <div className="truncate font-medium text-ink">{h.song}</div>
                      <div className="truncate text-sm text-faint">{h.artist}</div>
                    </div>
                    {h.key && (
                      <span className="shrink-0 font-mono text-xs text-faint">
                        <span className="opacity-60">key</span>{' '}
                        <span className="text-ink">{h.key}</span>
                      </span>
                    )}
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        </div>
      )}

      {!query && history.length === 0 && (
        <div className="fade-up flex flex-col items-center py-16 text-center">
          <span className="font-display text-5xl text-accent">♪</span>
          <p className="mt-3 max-w-60 text-sm text-faint">
            Search any song to get its lyrics and chords. Songs you open are saved for offline.
          </p>
        </div>
      )}
    </div>
  );
}
