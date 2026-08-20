import { gotScraping } from 'got-scraping';
import * as cheerio from 'cheerio';

// The Official UK Singles Chart. It sits behind CloudFront, which 403s a plain
// request — got-scraping's browser TLS/header impersonation gets through, the
// same trick the UG scraper relies on. Titles/artists come through in all-caps;
// we leave them raw here and prettify for display on the client.
const CHART_URL = 'https://www.officialcharts.com/charts/singles-chart/';

export interface ChartTrack {
  position: number;
  song: string;
  artist: string;
  image: string | null;
}

export async function fetchUkChart(): Promise<ChartTrack[]> {
  const res = await gotScraping.get(CHART_URL, { timeout: { request: 25_000 } });
  if (res.statusCode !== 200) {
    throw new Error(`Official Charts returned HTTP ${res.statusCode}`);
  }

  const $ = cheerio.load(res.body);
  const tracks: ChartTrack[] = [];
  $('.chart-item-content').each((_, el) => {
    const $el = $(el);
    const position = Number($el.find('.position .chart-key strong').first().text().trim());
    const song = $el.find('a.chart-name').text().trim();
    const artist = $el.find('a.chart-artist').text().trim();
    const image = $el.find('img.chart-image-small').attr('src') ?? null;
    if (song && artist && Number.isFinite(position)) {
      tracks.push({ position, song, artist, image });
    }
  });

  if (tracks.length === 0) {
    throw new Error('No chart items parsed (officialcharts.com layout may have changed)');
  }
  return tracks;
}
