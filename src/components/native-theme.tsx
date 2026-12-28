import { createContext, useContext, useMemo, type ReactNode } from 'react';
import { Platform, StyleSheet, useColorScheme, type StyleProp, type ViewStyle, type TextStyle, type ImageStyle } from 'react-native';
import { DarkTheme, DefaultTheme, ThemeProvider } from 'expo-router';
import type { AccountProfile } from './account-model';
import { nativeThemeColor, nativeThemeStyle, resolveNativeTheme } from '@/lib/native-theme-model';

const NativeThemeContext = createContext(false);
export function NativeThemeProvider({ theme, children }: { theme: AccountProfile['theme']; children: ReactNode }) {
  const system = useColorScheme();
  const dark = resolveNativeTheme(theme, system);
  return <NativeThemeContext.Provider value={dark}><ThemeProvider value={dark ? DarkTheme : DefaultTheme}>{children}</ThemeProvider></NativeThemeContext.Provider>;
}
export function useNativeTheme() {
  const preferredDark = useContext(NativeThemeContext);
  const dark = Platform.OS !== 'web' && preferredDark;
  return useMemo(() => ({
    dark,
    themeColor: (value: any, use: 'text' | 'surface' | 'border' = 'text') => nativeThemeColor(value, dark, use),
    themeStyle: (value: StyleProp<ViewStyle | TextStyle | ImageStyle> | ((state: { pressed: boolean; hovered?: boolean }) => any)): any => {
      if (!dark) return value;
      const resolve = (style: any) => nativeThemeStyle(StyleSheet.flatten(style), true);
      return typeof value === 'function' ? (state: any) => resolve(value(state)) : resolve(value);
    },
  }), [dark]);
}
