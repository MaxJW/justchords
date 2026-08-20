import { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { useInfiniteQuery, useQuery, useQueryClient } from '@tanstack/react-query';
import { api, type ChartTrack } from '../lib/api';
import { titleCase } from '../lib/format';
import { ExternalIcon } from '../components/icons';
import {
  beginLogin,
  completeLogin,
  disconnect,
  getClientId,
  isConnected,
  likedSongs,
  nextLikedOffset,
  nowPlaying,
  recentlyPlayed,
  setClientId,
  type SpotifyTrack,
} from '../lib/spotify';

type View = 'recent' | 'liked' | 'charts';

const VIEWS: { id: View; label: string }[] = [
  { id: 'recent', label: 'Recent' },
  { id: 'liked', label: 'Liked' },
  { id: 'charts', label: 'UK Charts' },
];

// The Spotify Top 50 - UK. It's editorial, so the Web API refuses to return its
// tracks to a new app — but this universal link still opens it in the Spotify app.
const SPOTIFY_UK_TOP50 = 'https://open.spotify.com/playlist/37i9dQZEVXbLnolsZ8PSNw';

function TrackRow({ track, hint }: { track: SpotifyTrack; hint?: string }) {
  const navigate = useNavigate();
  return (
    <button
      onClick={() => navigate(`/?q=${encodeURIComponent(`${track.artist} ${track.name}`)}`)}
      className="flex w-full items-center gap-3 px-4 py-2.5 text-left transition-colors active:bg-line/40"
    >
      {track.image ? (
        <img src={track.image} alt="" className="h-11 w-11 rounded-lg object-cover" loading="lazy" />
      ) : (
        <div className="h-11 w-11 rounded-lg bg-line" />
      )}
      <div className="min-w-0 flex-1">
        <div className="truncate font-medium">{track.name}</div>
        <div className="truncate text-sm text-faint">{track.artist}</div>
      </div>
      {hint && <span className="shrink-0 text-xs text-faint">{hint}</span>}
      <span className="shrink-0 text-accent">→</span>
    </button>
  );
}

function ChartRow({ t }: { t: ChartTrack }) {
  const navigate = useNavigate();
  const song = titleCase(t.song);
  const artist = titleCase(t.artist);
  return (
    <button
      onClick={() => navigate(`/?q=${encodeURIComponent(`${artist} ${song}`)}`)}
      className="flex w-full items-center gap-3 px-3 py-2.5 text-left transition-colors active:bg-line/40"
    >
      <span className="w-6 shrink-0 text-center font-mono text-sm font-semibold tabular-nums text-faint">
        {t.position}
      </span>
      {t.image ? (
        <img src={t.image} alt="" className="h-11 w-11 rounded-lg object-cover" loading="lazy" />
      ) : (
        <div className="h-11 w-11 rounded-lg bg-line" />
      )}
      <div className="min-w-0 flex-1">
        <div className="truncate font-medium">{song}</div>
        <div className="truncate text-sm text-faint">{artist}</div>
      </div>
      <span className="shrink-0 text-accent">→</span>
    </button>
  );
}

function Setup({ onDone }: { onDone: () => void }) {
  const [id, setId] = useState('');
  return (
    <div className="space-y-4 text-sm text-ink">
      <p>
        One-time setup — JustChords talks to Spotify directly from your device, so you need your
        own (free) Spotify app:
      </p>
      <ol className="list-decimal space-y-2 pl-5">
        <li>
          Open{' '}
          <a
            className="text-accent underline"
            href="https://developer.spotify.com/dashboard"
            target="_blank"
            rel="noreferrer"
          >
            developer.spotify.com/dashboard
          </a>{' '}
          and create an app (any name).
        </li>
        <li>
          In the app settings, add this exact Redirect URI:
          <code className="mt-1 block break-all rounded bg-raised p-2 font-mono text-xs">
            {location.origin}/callback
          </code>
        </li>
        <li>Enable the “Web API”, then copy the Client ID and paste it here:</li>
      </ol>
      <input
        value={id}
        onChange={(e) => setId(e.target.value)}
        placeholder="Spotify Client ID"
        className="w-full rounded-xl border border-line bg-raised px-4 py-3 font-mono text-sm outline-none focus:border-accent"
      />
      <button
        disabled={id.trim().length < 16}
        onClick={() => {
          setClientId(id);
          onDone();
        }}
        className="w-full rounded-xl bg-accent py-3 font-semibold text-on-accent transition active:scale-[0.99] disabled:opacity-40"
      >
        Save
      </button>
    </div>
  );
}

export default function Spotify() {
  const [params, setParams] = useSearchParams();
  const queryClient = useQueryClient();
  const [connected, setConnected] = useState(isConnected());
  const [hasClientId, setHasClientId] = useState(getClientId() !== null);
  const [view, setView] = useState<View>(() => (isConnected() ? 'recent' : 'charts'));
  const [authError, setAuthError] = useState<string | null>(null);

  // OAuth redirect lands on /callback?code=…
  useEffect(() => {
    const code = params.get('code');
    if (!code) return;
    completeLogin(code)
      .then(() => {
        setConnected(true);
        setView('recent');
        setParams({}, { replace: true });
      })
      .catch((e: Error) => setAuthError(e.message));
  }, [params, setParams]);

  const recent = useQuery({
    queryKey: ['spotify', 'recent'],
    queryFn: recentlyPlayed,
    enabled: connected && view === 'recent',
  });
  const liked = useInfiniteQuery({
    queryKey: ['spotify', 'liked'],
    queryFn: ({ pageParam }) => likedSongs(pageParam),
    initialPageParam: 0,
    getNextPageParam: nextLikedOffset,
    enabled: connected && view === 'liked',
  });
  const likedTracks = useMemo(() => liked.data?.pages.flatMap((p) => p.tracks) ?? [], [liked.data]);
  const charts = useQuery({
    queryKey: ['charts', 'uk'],
    queryFn: api.ukChart,
    enabled: view === 'charts',
    staleTime: 60 * 60 * 1000,
  });
  const current = useQuery({
    queryKey: ['spotify', 'now'],
    queryFn: nowPlaying,
    enabled: connected,
    refetchInterval: 30_000,
  });

  // Pull the next page in as the end of the list comes into view. The margin
  // starts the fetch a screen early, so scrolling rarely stalls.
  const sentinel = useRef<HTMLDivElement>(null);
  const { hasNextPage, isFetchingNextPage, fetchNextPage } = liked;
  useEffect(() => {
    const el = sentinel.current;
    if (!el || view !== 'liked' || !hasNextPage) return;
    const io = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting && !isFetchingNextPage) fetchNextPage();
      },
      { rootMargin: '600px' },
    );
    io.observe(el);
    return () => io.disconnect();
  }, [view, hasNextPage, isFetchingNextPage, fetchNextPage]);

  return (
    <div className="mx-auto max-w-lg px-4 pb-24 safe-top">
      <div className="flex items-center justify-between py-4">
        <h1 className="font-display text-2xl font-semibold tracking-tight text-ink">Spotify</h1>
        {connected && (
          <button
            onClick={() => {
              disconnect();
              setConnected(false);
              queryClient.removeQueries({ queryKey: ['spotify'] });
            }}
            className="text-xs text-faint"
          >
            Disconnect
          </button>
        )}
      </div>

      {authError && <p className="pb-3 text-sm text-danger">{authError}</p>}

      {connected && current.data && (
        <div className="card fade-up mb-4 pb-1">
          <div className="px-4 pt-3 text-[10px] font-semibold uppercase tracking-wider text-good">
            Now playing
          </div>
          <TrackRow track={current.data} />
        </div>
      )}

      {/* View switcher — charts work without connecting; library needs Spotify. */}
      <div className="mb-3 flex rounded-full bg-raised p-1 text-sm">
        {VIEWS.map((v) => (
          <button
            key={v.id}
            onClick={() => setView(v.id)}
            className={`flex-1 rounded-full py-1.5 font-medium transition-colors duration-200 ${
              view === v.id ? 'bg-accent text-on-accent shadow-sm' : 'text-faint'
            }`}
          >
            {v.label}
          </button>
        ))}
      </div>

      {view === 'charts' ? (
        <>
          <a
            href={SPOTIFY_UK_TOP50}
            target="_blank"
            rel="noreferrer"
            className="mb-3 flex items-center justify-center gap-1.5 rounded-full border border-line py-2 text-xs font-medium text-faint transition active:bg-raised active:text-ink"
          >
            Open the UK Top 50 in Spotify
            <ExternalIcon />
          </a>

          {charts.isLoading && <p className="py-4 text-sm text-faint">Loading the chart…</p>}
          {charts.error && (
            <p className="py-4 text-sm text-danger">{(charts.error as Error).message}</p>
          )}
          {charts.data && (
            <>
              {charts.data.stale && (
                <p className="pb-2 text-xs text-accent">
                  Official Charts unreachable — showing the last saved chart.
                </p>
              )}
              <div className="card fade-up">
                <div className="divide-y divide-line/50">
                  {charts.data.tracks.map((t) => (
                    <ChartRow key={t.position} t={t} />
                  ))}
                </div>
              </div>
              <p className="py-4 text-center text-xs text-faint">
                Official UK Singles Chart · top {charts.data.tracks.length}
              </p>
            </>
          )}
        </>
      ) : !hasClientId ? (
        <Setup onDone={() => setHasClientId(true)} />
      ) : !connected ? (
        <button
          onClick={() => beginLogin().catch((e: Error) => setAuthError(e.message))}
          className="w-full rounded-xl bg-[#1DB954] py-3 font-semibold text-[#0e1a13] transition active:scale-[0.99]"
        >
          Connect Spotify
        </button>
      ) : (
        <>
          {(view === 'recent' ? recent : liked).isLoading && (
            <p className="py-4 text-sm text-faint">Loading…</p>
          )}
          {(view === 'recent' ? recent : liked).error && (
            <p className="py-4 text-sm text-danger">
              {((view === 'recent' ? recent : liked).error as Error).message}
            </p>
          )}

          {((view === 'recent' && recent.data?.length) ||
            (view === 'liked' && likedTracks.length)) && (
            <div className="card fade-up">
              <div className="divide-y divide-line/50">
                {view === 'recent' && recent.data?.map((t, i) => <TrackRow key={i} track={t} />)}
                {view === 'liked' && likedTracks.map((t, i) => <TrackRow key={i} track={t} />)}
              </div>
            </div>
          )}

          {view === 'liked' && likedTracks.length > 0 && (
            <div ref={sentinel} className="py-4 text-center text-xs text-faint">
              {isFetchingNextPage
                ? 'Loading more…'
                : !hasNextPage && `All ${likedTracks.length} liked songs`}
            </div>
          )}
        </>
      )}
    </div>
  );
}
