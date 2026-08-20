import { Chord, Note } from 'tonal';

const SHARPS = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];
const FLATS = ['C', 'Db', 'D', 'Eb', 'E', 'F', 'Gb', 'G', 'Ab', 'A', 'Bb', 'B'];
// Major keys conventionally spelled with flats (chroma of F, Bb, Eb, Ab, Db, Gb).
const FLAT_KEY_CHROMAS = new Set([5, 10, 3, 8, 1, 6]);

const CHORD_RE = /^([A-G](?:#|b|♯|♭)?)([^/]*)(?:\/([A-G](?:#|b|♯|♭)?.*))?$/;

function normalizeAccidental(note: string): string {
  return note.replace('♯', '#').replace('♭', 'b');
}

function shiftNote(note: string, semitones: number, preferFlats: boolean): string {
  const chroma = Note.chroma(normalizeAccidental(note));
  if (chroma === undefined) return note;
  const next = (((chroma + semitones) % 12) + 12) % 12;
  return preferFlats ? FLATS[next] : SHARPS[next];
}

/** True if `name` looks like a chord symbol (used to skip annotations). */
export function isChord(name: string): boolean {
  return CHORD_RE.test(name.trim());
}

export function transposeChord(name: string, semitones: number, preferFlats: boolean): string {
  if (semitones === 0) return name;
  const m = name.trim().match(CHORD_RE);
  if (!m) return name;
  const [, root, quality, bass] = m;
  const newRoot = shiftNote(root, semitones, preferFlats);
  const newBass = bass ? '/' + shiftNote(bass, semitones, preferFlats) : '';
  return newRoot + quality + newBass;
}

export function transposeKey(key: string, semitones: number, preferFlats: boolean): string {
  const m = key.trim().match(CHORD_RE);
  if (!m) return key;
  return shiftNote(m[1], semitones, preferFlats) + m[2];
}

/**
 * Sensible default spelling for a transposed song: derive from the target key
 * when known, otherwise prefer sharps.
 */
export function defaultPreferFlats(originalKey: string | null, semitones: number): boolean {
  if (!originalKey) return false;
  const m = originalKey.trim().match(CHORD_RE);
  if (!m) return false;
  const chroma = Note.chroma(normalizeAccidental(m[1]));
  if (chroma === undefined) return false;
  const target = (((chroma + semitones) % 12) + 12) % 12;
  const minor = /m(?!aj)/.test(m[2]);
  // Spell minor keys by their relative major (e.g. D minor -> F major -> flats).
  const majorChroma = minor ? (target + 3) % 12 : target;
  return FLAT_KEY_CHROMAS.has(majorChroma);
}

/** Notes of a chord for the piano popover, e.g. "Cmaj7" -> ["C","E","G","B"]. */
export function chordNotes(name: string): string[] {
  const normalized = normalizeAccidental(name.trim());
  const chord = Chord.get(normalized);
  if (!chord.empty && chord.notes.length > 0) {
    const m = normalized.match(CHORD_RE);
    if (m?.[3]) {
      const bass = m[3];
      const rest = chord.notes.filter((n) => Note.chroma(n) !== Note.chroma(bass));
      return [bass, ...rest];
    }
    return chord.notes;
  }
  return [];
}
