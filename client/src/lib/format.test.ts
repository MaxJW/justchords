import { describe, expect, it } from 'vitest';
import { titleCase } from './format';

describe('titleCase', () => {
  it('title-cases plain all-caps text', () => {
    expect(titleCase('REIN ME IN')).toBe('Rein Me In');
    expect(titleCase('STUPID SONG')).toBe('Stupid Song');
  });

  it('capitalises after separators, not inside contractions', () => {
    expect(titleCase("CHOOSIN' TEXAS")).toBe("Choosin' Texas");
    expect(titleCase("DON'T STOP")).toBe("Don't Stop");
  });

  it('handles slashes and ampersands between collaborators', () => {
    expect(titleCase('SAM FENDER & OLIVIA DEAN')).toBe('Sam Fender & Olivia Dean');
    expect(titleCase('ANOTR/54 ULTRA')).toBe('Anotr/54 Ultra');
  });

  it('capitalises the first letter after an opening parenthesis', () => {
    expect(titleCase('SONG (FEAT. SOMEONE)')).toBe('Song (Feat. Someone)');
  });
});
