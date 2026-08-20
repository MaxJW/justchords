import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { api } from '../lib/api';
import { recordView } from '../lib/history';
import { isTabArt } from '../lib/chordpro';
import { defaultPreferFlats, transposeKey } from '../lib/transpose';
import ChordSheet from '../components/ChordSheet';
import PianoChord from '../components/PianoChord';
import { ExternalIcon, PauseIcon, PinIcon, PlayIcon } from '../components/icons';

function usePersistedState<T>(key: string, initial: T) {
  const [value, setValue] = useState<T>(() => {
    try {
      const raw = localStorage.getItem(key);
      return raw !== null ? (JSON.parse(raw) as T) : initial;
    } catch {
      return initial;
    }
  });
  useEffect(() => {
    localStorage.setItem(key, JSON.stringify(value));
  }, [key, value]);
  return [value, setValue] as const;
}

function useWakeLock() {
  useEffect(() => {
    let lock: WakeLockSentinel | null = null;
    const acquire = async () => {
      try {
        lock = await navigator.wakeLock?.request('screen');
      } catch {
        /* not critical */
      }
    };
    acquire();
    const onVisible = () => document.visibilityState === 'visible' && acquire();
    document.addEventListener('visibilitychange', onVisible);
    return () => {
      document.removeEventListener('visibilitychange', onVisible);
      lock?.release().catch(() => {});
    };
  }, []);
}

