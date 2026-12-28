import type { ReactNode } from 'react';
import { Platform, ScrollView, StyleSheet, View, type ViewStyle, type TextStyle, type ImageStyle, type StyleProp, type ViewProps } from 'react-native';
type NativeStyle = ViewStyle | TextStyle | ImageStyle;

/** The web receives its original style object; only native layouts are adapted. */
export function withMobileStyles<T extends Record<string, NativeStyle>>(base: T, overrides: Partial<Record<keyof T, NativeStyle>>): T {
  if (Platform.OS === 'web') return base;
  const result = { ...base };
  for (const key of Object.keys(base) as (keyof T)[]) {
    const original = StyleSheet.flatten(base[key]) ?? {};
    result[key] = { ...original, ...('fontFamily' in original ? { fontFamily: undefined } : {}), ...overrides[key] } as T[typeof key];
  }
  return result;
}
export function AdaptiveFilterRow({ children, style, accessibilityRole }: { children: ReactNode; style?: StyleProp<ViewStyle>; accessibilityRole?: ViewProps['accessibilityRole'] }) {
  if (Platform.OS === 'web') return <View accessibilityRole={accessibilityRole} style={style}>{children}</View>;
  return <ScrollView accessibilityRole={accessibilityRole} horizontal keyboardShouldPersistTaps="handled" showsHorizontalScrollIndicator={false} style={{ flexGrow: 0 }} contentContainerStyle={[style, { flexDirection: 'row', flexWrap: 'nowrap', alignItems: 'center' }]}>{children}</ScrollView>;
}

export const mobileColumnBasis = (value: ViewStyle['flexBasis']): ViewStyle['flexBasis'] => Platform.OS === 'web' ? value : 'auto';
