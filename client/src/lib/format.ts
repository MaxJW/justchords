/**
 * Soften ALL-CAPS text (as the Official Charts feed provides) into title case.
 * Capitalises the first letter of each word and after common separators, but
 * deliberately leaves the letter after an apostrophe alone so contractions and
 * possessives read naturally ("DON'T" → "Don't", not "Don'T").
 */
export function titleCase(s: string): string {
  return s.toLowerCase().replace(/(^|[\s/&(-])([a-z])/g, (_, sep, ch) => sep + ch.toUpperCase());
}
