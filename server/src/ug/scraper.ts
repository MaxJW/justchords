import { gotScraping } from 'got-scraping';
import * as cheerio from 'cheerio';

const SEARCH_URL = 'https://www.ultimate-guitar.com/search.php';
const CHORDS_TYPE = 300;

export interface SearchResult {
  id: number;
  song: string;
  artist: string;
  version: number;
  votes: number;
  rating: number;
  url: string;
}

export interface TabPayload {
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

/** Fetch a UG page and return the decoded js-store JSON blob. */
async function fetchStore(url: string): Promise<any> {
  const res = await gotScraping.get(url, { timeout: { request: 20_000 } });
  if (res.statusCode !== 200) {
    throw new Error(`UG returned HTTP ${res.statusCode} for ${url}`);
  }
  const $ = cheerio.load(res.body);
  const raw = $('div.js-store').attr('data-content');
  if (!raw) throw new Error(`No js-store data found at ${url} (page layout may have changed)`);
  return JSON.parse(raw);
}

export async function searchChords(query: string): Promise<SearchResult[]> {
  const url = `${SEARCH_URL}?title=${encodeURIComponent(query)}&type=${CHORDS_TYPE}`;
  const store = await fetchStore(url);
  const results: any[] = store?.store?.page?.data?.results ?? [];
  return results
    .filter(
      (r) =>
        r.type === 'Chords' &&
        r.marketing_type === undefined &&
        typeof r.id === 'number' &&
        typeof r.tab_url === 'string',
    )
    .map((r) => ({
      id: r.id,
      song: r.song_name,
      artist: r.artist_name,
      version: r.version ?? 1,
      votes: r.votes ?? 0,
      rating: r.rating ?? 0,
      url: r.tab_url,
    }))
    .sort((a, b) => b.votes - a.votes);
}

export async function fetchTab(url: string): Promise<TabPayload> {
  const store = await fetchStore(url);
  const data = store?.store?.page?.data;
  const tab = data?.tab;
  const view = data?.tab_view;
  const content = view?.wiki_tab?.content;
  if (!tab || typeof content !== 'string') {
    throw new Error(`Unexpected tab page structure at ${url}`);
  }
  return {
    id: tab.id,
    song: tab.song_name,
    artist: tab.artist_name,
    rating: tab.rating ?? 0,
    votes: tab.votes ?? 0,
    key: tab.tonality_name || view?.meta?.tonality || null,
    capo: view?.meta?.capo ?? null,
    tuning: view?.meta?.tuning?.value ?? null,
    url: tab.tab_url ?? url,
    content,
  };
}
