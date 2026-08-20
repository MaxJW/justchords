// Spotify Authorization Code + PKCE, fully client-side (no secret needed).
// The user supplies their own Client ID from developer.spotify.com/dashboard.

const SCOPES = 'user-library-read user-read-recently-played user-read-currently-playing';
const AUTH_URL = 'https://accounts.spotify.com/authorize';
const TOKEN_URL = 'https://accounts.spotify.com/api/token';
const API = 'https://api.spotify.com/v1';

interface TokenSet {
  access_token: string;
  refresh_token: string;
  expires_at: number;
}

export interface SpotifyTrack {
  name: string;
  artist: string;
  album: string;
  image: string | null;
  playedAt?: string;
}

export function getClientId(): string | null {
  return localStorage.getItem('spotify:client_id');
}

export function setClientId(id: string) {
  localStorage.setItem('spotify:client_id', id.trim());
}

function redirectUri() {
  return `${location.origin}/callback`;
}

function loadTokens(): TokenSet | null {
  const raw = localStorage.getItem('spotify:tokens');
  return raw ? (JSON.parse(raw) as TokenSet) : null;
}

function saveTokens(t: { access_token: string; refresh_token?: string; expires_in: number }) {
  const prev = loadTokens();
  const set: TokenSet = {
    access_token: t.access_token,
    refresh_token: t.refresh_token ?? prev?.refresh_token ?? '',
    expires_at: Date.now() + (t.expires_in - 60) * 1000,
  };
  localStorage.setItem('spotify:tokens', JSON.stringify(set));
}

export function isConnected(): boolean {
  return loadTokens() !== null;
}

export function disconnect() {
  localStorage.removeItem('spotify:tokens');
}

function base64url(bytes: Uint8Array): string {
  return btoa(String.fromCharCode(...bytes))
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
    .replace(/=+$/, '');
}

export async function beginLogin() {
  const clientId = getClientId();
  if (!clientId) throw new Error('Set your Spotify Client ID first');

  const verifier = base64url(crypto.getRandomValues(new Uint8Array(48)));
  sessionStorage.setItem('spotify:verifier', verifier);
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(verifier));
  const challenge = base64url(new Uint8Array(digest));

  const params = new URLSearchParams({
    client_id: clientId,
    response_type: 'code',
    redirect_uri: redirectUri(),
    scope: SCOPES,
    code_challenge_method: 'S256',
    code_challenge: challenge,
  });
  location.href = `${AUTH_URL}?${params}`;
}

export async function completeLogin(code: string) {
  const clientId = getClientId();
  const verifier = sessionStorage.getItem('spotify:verifier');
  if (!clientId || !verifier) throw new Error('Login state lost — try connecting again');

  const res = await fetch(TOKEN_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      client_id: clientId,
      grant_type: 'authorization_code',
      code,
      redirect_uri: redirectUri(),
      code_verifier: verifier,
    }),
  });
  if (!res.ok) throw new Error(`Token exchange failed (HTTP ${res.status})`);
  saveTokens(await res.json());
  sessionStorage.removeItem('spotify:verifier');
}

async function accessToken(): Promise<string> {
  const tokens = loadTokens();
  if (!tokens) throw new Error('Not connected to Spotify');
  if (Date.now() < tokens.expires_at) return tokens.access_token;

  const res = await fetch(TOKEN_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      client_id: getClientId() ?? '',
      grant_type: 'refresh_token',
      refresh_token: tokens.refresh_token,
    }),
  });
  if (!res.ok) {
    disconnect();
    throw new Error('Spotify session expired — please reconnect');
  }
  saveTokens(await res.json());
  return loadTokens()!.access_token;
}

async function get<T>(path: string): Promise<T> {
  const token = await accessToken();
  const res = await fetch(`${API}${path}`, { headers: { Authorization: `Bearer ${token}` } });
  if (res.status === 204) return null as T;
  if (!res.ok) throw new Error(`Spotify API error (HTTP ${res.status})`);
  return res.json() as Promise<T>;
}

interface RawTrack {
  name: string;
  artists: { name: string }[];
  album: { name: string; images: { url: string }[] };
}

function toTrack(t: RawTrack, playedAt?: string): SpotifyTrack {
  return {
    name: t.name,
    artist: t.artists.map((a) => a.name).join(', '),
    album: t.album.name,
    image: t.album.images.at(-1)?.url ?? null,
    playedAt,
  };
}

export async function recentlyPlayed(): Promise<SpotifyTrack[]> {
  const data = await get<{ items: { track: RawTrack; played_at: string }[] }>(
    '/me/player/recently-played?limit=50',
  );
  const seen = new Set<string>();
  const out: SpotifyTrack[] = [];
  for (const item of data.items) {
    const key = `${item.track.name}|${item.track.artists[0]?.name}`;
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(toTrack(item.track, item.played_at));
  }
  return out;
}

export const LIKED_PAGE_SIZE = 50;

export async function likedSongs(offset = 0): Promise<{ tracks: SpotifyTrack[]; total: number }> {
  const data = await get<{ items: { track: RawTrack }[]; total: number }>(
    `/me/tracks?limit=${LIKED_PAGE_SIZE}&offset=${offset}`,
  );
  return { tracks: data.items.map((i) => toTrack(i.track)), total: data.total };
}

/**
 * Offset of the next page of liked songs, or undefined when they are all in.
 * Counting what actually arrived (rather than multiplying by the page size)
 * keeps it correct if Spotify ever returns a short page.
 */
export function nextLikedOffset(
  lastPage: { tracks: SpotifyTrack[]; total: number },
  allPages: { tracks: SpotifyTrack[]; total: number }[],
): number | undefined {
  const loaded = allPages.reduce((n, page) => n + page.tracks.length, 0);
  if (loaded === 0) return undefined;
  return loaded < lastPage.total ? loaded : undefined;
}

export async function nowPlaying(): Promise<SpotifyTrack | null> {
  const data = await get<{ item: RawTrack | null } | null>('/me/player/currently-playing');
  return data?.item ? toTrack(data.item) : null;
}
