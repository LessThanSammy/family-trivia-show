import type { ThemeConfig } from './types.js';

export const STARTER_THEMES: Record<string, ThemeConfig> = {
  christmas: {
    id: 'christmas',
    name: 'Christmas Trivia',
    showTitle: "Stella's Christmas Trivia",
    subtitle: 'Cozy Holiday Family Showdown',
    logoEmoji: '🎄',
    bgPrimary: '#132a1e',
    bgSurface: '#1c3b2b',
    bgCard: '#fffaf2',
    textPrimary: '#1c2420',
    textMuted: '#56645c',
    accent: '#c8342b',
    accentSecondary: '#d99b26',
    fontDisplay: "'Fredoka', sans-serif",
    backgroundStyle: 'snow',
    teamColors: ['#15803d', '#c8342b', '#f3f4f6', '#94a3b8', '#d99b26'],
  },
  thanksgiving: {
    id: 'thanksgiving',
    name: 'Thanksgiving Trivia',
    showTitle: "Stella's Thanksgiving Trivia",
    subtitle: 'Feast, Family & Fun Facts',
    logoEmoji: '🦃',
    bgPrimary: '#3a1f14',
    bgSurface: '#4d2a1b',
    bgCard: '#fff8ee',
    textPrimary: '#2a1810',
    textMuted: '#6f4e3d',
    accent: '#c85a17',
    accentSecondary: '#d69e2e',
    fontDisplay: "'Fredoka', sans-serif",
    backgroundStyle: 'leaves',
    teamColors: ['#8b5a34', '#b91c1c', '#d95f18', '#eab308'],
  },
  birthday: {
    id: 'birthday',
    name: 'Birthday Bash',
    showTitle: 'Birthday Bash Trivia',
    subtitle: 'Celebrate, Compete & Cheer',
    logoEmoji: '🎂',
    bgPrimary: '#10344c',
    bgSurface: '#174868',
    bgCard: '#fffdf7',
    textPrimary: '#132635',
    textMuted: '#4c6578',
    accent: '#e85d4a',
    accentSecondary: '#f2b705',
    fontDisplay: "'Fredoka', sans-serif",
    backgroundStyle: 'confetti',
    teamColors: ['#e85d4a', '#0284c7', '#f2b705', '#10b981', '#db2777'],
  },
  classic: {
    id: 'classic',
    name: 'Classic Game Show',
    showTitle: 'Family Trivia Show',
    subtitle: 'Live From the Living Room',
    logoEmoji: '🎙️',
    bgPrimary: '#12263a',
    bgSurface: '#1b3854',
    bgCard: '#fbfaf7',
    textPrimary: '#14212e',
    textMuted: '#506375',
    accent: '#d97706',
    accentSecondary: '#0f766e',
    fontDisplay: "'Fredoka', sans-serif",
    backgroundStyle: 'warm-studio',
    teamColors: ['#c8342b', '#1d6396', '#d97706', '#15803d', '#0f766e'],
  },
};

export const DEFAULT_THEME_ID = 'christmas';

// Generate harmonious overflow colors when there are more teams than theme palette colors
const OVERFLOW_POOL = [
  '#0d9488',
  '#b45309',
  '#be123c',
  '#1d4ed8',
  '#4d7c0f',
  '#0369a1',
  '#9f1239',
  '#ca8a04',
  '#047857',
  '#c2410c',
];

export function buildAvailableColors(basePalette: string[], takenColors: Record<string, string>): string[] {
  const palette = [...basePalette];
  const takenCount = Object.keys(takenColors).length;
  // Always keep at least 2 free colors available by pulling harmonious overflow colors
  const needed = Math.max(palette.length, takenCount + 2);
  let idx = 0;
  while (palette.length < needed && idx < OVERFLOW_POOL.length) {
    const candidate = OVERFLOW_POOL[idx++];
    if (!palette.includes(candidate)) {
      palette.push(candidate);
    }
  }
  return palette;
}
