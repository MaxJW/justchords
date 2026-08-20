# JustChords 🎵

A self-hosted, ad-free chord sheet app. Search any song, get lyrics + chords,
transpose freely, and install it to your phone's home screen as a PWA.

Built because every chord site buries the song under ads and paywalls the
transpose button.

- **No ads, no paywall** — transpose, auto-scroll and font size are all free.
- **Works offline, survives outages** — every song you open is cached forever in
  a local SQLite database. Favorites are always available, even if the upstream
  site is down.
- **Piano-friendly** — tap any chord to see its notes on a keyboard diagram.
- **Spotify integration** — jump from your recently played or liked songs
  straight to their chords, plus a *Listen on Spotify* button on every song.
- **UK Charts** — the live Official UK Singles Chart, one tap to any song's
  chords. Works with no login at all.
- **Installable PWA** — standalone fullscreen app on iOS and Android.

## Screenshots

<table>
  <tr>
    <td align="center" width="50%">
      <img src="docs/screenshots/search.png" width="320" alt="Search results for Fleetwood Mac, each version showing its rating and vote count">
      <br><sub><b>Search</b> — every version, ranked by votes</sub>
    </td>
    <td align="center" width="50%">
      <img src="docs/screenshots/song.png" width="320" alt="Chord sheet for Mr Blue Sky with chords above the lyrics">
      <br><sub><b>Chord sheet</b> — transpose, capo and text size along the bottom</sub>
    </td>
  </tr>
  <tr>
    <td align="center" width="50%">
      <img src="docs/screenshots/piano.png" width="320" alt="Piano keyboard diagram showing the notes F, A and C highlighted for an F chord">
      <br><sub><b>Tap any chord</b> — see its notes on a keyboard</sub>
    </td>
    <td align="center" width="50%">
      <img src="docs/screenshots/charts.png" width="320" alt="The Official UK Singles Chart with album artwork, one tap to each song's chords">
      <br><sub><b>UK Charts</b> — live, and no Spotify login needed</sub>
    </td>
  </tr>
</table>


## Quick start (local)