function useAutoScroll() {
  const [speed, setSpeed] = useState(0); // 0 = off, 1..5
  useEffect(() => {
    if (speed === 0) return;
    // rAF with fractional-pixel accumulation scrolls silk-smooth at low speeds.
    const pxPerSec = 11 * speed;
    let raf = 0;
    let acc = 0;
    let last = performance.now();
    const step = (now: number) => {
      acc += ((now - last) / 1000) * pxPerSec;
      last = now;
      if (acc >= 1) {
        const whole = Math.floor(acc);
        window.scrollBy(0, whole);
        acc -= whole;
      }
      raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [speed]);
  return { speed, setSpeed };
}

export default function Song() {
  const { id } = useParams();
  const navigate = useNavigate();
  const tabId = Number(id);
  const queryClient = useQueryClient();

  const { data, error, isLoading } = useQuery({
    queryKey: ['tab', tabId],
    queryFn: () => api.tab(tabId),
    staleTime: Infinity,
  });
  const tab = data?.tab;

  const [params] = useSearchParams();
  const [semitones, setSemitones] = usePersistedState(`transpose:${tabId}`, 0);
  // Deep link ?t=N overrides the remembered transpose once, e.g. /song/123?t=2
  useEffect(() => {
    const t = Number(params.get('t'));
    if (params.has('t') && Number.isInteger(t) && t >= -11 && t <= 11) setSemitones(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const [flatOverride, setFlatOverride] = useState<boolean | null>(null);
  // Text size is one shared preference across every song (fontGlobal). A song
  // can opt out with its own pinned size (fontPin) — pinning wins for that song
  // only, and unpinning rejoins the global size.
  const [fontGlobal, setFontGlobal] = usePersistedState<number | null>('fontSize:global', null);
  const [fontPin, setFontPin] = usePersistedState<number | null>(`fontPin:${tabId}`, null);
  const pinned = fontPin !== null;

  // Default text size: fit the song's longest line to the viewport, within reason.
  // Tablature is excluded — it scrolls in its own block, so one wide riff should
  // no longer shrink the whole song.
  const autoSize = useMemo(() => {
    if (!tab) return 14;
    const maxLen = Math.max(
      1,
      ...tab.content
        .replace(/\[\/?tab]|\[\/?ch]/g, '')
        .split('\n')
        .filter((l) => !isTabArt(l))
        .map((l) => l.length),
    );
    const width = Math.min(window.innerWidth, 512) - 32;
    return Math.max(10, Math.min(16, Math.floor(width / (maxLen * 0.602))));
  }, [tab]);
  const fontSize = fontPin ?? fontGlobal ?? autoSize;
  // A±  edits whichever level is in charge: the pinned song, else everyone.
  const setFontSize = (delta: number) => {
    const next = Math.max(9, Math.min(24, fontSize + delta));
    (pinned ? setFontPin : setFontGlobal)(next);
  };
  // Pin: give this song its own size (seeded from what's on screen). Unpin: drop
  // back to the shared global size.
  const togglePin = () => setFontPin(pinned ? null : fontSize);
  const [activeChord, setActiveChord] = useState<string | null>(null);
  const { speed, setSpeed } = useAutoScroll();
  useWakeLock();

  const preferFlats = flatOverride ?? defaultPreferFlats(tab?.key ?? null, semitones);

  const { data: favData } = useQuery({ queryKey: ['favorites'], queryFn: api.favorites });
  const isFavorite = favData?.favorites.some((f) => f.id === tabId) ?? false;
  const favMutation = useMutation({
    mutationFn: () => (isFavorite ? api.removeFavorite(tabId) : api.addFavorite(tabId)),
    onSettled: () => queryClient.invalidateQueries({ queryKey: ['favorites'] }),
  });

  const bump = useCallback(
    (d: number) => setSemitones((s) => Math.max(-11, Math.min(11, s + d))),
    [setSemitones],
  );

  // Remember this song for the home screen's "recently viewed".
  useEffect(() => {
    if (tab) recordView({ id: tab.id, song: tab.song, artist: tab.artist, key: tab.key });
  }, [tab]);

  // Show a compact bar with title + key once the big header scrolls away.
  const titleRef = useRef<HTMLDivElement>(null);
  const [compact, setCompact] = useState(false);
  useEffect(() => {
    const el = titleRef.current;
    if (!el) return;
    const io = new IntersectionObserver(([entry]) => setCompact(!entry.isIntersecting), {
      rootMargin: '-8px',
    });
    io.observe(el);
    return () => io.disconnect();
  }, [tab]);

  if (isLoading) {
    return <div className="p-8 text-center text-faint safe-top">Loading…</div>;
  }
  if (error || !tab) {
    return (
      <div className="p-8 text-center safe-top">
        <p className="text-danger">{(error as Error)?.message ?? 'Not found'}</p>
        <Link to="/" className="mt-4 inline-block text-accent">
          ← Back to search
        </Link>
      </div>
    );
  }

  const shownKey = tab.key ? transposeKey(tab.key, semitones, preferFlats) : null;
  // A universal link: opens the Spotify app straight onto this search if it is
  // installed, and the web player if not.
  const spotifyUrl = `https://open.spotify.com/search/${encodeURIComponent(
    `${tab.artist} ${tab.song}`,
  )}`;

  return (
    <div className="mx-auto max-w-lg px-4 pb-36 safe-top">
      {/* Compact bar once the title page scrolls away */}
      <div
        className={`fixed inset-x-0 top-0 z-40 border-b border-line bg-surface/95 backdrop-blur transition-all duration-200 safe-top ${
          compact ? 'translate-y-0 opacity-100' : 'pointer-events-none -translate-y-2 opacity-0'
        }`}
      >
        <div className="mx-auto flex max-w-lg items-center gap-2 px-2 py-2">
          <button
            onClick={() => navigate(-1)}
            aria-label="Back"
            className="rounded-lg p-1.5 text-faint active:text-ink"
          >
            <svg width="18" height="18" viewBox="0 0 20 20" fill="none" aria-hidden="true">
              <path
                d="M12.5 4l-6 6 6 6"
                stroke="currentColor"
                strokeWidth="1.8"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
          </button>
          <div className="min-w-0 flex-1 text-center">
            <span className="font-display truncate text-sm font-semibold text-ink">
              {tab.song}
            </span>
            {shownKey && (
              <span className="ml-2 font-mono text-xs text-faint">
                <span className="opacity-60">key</span>{' '}
                <span className="text-accent">{shownKey}</span>
              </span>
            )}
          </div>
          <span className="w-8" aria-hidden="true" />
        </div>
      </div>

      {/* Engraved title block, like a sheet-music title page */}
      <div ref={titleRef} className="relative pt-3 pb-5">
        <button
          onClick={() => navigate(-1)}
          aria-label="Back"
          className="absolute top-3 left-0 rounded-lg p-2 text-faint active:text-ink"
        >
          <svg width="20" height="20" viewBox="0 0 20 20" fill="none" aria-hidden="true">
            <path
              d="M12.5 4l-6 6 6 6"
              stroke="currentColor"
              strokeWidth="1.8"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </svg>
        </button>
        <button
          onClick={() => favMutation.mutate()}
          aria-label={isFavorite ? 'Remove favorite' : 'Add favorite'}
          className={`absolute top-3 right-0 rounded-lg p-2 ${
            isFavorite ? 'heart-pop text-accent' : 'text-faint'
          }`}
        >
          <svg
            width="20"
            height="20"
            viewBox="0 0 20 20"
            fill={isFavorite ? 'currentColor' : 'none'}
            aria-hidden="true"
          >
            <path
              d="M10 16.5S3 12.3 3 7.6C3 5.4 4.7 3.7 6.8 3.7c1.3 0 2.5.6 3.2 1.7.7-1.1 1.9-1.7 3.2-1.7 2.1 0 3.8 1.7 3.8 3.9 0 4.7-7 8.9-7 8.9z"
              stroke="currentColor"
              strokeWidth="1.6"
              strokeLinejoin="round"
            />
          </svg>
        </button>

        <div className="mx-10 text-center">
          <div className="pt-2 text-[11px] font-medium uppercase tracking-[0.18em] text-faint">
            {tab.artist}
          </div>
          <h1 className="font-display mt-1 text-[1.75rem] leading-tight font-semibold text-ink">
            {tab.song}
          </h1>
        </div>

        <div className="mt-4 flex items-center gap-3">
          <span className="h-px flex-1 bg-line" />
          <span className="font-mono text-[10px] uppercase tracking-[0.14em] text-faint">
            {shownKey && (
              <>
                Key <b className="font-semibold text-ink">{shownKey}</b>
              </>
            )}
            {tab.capo ? <span className="ml-3">Capo {tab.capo}</span> : null}
            {data?.cached && <span className="ml-3 text-good">saved</span>}
          </span>
          <span className="h-px flex-1 bg-line" />
        </div>

        <div className="mt-4 flex justify-center">
          <a
            href={spotifyUrl}
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center gap-1.5 rounded-full border border-line px-3.5 py-1.5 text-xs font-medium text-faint active:bg-raised active:text-ink"
          >
            Listen on Spotify
            <ExternalIcon />
          </a>
        </div>
      </div>

      <ChordSheet
        content={tab.content}
        semitones={semitones}
        preferFlats={preferFlats}
        fontSize={fontSize}
        onChordTap={setActiveChord}
      />

      {activeChord && <PianoChord chord={activeChord} onClose={() => setActiveChord(null)} />}

      <div className="theme-fade fixed inset-x-0 bottom-0 border-t border-line bg-surface/95 backdrop-blur safe-bottom">
        <div className="mx-auto flex max-w-lg items-center justify-between gap-2 px-3 py-2">
          {/* Transpose */}
          <div className="flex items-center gap-0.5">
            <button
              onClick={() => bump(-1)}
              className="h-9 w-9 rounded-lg bg-raised text-lg font-bold text-ink transition active:scale-95 active:bg-line"
              aria-label="Transpose down"
            >
              −
            </button>
            <button
              onClick={() => setSemitones(0)}
              className={`h-9 min-w-10 rounded-lg px-1 font-mono text-sm font-semibold tabular-nums transition active:scale-95 ${
                semitones !== 0 ? 'bg-accent text-on-accent' : 'bg-raised text-faint'
              }`}
              aria-label="Reset transpose"
            >
              {semitones > 0 ? `+${semitones}` : semitones}
            </button>
            <button
              onClick={() => bump(1)}
              className="h-9 w-9 rounded-lg bg-raised text-lg font-bold text-ink transition active:scale-95 active:bg-line"
              aria-label="Transpose up"
            >
              +
            </button>
            <button
              onClick={() => setFlatOverride(!preferFlats)}
              className="ml-0.5 h-9 w-8 rounded-lg bg-raised text-base text-ink transition active:scale-95 active:bg-line"
              aria-label="Toggle sharps or flats"
            >
              {preferFlats ? '♭' : '♯'}
            </button>
          </div>

          {/* Text size + auto-scroll */}
          <div className="flex items-center gap-0.5">
            <button
              onClick={() => setFontSize(-1)}
              className="h-9 w-8 rounded-lg bg-raised text-xs text-ink transition active:scale-95 active:bg-line"
              aria-label="Smaller text"
            >
              A−
            </button>
            <button
              onClick={() => setFontSize(1)}
              className="h-9 w-8 rounded-lg bg-raised text-base text-ink transition active:scale-95 active:bg-line"
              aria-label="Bigger text"
            >
              A+
            </button>
            <button
              onClick={togglePin}
              aria-pressed={pinned}
              className={`flex h-9 w-8 items-center justify-center rounded-lg transition active:scale-95 ${
                pinned ? 'bg-accent text-on-accent' : 'bg-raised text-faint active:bg-line'
              }`}
              aria-label={pinned ? 'Text size pinned to this song — tap to use the shared size' : 'Pin this text size to this song only'}
            >
              <PinIcon size={16} filled={pinned} />
            </button>
            <button
              onClick={() => setSpeed(speed === 0 ? 2 : 0)}
              className={`ml-0.5 flex h-9 w-9 items-center justify-center rounded-lg transition active:scale-95 ${
                speed > 0 ? 'bg-accent text-on-accent' : 'bg-raised text-ink active:bg-line'
              }`}
              aria-label="Toggle auto-scroll"
            >
              {speed > 0 ? <PauseIcon size={18} /> : <PlayIcon size={18} />}
            </button>
            {speed > 0 && (
              <button
                onClick={() => setSpeed((speed % 5) + 1)}
                className="h-9 w-8 rounded-lg bg-raised font-mono text-sm tabular-nums text-ink transition active:scale-95"
                aria-label="Auto-scroll speed"
              >
                {speed}×
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
