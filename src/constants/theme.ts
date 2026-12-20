import '@/global.css';

import { Platform } from 'react-native';

export const Colors = {
  light: {
    text: '#0B1330',
    background: '#F2F5FC',
    backgroundElement: '#FFFFFF',
    backgroundSelected: '#E6ECF8',
    textSecondary: '#545F82',
    border: '#DCE3F2',
    accent: '#1F5FD6',
    accentText: '#FFFFFF',
    accentSoft: '#E3ECFD',
    success: '#0B7A4E',
    successSoft: '#DCF3E9',
    warning: '#8F5B00',
    warningSoft: '#FBEED3',
    heroTop: '#DFE9FF',
    heroBottom: '#FFFFFF',
  },
  dark: {
    text: '#F1F4FF',
    background: '#050A18',
    backgroundElement: '#0D1530',
    backgroundSelected: '#17224A',
    textSecondary: '#95A2C8',
    border: '#1E2A52',
    accent: '#5B95FF',
    accentText: '#04091A',
    accentSoft: '#152556',
    success: '#43DB9A',
    successSoft: '#0E3328',
    warning: '#FFB84D',
    warningSoft: '#3A2A10',
    heroTop: '#14296B',
    heroBottom: '#0B1330',
  },
} as const;

export type ThemeColor = keyof typeof Colors.light & keyof typeof Colors.dark;

export const Font = {
  regular: 'Lexend_400Regular',
  medium: 'Lexend_500Medium',
  semibold: 'Lexend_600SemiBold',
  bold: 'Lexend_700Bold',
} as const;

export const Fonts = Platform.select({
  ios: { mono: 'ui-monospace' },
  default: { mono: 'monospace' },
  web: { mono: 'var(--font-mono)' },
});

export const Spacing = {
  half: 2,
  one: 4,
  two: 8,
  three: 16,
  four: 24,
  five: 32,
  six: 64,
} as const;

export const Radius = { small: 12, medium: 18, large: 26, pill: 999 } as const;

export const BottomTabInset = Platform.select({ ios: 50, android: 80, web: 96 }) ?? 0;
export const MaxContentWidth = 640;