Requires **Node.js 22+** and a C toolchain (`better-sqlite3` compiles from
source if there's no prebuilt binary for your platform).

```bash
git clone https://github.com/MaxJW/justchords.git
cd justchords
npm install
npm run dev
```

That starts both halves:

| | |
|---|---|
| **http://localhost:5173** | Vite dev server — **open this one**. Proxies `/api` to the server. |
| http://127.0.0.1:8787 | The Hono API server. |

Other scripts:

```bash
npm test     # vitest — transpose, ChordPro parser, Spotify helpers
npm run build  # production build of the client into client/dist
npm start      # run the server alone; serves client/dist if it exists
```

A `data/justchords.db` SQLite file is created on first run. It's gitignored —
it holds your cache and favorites.

## Run with Docker

```bash
docker compose up -d --build
```

Then open **http://127.0.0.1:8787**. Both client and server are built inside the
image (multi-stage: Vite build + `tsc`, then a runtime stage with production
deps only), so the host needs no Node toolchain.

`./data` is bind-mounted to `/data` in the container — that's the permanent
cache and your favorites. Back up that folder and you've backed up everything
that matters.

> The first build takes several minutes on a Raspberry Pi, because
> `better-sqlite3` compiles from source for arm64. Later builds hit the layer
> cache.

## Configuration

All optional — the defaults work out of the box.

| Variable | Default | Purpose |
|---|---|---|
| `PORT` | `8787` | Port the server listens on. |
| `DATA_DIR` | `./data` | Where `justchords.db` lives. |
| `CLIENT_DIST` | `client/dist` | Built PWA to serve. If missing, the server runs API-only. |

There are **no API keys or secrets** to configure. Spotify uses Authorization
Code + PKCE entirely in the browser (see below), and both scrapers are
unauthenticated.

## How it works

```
  Browser / phone PWA
          │
          ▼
  Hono server (:8787)
    ├─ serves the built React app
    ├─ /api/search      ──► scrapes Ultimate Guitar
    ├─ /api/tab/:id     ──► scrapes Ultimate Guitar
    ├─ /api/charts/uk   ──► scrapes Official Charts
    └─ SQLite ──► permanent tab cache + favorites
```

The server is a thin caching proxy. Every scrape is written to SQLite and served
from there afterwards, so a given song is fetched from upstream at most once a
week — and if upstream is unreachable, stale cache is served rather than an
error.

### API

| Route | |
|---|---|
| `GET /api/health` | Liveness check. |
| `GET /api/search?q=` | Search chords. Cached 24h, falls back to stale cache. |
| `GET /api/tab/:id` | A single chord sheet. Cached forever, refreshed in the background after 7 days. Pass `?url=` for an id the server hasn't seen. |
| `GET /api/charts/uk` | Official UK Singles Chart. Cached 6h. |
| `GET /api/favorites` | List favorites. |
| `PUT /api/favorites/:id` | Add a favorite. |
| `DELETE /api/favorites/:id` | Remove a favorite. |

### Project layout

```
server/src/
  index.ts       Hono routes, caching policy, static file serving
  db.ts          SQLite schema + queries
  charts.ts      Official Charts scraper
  ug/scraper.ts  Ultimate Guitar scraper
client/src/
  pages/         Search, Song, Favorites, Spotify
  components/    ChordSheet, PianoChord, ThemePicker, PageHeader
  lib/           transpose, chordpro parser, spotify PKCE, theme, api
```

## Spotify setup (optional)

The app works fully without this — it only adds the *recently played / liked
songs* tab.

1. Go to [developer.spotify.com/dashboard](https://developer.spotify.com/dashboard)
   and create an app (any name, tick **Web API**).
2. Add a Redirect URI matching wherever you run it, with `/callback` on the end:
   - `http://127.0.0.1:5173/callback` for local dev
   - `https://your-host/callback` for your deployment
3. Copy the **Client ID**, open the Spotify tab in JustChords, and paste it in.
4. Tap **Connect Spotify** and approve.

Tokens and the client ID live only in your browser's `localStorage` — this is
Authorization Code + PKCE, so there's no client secret and the server never sees
your Spotify credentials.

Leave the Spotify app in "development mode"; that's fine for personal use, since
the account that owns the app can always use it.

## Deploying to a home server

Two things shape the deployment:

1. **The scraper needs a residential IP.** Ultimate Guitar blocks datacenter
   ranges, so this runs at home rather than on a VPS.
2. **You probably don't want it on the public internet.** It's a personal app
   with no auth.

The setup this was built for is a Raspberry Pi running the Docker Compose stack,
reachable only over [Tailscale](https://tailscale.com):

```bash
# On the Pi, once — publishes to the tailnet only:
sudo tailscale serve --bg --https=443 http://127.0.0.1:8787
```

That gives you `https://<host>.<your-tailnet>.ts.net`, reachable from any device
signed into the same tailnet, from anywhere. HTTPS matters: the service worker
(offline mode) and Spotify login both require a secure context.

Defence in depth — `compose.yaml` publishes the container port on
`127.0.0.1:8787` only, so Docker never opens it on the LAN. Tailscaled is the
only process accepting outside traffic. Note that `tailscale serve` is tailnet
only; `tailscale funnel` is what would make it public, so leave that off and
check with `tailscale funnel status`.

Deploy changes with rsync + a rebuild:

```bash
rsync -az --delete --exclude node_modules --exclude dist --exclude data --exclude .git \
  ./ pi:/opt/stacks/justchords/
ssh pi 'cd /opt/stacks/justchords && docker compose up -d --build'
```

`restart: unless-stopped` plus Docker enabled at boot means a reboot brings it
all back on its own — the Tailscale Serve config persists in tailscaled too.

### Install on a phone

Open the HTTPS URL in Safari or Chrome → Share → **Add to Home Screen**. It
opens fullscreen like a native app.

## Implementation notes

- **Long lines wrap instead of scrolling sideways.** `buildSheet` turns each
  line into per-word boxes that carry their own chord, splitting a word wherever
  a chord lands mid-word. Tablature is the exception — it keeps its columns and
  gets a horizontal scroller of its own.
- **Scraping is isolated.** If Ultimate Guitar changes their page format, only
  `server/src/ug/scraper.ts` needs updating, and everything already cached keeps
  working regardless. Both scrapers read the JSON blob the page embeds for its
  own client-side app rather than parsing rendered HTML.
- **Official Charts sits behind CloudFront**, which 403s a plain `fetch`.
  `got-scraping`'s browser impersonation gets through. The result is cached
  under a leading-space sentinel key in `search_cache` that can't collide with a
  user query, since real queries are trimmed and lowercased.
- **Spotify's editorial "Top 50 – UK" playlist can't be used** — the Web API
  blocks editorial and algorithmic playlists for apps created after Nov 2024 —
  which is why the chart is scraped. The charts tab still deep-links to the
  playlist in the Spotify app.
- **Text size** is one shared setting across every song (`fontSize:global`). The
  A−/A+ buttons change it everywhere; 📌 pins a per-song size (`fontPin:<id>`)
  that overrides it for that song only.
- **Deep link trick**: `/song/<id>?t=2` opens a song pre-transposed +2.
- **App icon**: `client/public/favicon.svg` is the single source. Edit it, then
  `npm run icons -w client` regenerates the PNGs (needs `rsvg-convert`). iOS
  bakes the icon in at install time — to see a change, delete the home-screen
  icon and add it again.

## Disclaimer

This is a personal project, built for personal use. It scrapes Ultimate Guitar
and Official Charts, which is very likely against their terms of service. Chord
and lyric content belongs to its respective rights holders — none of it is
included in this repository, and the cache is only ever populated by songs you
personally look up.

Please don't deploy this publicly or point it at anything at scale. Be a good
citizen: the caching here exists partly so that upstream gets hit as little as
possible.

## License

[MIT](LICENSE) — applies to the code in this repository only.
