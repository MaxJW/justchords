// Recently viewed songs, kept on-device so the home screen starts useful.

export interface HistoryEntry {
  id: number;
  song: string;
  artist: string;
  key: string | null;
  at: number;
}

const KEY = 'history';
const MAX = 20;

export function getHistory(): HistoryEntry[] {
  try {
    return JSON.parse(localStorage.getItem(KEY) ?? '[]') as HistoryEntry[];
  } catch {
    return [];
  }
}

export function recordView(entry: Omit<HistoryEntry, 'at'>) {
  const rest = getHistory().filter((h) => h.id !== entry.id);
  localStorage.setItem(KEY, JSON.stringify([{ ...entry, at: Date.now() }, ...rest].slice(0, MAX)));
}
