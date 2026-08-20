import { describe, expect, it } from 'vitest';
import { chordNotes, defaultPreferFlats, isChord, transposeChord, transposeKey } from './transpose';

describe('transposeChord', () => {
  it('shifts roots by semitones', () => {
    expect(transposeChord('C', 2, false)).toBe('D');
    expect(transposeChord('Am', 3, false)).toBe('Cm');
    expect(transposeChord('G', -1, true)).toBe('Gb');
  });

  it('preserves chord quality', () => {
    expect(transposeChord('Cmaj7', 2, false)).toBe('Dmaj7');
    expect(transposeChord('F#m7b5', 1, false)).toBe('Gm7b5');
    expect(transposeChord('Asus4', 2, false)).toBe('Bsus4');
  });

  it('transposes slash bass notes', () => {
    expect(transposeChord('C/G', 2, false)).toBe('D/A');
    expect(transposeChord('D/F#', -2, false)).toBe('C/E');
  });

  it('spells with flats when asked', () => {
    expect(transposeChord('A', 1, true)).toBe('Bb');
    expect(transposeChord('A', 1, false)).toBe('A#');
    expect(transposeChord('Bb', 1, false)).toBe('B');
  });

  it('wraps around the octave in both directions', () => {
    expect(transposeChord('B', 1, false)).toBe('C');
    expect(transposeChord('C', -1, false)).toBe('B');
    expect(transposeChord('C', -13, false)).toBe('B');
  });

  it('leaves non-chords untouched', () => {
    expect(transposeChord('N.C.', 2, false)).toBe('N.C.');
    expect(transposeChord('(Hit', 2, false)).toBe('(Hit');
  });

  it('is identity at zero', () => {
    expect(transposeChord('F#m', 0, true)).toBe('F#m');
  });
});

describe('transposeKey', () => {
  it('moves F +2 to G', () => {
    expect(transposeKey('F', 2, false)).toBe('G');
  });
  it('keeps minor suffix', () => {
    expect(transposeKey('Am', 2, false)).toBe('Bm');
  });
});

describe('defaultPreferFlats', () => {
  it('F major stays flat-spelled when untransposed', () => {
    expect(defaultPreferFlats('F', 0)).toBe(true);
  });
  it('F +2 = G major, sharp side', () => {
    expect(defaultPreferFlats('F', 2)).toBe(false);
  });
  it('C +1 = Db major, flat side', () => {
    expect(defaultPreferFlats('C', 1)).toBe(true);
  });
  it('D minor maps to relative F major (flats)', () => {
    expect(defaultPreferFlats('Dm', 0)).toBe(true);
  });
  it('unknown key defaults to sharps', () => {
    expect(defaultPreferFlats(null, 3)).toBe(false);
  });
});

describe('chordNotes', () => {
  it('spells simple and extended chords', () => {
    expect(chordNotes('C')).toEqual(['C', 'E', 'G']);
    expect(chordNotes('Cmaj7')).toEqual(['C', 'E', 'G', 'B']);
    expect(chordNotes('Am7')).toEqual(['A', 'C', 'E', 'G']);
  });
  it('puts slash bass first', () => {
    expect(chordNotes('C/G')[0]).toBe('G');
  });
  it('returns empty for non-chords', () => {
    expect(chordNotes('(riff)')).toEqual([]);
  });
});

describe('isChord', () => {
  it('accepts chords, rejects annotations', () => {
    expect(isChord('F#m7')).toBe(true);
    expect(isChord('Bb/D')).toBe(true);
    expect(isChord('x2')).toBe(false);
  });
});
