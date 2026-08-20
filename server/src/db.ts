import Database from 'better-sqlite3';
import { mkdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const dataDir =
  process.env.DATA_DIR ?? join(dirname(fileURLToPath(import.meta.url)), '..', '..', 'data');
mkdirSync(dataDir, { recursive: true });

export const db = new Database(join(dataDir, 'justchords.db'));
db.pragma('journal_mode = WAL');

db.exec(`
  CREATE TABLE IF NOT EXISTS tabs (
    id INTEGER PRIMARY KEY,
    url TEXT NOT NULL,
    song TEXT,
    artist TEXT,
    rating REAL,
    votes INTEGER,
    payload TEXT,
    fetched_at INTEGER
  );
  CREATE TABLE IF NOT EXISTS search_cache (
    query TEXT PRIMARY KEY,
    payload TEXT NOT NULL,
    fetched_at INTEGER NOT NULL
  );
  CREATE TABLE IF NOT EXISTS favorites (
    tab_id INTEGER PRIMARY KEY REFERENCES tabs(id),
    added_at INTEGER NOT NULL
  );
`);

export interface TabRow {
  id: number;
  url: string;
  song: string | null;
  artist: string | null;
  rating: number | null;
  votes: number | null;
  payload: string | null;
  fetched_at: number | null;
}

const upsertTabStub = db.prepare(`
  INSERT INTO tabs (id, url, song, artist, rating, votes)
  VALUES (@id, @url, @song, @artist, @rating, @votes)
  ON CONFLICT(id) DO UPDATE SET
    url = excluded.url, song = excluded.song, artist = excluded.artist,
    rating = excluded.rating, votes = excluded.votes
`);

export function rememberTabs(
  tabs: { id: number; url: string; song: string; artist: string; rating: number; votes: number }[],
) {
  const tx = db.transaction((rows: typeof tabs) => {
    for (const row of rows) upsertTabStub.run(row);
  });
  tx(tabs);
}

export function getTab(id: number): TabRow | undefined {
  return db.prepare('SELECT * FROM tabs WHERE id = ?').get(id) as TabRow | undefined;
}

export function saveTabPayload(id: number, payload: unknown) {
  db.prepare('UPDATE tabs SET payload = ?, fetched_at = ? WHERE id = ?').run(
    JSON.stringify(payload),
    Date.now(),
    id,
  );
}

export function getSearchCache(query: string, maxAgeMs: number): unknown | undefined {
  const row = db
    .prepare('SELECT payload, fetched_at FROM search_cache WHERE query = ?')
    .get(query) as { payload: string; fetched_at: number } | undefined;
  if (!row || Date.now() - row.fetched_at > maxAgeMs) return undefined;
  return JSON.parse(row.payload);
}

export function saveSearchCache(query: string, payload: unknown) {
  db.prepare(
    'INSERT INTO search_cache (query, payload, fetched_at) VALUES (?, ?, ?) ON CONFLICT(query) DO UPDATE SET payload = excluded.payload, fetched_at = excluded.fetched_at',
  ).run(query, JSON.stringify(payload), Date.now());
}

export function listFavorites(): (TabRow & { added_at: number })[] {
  return db
    .prepare(
      'SELECT t.*, f.added_at FROM favorites f JOIN tabs t ON t.id = f.tab_id ORDER BY f.added_at DESC',
    )
    .all() as (TabRow & { added_at: number })[];
}

export function addFavorite(tabId: number) {
  db.prepare('INSERT OR IGNORE INTO favorites (tab_id, added_at) VALUES (?, ?)').run(
    tabId,
    Date.now(),
  );
}

export function removeFavorite(tabId: number) {
  db.prepare('DELETE FROM favorites WHERE tab_id = ?').run(tabId);
}
