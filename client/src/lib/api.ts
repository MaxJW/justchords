export interface SearchResult {
  id: number;
  song: string;
  artist: string;
  version: number;
  votes: number;
  rating: number;
  url: string;
}

export interface Tab {
  id: number;
  song: string;
  artist: string;
  rating: number;
  votes: number;
  key: string | null;
  capo: number | null;
  tuning: string | null;
  url: string;
  content: string;
}

export interface ChartTrack {
  position: number;
  song: string;
  artist: string;
  image: string | null;
}

export interface Favorite {
  id: number;
  song: string;
  artist: string;
  rating: number;
  votes: number;
  added_at: number;
  offline: boolean;
}

async function request<T>(input: string, init?: RequestInit): Promise<T> {
  const res = await fetch(input, init);
  if (!res.ok) {
    const body = (await res.json().catch(() => ({}))) as { error?: string };
    throw new Error(body.error ?? `HTTP ${res.status}`);
  }
  return res.json() as Promise<T>;
}

export const api = {
  search: (q: string) =>
    request<{ results: SearchResult[]; stale?: boolean }>(
      `/api/search?q=${encodeURIComponent(q)}`,
    ),
  tab: (id: number) => request<{ tab: Tab; cached: boolean }>(`/api/tab/${id}`),
  ukChart: () =>
    request<{ tracks: ChartTrack[]; cached: boolean; stale?: boolean }>('/api/charts/uk'),
  favorites: () => request<{ favorites: Favorite[] }>('/api/favorites'),
  addFavorite: (id: number) => request<{ ok: true }>(`/api/favorites/${id}`, { method: 'PUT' }),
  removeFavorite: (id: number) =>
    request<{ ok: true }>(`/api/favorites/${id}`, { method: 'DELETE' }),
};
