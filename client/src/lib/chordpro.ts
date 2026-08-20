// Parses Ultimate Guitar wiki_tab markup: [tab]...[/tab] blocks group a chord
// line with its lyric line; [ch]C[/ch] marks chords; [Verse]/[Chorus] etc. are
// section headers on their own line.

export interface ChordSpan {
  /** Column (0-based) where this chord starts, in markup-stripped coordinates. */
  col: number;
  chord: string;
}

export type SongLine =
  | { kind: 'section'; name: string }
  | { kind: 'chords'; spans: ChordSpan[]; text: string }
  | { kind: 'lyric'; text: string }
  | { kind: 'blank' };

const SECTION_RE = /^\[([^\][]+)]\s*$/;
const CH_RE = /\[ch]([^[]+)\[\/ch]/g;

function parseLine(line: string): SongLine {
  if (line.trim() === '') return { kind: 'blank' };

  if (!line.includes('[ch]')) {
    const section = line.match(SECTION_RE);
    if (section) return { kind: 'section', name: section[1] };
    return { kind: 'lyric', text: line };
  }

  const spans: ChordSpan[] = [];
  let text = '';
  let last = 0;
  for (const m of line.matchAll(CH_RE)) {
    text += line.slice(last, m.index);
    spans.push({ col: text.length, chord: m[1] });
    text += m[1];
    last = m.index + m[0].length;
  }
  text += line.slice(last);
  return { kind: 'chords', spans, text };
}

export function parseSong(content: string): SongLine[] {
  return content
    .replace(/\r\n/g, '\n')
    .replace(/\[\/?tab]/g, '')
    .split('\n')
    .map(parseLine);
}

export interface Range {
  start: number;
  end: number;
}

/**
 * One word of lyric plus whatever sits above it. Rendering a word as a single
 * box is what lets a long line reflow: the chord travels with its syllable
 * instead of being pinned to a column that only exists before wrapping.
 */
export interface SheetWord {
  /** Lyric text including its trailing spaces, so word gaps survive wrapping. */
  text: string;
  /** The chord row, padded so each chord still sits over the right character. */
  above: string;
  /** Ranges within `above` that are tappable chords (the rest is annotation). */
  chords: Range[];
}

export type SheetBlock =
  | { kind: 'section'; name: string }
  | { kind: 'blank' }
  | { kind: 'mono'; lines: string[] }
  | { kind: 'line'; words: SheetWord[]; hasChords: boolean };

// Tablature only means anything with its columns intact, so it is never
// wrapped — it gets a horizontal scroller of its own instead.
const TAB_ART_RE = /-{3,}|^\s*[a-gA-G][b#]?\s*\|/;

export function isTabArt(text: string): boolean {
  return TAB_ART_RE.test(text);
}

interface Marker {
  col: number;
  text: string;
  isChord: boolean;
}

/** Chords plus any non-chord annotations ("(let ring)"), in column order. */
function markersOf(
  line: Extract<SongLine, { kind: 'chords' }>,
  mapChord: (chord: string) => string,
): Marker[] {
  const markers: Marker[] = [];
  const annotate = (from: number, raw: string) => {
    const text = raw.trim();
    if (text) markers.push({ col: from + (raw.length - raw.trimStart().length), text, isChord: false });
  };

  let cursor = 0;
  for (const span of line.spans) {
    if (span.col > cursor) annotate(cursor, line.text.slice(cursor, span.col));
    markers.push({ col: span.col, text: mapChord(span.chord), isChord: true });
    cursor = span.col + span.chord.length;
  }
  annotate(cursor, line.text.slice(cursor));
  return markers;
}

function buildWords(markers: Marker[], lyric: string): { words: SheetWord[]; hasChords: boolean } {
  const tokens = [...lyric.matchAll(/\S+\s*/g)].map((m) => ({
    col: m.index,
    len: m[0].trimEnd().length,
    text: m[0],
  }));

  const buckets: Marker[][] = tokens.map(() => []);
  const orphans: Marker[] = [];
  for (const marker of markers) {
    // A chord floating in the gap before a word is played on that word.
    const i = tokens.findIndex((t) => marker.col < t.col + t.len);
    if (i === -1) orphans.push(marker);
    else buckets[i].push(marker);
  }

  const words: SheetWord[] = [];
  // The trailing space is what stops two chords touching when the chord name is
  // as wide as the syllable under it.
  const chip = (text: string, marker: Marker | null): SheetWord => ({
    text,
    above: marker ? `${marker.text} ` : '',
    chords: marker?.isChord ? [{ start: 0, end: marker.text.length }] : [],
  });

  tokens.forEach((token, i) => {
    const bucket = buckets[i];
    if (bucket.length === 0) {
      words.push(chip(token.text, null));
      return;
    }
    // Split the word at each chord. One chord per box is what keeps every box
    // narrow enough to wrap — a word carrying five chords would otherwise be an
    // unbreakable run far wider than the screen — and it lands each chord
    // exactly over its own syllable.
    const cuts = bucket.map((m) => Math.max(0, m.col - token.col));
    if (cuts[0] > 0) words.push(chip(token.text.slice(0, cuts[0]), null));
    bucket.forEach((marker, k) => {
      const end = k + 1 < cuts.length ? Math.max(cuts[k], cuts[k + 1]) : token.text.length;
      words.push(chip(token.text.slice(cuts[k], end) || ' ', marker));
    });
  });

  // Chords with no lyric under them (instrumental lines, or chords running past
  // the end of the words) become standalone chips. On a line that does have
  // lyrics they keep a blank lyric row underneath, so they stay up on the chord
  // row rather than dropping in among the words.
  for (const marker of orphans) {
    const lead = words.length > 0 ? ' ' : '';
    words.push({
      text: tokens.length > 0 ? ' ' : '',
      above: `${lead}${marker.text} `,
      chords: marker.isChord ? [{ start: lead.length, end: lead.length + marker.text.length }] : [],
    });
  }

  return { words, hasChords: markers.length > 0 };
}

/**
 * Turn parsed lines into wrappable blocks, pairing each chord line with the
 * lyric line it sits above.
 */
export function buildSheet(lines: SongLine[], mapChord: (chord: string) => string): SheetBlock[] {
  const blocks: SheetBlock[] = [];
  const pushMono = (text: string) => {
    const last = blocks[blocks.length - 1];
    // Consecutive tab lines share one scroller so the staves stay aligned.
    if (last?.kind === 'mono') last.lines.push(text);
    else blocks.push({ kind: 'mono', lines: [text] });
  };

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    if (line.kind === 'section' || line.kind === 'blank') {
      blocks.push(line);
    } else if (line.kind === 'lyric') {
      if (isTabArt(line.text)) pushMono(line.text);
      else blocks.push({ kind: 'line', ...buildWords([], line.text) });
    } else {
      const next = lines[i + 1];
      const lyric = next?.kind === 'lyric' && !isTabArt(next.text) ? next.text : '';
      if (lyric) i++;
      blocks.push({ kind: 'line', ...buildWords(markersOf(line, mapChord), lyric) });
    }
  }
  return blocks;
}
