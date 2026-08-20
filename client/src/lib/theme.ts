export interface Theme {
  id: string;
  name: string;
  hint: string;
  /** Swatch colors for the picker keys. */
  surface: string;
  accent: string;
  ink: string;
  dark: boolean;
}

export const THEMES: Theme[] = [
  {
    id: 'nocturne',
    name: 'Nocturne',
    hint: 'Lacquer blue-black',
    surface: '#12151d',
    accent: '#9db1ff',
    ink: '#e4e7ef',
    dark: true,
  },
  {
    id: 'ivory',
    name: 'Ivory',
    hint: 'Paper and red pencil',
    surface: '#f6f2e7',
    accent: '#b3402f',
    ink: '#241f1a',
    dark: false,
  },
  {
    id: 'felt',
    name: 'Felt',
    hint: 'Hammer-felt green',
    surface: '#13211a',
    accent: '#8ad8ae',
    ink: '#e6ebe5',
    dark: true,
  },
  {
    id: 'stagelight',
    name: 'Stagelight',
    hint: 'Black, red stand-light',
    surface: '#000000',
    accent: '#ff8177',
    ink: '#dcd5d2',
    dark: true,
  },
];

export function currentTheme(): string {
  return document.documentElement.dataset.theme ?? 'nocturne';
}

export function applyTheme(id: string) {
  document.documentElement.dataset.theme = id;
  localStorage.setItem('theme', id);
  const theme = THEMES.find((t) => t.id === id);
  document
    .querySelector('meta[name="theme-color"]')
    ?.setAttribute('content', theme?.surface ?? '#12151d');
}
