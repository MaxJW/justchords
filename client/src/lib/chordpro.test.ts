import { describe, expect, it } from 'vitest';
import { buildSheet, parseSong, type SheetBlock, type SongLine } from './chordpro';

const sheet = (src: string, mapChord: (c: string) => string = (c) => c) =>
  buildSheet(parseSong(src), mapChord);

const lineAt = (blocks: SheetBlock[], i: number) =>
  blocks[i] as Extract<SheetBlock, { kind: 'line' }>;

const SAMPLE = `[Verse 1]
[tab]       [ch]C[/ch]              [ch]G[/ch]
When I find myself in times of trouble[/tab]

[Chorus]
[tab][ch]Am[/ch]        [ch]Fmaj7[/ch]
Let it be, let it be[/tab]`;

describe('parseSong', () => {
  it('classifies lines', () => {
    const lines = parseSong(SAMPLE);
    expect(lines[0]).toEqual({ kind: 'section', name: 'Verse 1' });
    expect(lines[1].kind).toBe('chords');
    expect(lines[2]).toEqual({ kind: 'lyric', text: 'When I find myself in times of trouble' });
    expect(lines[3]).toEqual({ kind: 'blank' });
  });

  it('records chord columns in stripped coordinates', () => {
    const lines = parseSong(SAMPLE);
    const chordLine = lines[1] as Extract<SongLine, { kind: 'chords' }>;
    expect(chordLine.spans.map((s) => s.chord)).toEqual(['C', 'G']);
    // Columns in the stripped line: 7 spaces then C, 14 spaces then G.
    expect(chordLine.spans[0].col).toBe(7);
    expect(chordLine.spans[1].col).toBe(22);
  });
});

describe('buildSheet', () => {
  it('splits a paired chord+lyric line into words carrying their own chord', () => {
    const line = lineAt(sheet(SAMPLE), 1);
    expect(line.hasChords).toBe(true);
    expect(line.words.map((w) => w.text)).toEqual([
      'When ',
      'I ',
      'find ',
      'myself ',
      'in ',
      'times ',
      'of ',
      'trouble',
    ]);
    // Chords land on the words they sat above, not on a fixed column.
    expect(line.words[2].above.trim()).toBe('C');
    expect(line.words[5].above.trim()).toBe('G');
    expect(line.words[0].above).toBe('');
  });

  it('attaches a chord floating in a gap to the word that follows it', () => {
    // Fmaj7 starts at column 10, inside the space before "let".
    const line = lineAt(sheet(SAMPLE), 4);
    expect(line.words[0]).toMatchObject({ text: 'Let ', above: 'Am ' });
    expect(line.words[3]).toMatchObject({ text: 'let ', above: 'Fmaj7 ' });
  });

  it('splits a word at each chord so a multi-chord word can still wrap', () => {
    const line = lineAt(sheet('[ch]C[/ch]  [ch]G[/ch]\nhallelujah'), 0);
    expect(line.words.map((w) => w.text)).toEqual(['hal', 'lelujah']);
    expect(line.words.map((w) => w.above.trim())).toEqual(['C', 'G']);
    // Every box holds one chord, so none can be wider than the screen.
    expect(line.words.every((w) => w.chords.length <= 1)).toBe(true);
  });

  it('keeps each chord in its own box when a transposed chord grows', () => {
    const grown = sheet('[ch]C[/ch]   [ch]G[/ch]\nlyrics', (c) => (c === 'C' ? 'C#dim7' : c));
    expect(lineAt(grown, 0).words.map((w) => w.above.trim())).toEqual(['C#dim7', 'G']);
    expect(lineAt(grown, 0).words.map((w) => w.text)).toEqual(['lyri', 'cs']);
  });

  it('gives chords with no lyric under them their own chip', () => {
    const line = lineAt(sheet('[ch]Am[/ch]   [ch]F[/ch]'), 0);
    // An instrumental line has no lyric row at all, so it stays one line tall.
    expect(line.words.map((w) => w.text)).toEqual(['', '']);
    expect(line.words.map((w) => w.above.trim())).toEqual(['Am', 'F']);
  });

  it('separates a trailing chord from the last word and keeps it on the chord row', () => {
    // C/E sits at column 4, past the end of the two-character lyric.
    const line = lineAt(sheet('[ch]G[/ch]   [ch]C/E[/ch]\nbe'), 0);
    const last = line.words[line.words.length - 1];
    expect(last.above.startsWith(' ')).toBe(true);
    // A blank lyric row keeps the chip level with the other chords.
    expect(last.text).toBe(' ');
    expect(last.above.slice(last.chords[0].start, last.chords[0].end)).toBe('C/E');
  });

  it('keeps non-chord annotations but does not make them tappable', () => {
    const line = lineAt(sheet('[ch]C[/ch] (let ring) [ch]G[/ch]'), 0);
    expect(line.words.map((w) => w.above.trim())).toEqual(['C', '(let ring)', 'G']);
    expect(line.words[1].chords).toEqual([]);
  });

  it('keeps tablature verbatim, grouped into one scrollable block', () => {
    const blocks = sheet('e|--3--5--|\nB|--0--1--|\nback to lyrics');
    expect(blocks[0]).toEqual({ kind: 'mono', lines: ['e|--3--5--|', 'B|--0--1--|'] });
    expect(lineAt(blocks, 1).words.map((w) => w.text)).toEqual(['back ', 'to ', 'lyrics']);
  });
});
