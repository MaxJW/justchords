import { describe, expect, it } from 'vitest';
import { nextLikedOffset, type SpotifyTrack } from './spotify';

const page = (n: number, total: number) => ({
  tracks: Array.from({ length: n }) as SpotifyTrack[],
  total,
});

describe('nextLikedOffset', () => {
  it('asks for the next page once the first one is in', () => {
    expect(nextLikedOffset(page(50, 173), [page(50, 173)])).toBe(50);
  });

  it('keeps counting across pages', () => {
    const pages = [page(50, 173), page(50, 173), page(50, 173)];
    expect(nextLikedOffset(pages[2], pages)).toBe(150);
  });

  it('stops on the last partial page rather than asking for an empty one', () => {
    const pages = [page(50, 173), page(50, 173), page(50, 173), page(23, 173)];
    expect(nextLikedOffset(pages[3], pages)).toBeUndefined();
  });

  it('stops when the total lands exactly on a page boundary', () => {
    const pages = [page(50, 100), page(50, 100)];
    expect(nextLikedOffset(pages[1], pages)).toBeUndefined();
  });

  it('handles a library smaller than one page', () => {
    expect(nextLikedOffset(page(7, 7), [page(7, 7)])).toBeUndefined();
  });

  it('does not loop forever on an empty library', () => {
    expect(nextLikedOffset(page(0, 0), [page(0, 0)])).toBeUndefined();
  });
});
