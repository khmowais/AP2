/**
 * Design tokens.
 *
 * The visual language is deliberately editorial rather than widget-heavy:
 * warm paper, ink text, one signal colour, thin rules and monospaced data.
 * No gradients, no shadows and no decorative animation keep rendering cheap on
 * low-end Android devices.
 */

import '@/global.css';

import { Platform } from 'react-native';

export const Colors = {
  light: {
    text: '#1B211D',
    background: '#F6F4EE',
    backgroundElement: '#EDEAE1',
    backgroundSelected: '#E4DFD3',
    textSecondary: '#69736D',
    border: '#D8D2C5',
    card: '#FBFAF6',
    brand: '#0C5C45',
    brandMuted: '#E1EBE5',
    onBrand: '#FFFFFF',
    accent: '#B34A24',
    accentMuted: '#F5E6DD',
    danger: '#9E2F23',
    dangerMuted: '#F5E0DD',
    success: '#2D6A4F',
    successMuted: '#E0EDE5',
    warning: '#7A5300',
    warningMuted: '#F6ECD4',
    mapLand: '#E7E3D7',
    mapLandAlt: '#E1DDD0',
    mapBorder: '#B3AEA0',
    mapWater: '#DCE4E2',
    mapLabel: '#5A645E',
    mapContour: '#8A6A46',
    mapContourStrong: '#5F4227',
    overlay: 'rgba(27, 33, 29, 0.06)',
  },
  dark: {
    text: '#ECE9E1',
    background: '#0F1411',
    backgroundElement: '#1A211C',
    backgroundSelected: '#242E27',
    textSecondary: '#A2AAA4',
    border: '#2B352F',
    card: '#151C18',
    brand: '#69C3A0',
    brandMuted: '#13352A',
    onBrand: '#04120C',
    accent: '#E59B6F',
    accentMuted: '#3A2418',
    danger: '#F0A79E',
    dangerMuted: '#3E1C18',
    success: '#82D6AC',
    successMuted: '#143023',
    warning: '#E8C27D',
    warningMuted: '#372B12',
    mapLand: '#19211C',
    mapLandAlt: '#1D2620',
    mapBorder: '#46594E',
    mapWater: '#0B1415',
    mapLabel: '#9BA69F',
    mapContour: '#BFA184',
    mapContourStrong: '#E3C7A4',
    overlay: 'rgba(236, 233, 225, 0.07)',
  },
} as const;

export type ThemeColor = keyof typeof Colors.light & keyof typeof Colors.dark;

export const Fonts = Platform.select({
  ios: {
    sans: 'system-ui',
    serif: 'ui-serif',
    rounded: 'ui-rounded',
    mono: 'ui-monospace',
  },
  default: {
    sans: 'normal',
    serif: 'serif',
    rounded: 'normal',
    mono: 'monospace',
  },
  web: {
    sans: 'var(--font-display)',
    serif: 'var(--font-serif)',
    rounded: 'var(--font-rounded)',
    mono: 'var(--font-mono)',
  },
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

export const Radius = {
  sm: 4,
  md: 8,
  lg: 10,
  xl: 14,
  pill: 999,
} as const;

export const BottomTabInset = Platform.select({ ios: 50, android: 80 }) ?? 0;
export const MaxContentWidth = 880;
