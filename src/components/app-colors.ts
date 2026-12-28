import { Platform } from 'react-native';
import { darkColor, type ColorUse } from '@/lib/theme-palette';

// Shared web palette. Native keeps the established light palette.
// CSS variables preserve React Native Web's color normalization, while
// light-dark() follows the account's color-scheme, including portalled modals.
export function appColor(light: string, use: ColorUse = 'text'): string {
  if (Platform.OS !== 'web') return light;
  const raw = light.slice(1);
  if (!/^[\da-f]{6}$/i.test(raw)) return light;
  const dark = darkColor(light, use);
  return `var(--app-${raw.toLowerCase()}-${use}, light-dark(${light}, ${dark}))`;
}
