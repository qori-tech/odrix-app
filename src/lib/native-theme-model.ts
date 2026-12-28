import { darkColor, type ColorUse } from './theme-palette.ts';

/** Keep white labels on saturated buttons; adapt neutral text and pale fills. */
export function nativeThemeColor(value: unknown, dark: boolean, use: ColorUse = 'text'): any {
  if (!dark || typeof value !== 'string' || !/^#[\da-f]{6}$/i.test(value)) return value;
  if (use === 'text' && value.toLowerCase() === '#ffffff') return value;
  return darkColor(value, use);
}

export function nativeThemeStyle(value: any, dark: boolean): any {
  if (!dark || value == null || typeof value !== 'object') return value;
  if (Array.isArray(value)) return value.map(item => nativeThemeStyle(item, dark));
  const result = { ...value };
  for (const key of Object.keys(result)) {
    if (key === 'backgroundColor') result[key] = nativeThemeColor(result[key], true, 'surface');
    else if (/^border.*Color$/.test(key)) result[key] = nativeThemeColor(result[key], true, 'border');
    else if (key === 'color' || key === 'tintColor' || key === 'textDecorationColor') result[key] = nativeThemeColor(result[key], true);
  }
  return result;
}

export function resolveNativeTheme(theme: "light" | "dark" | "system", system: string | null | undefined) {
  return theme === "dark" || (theme === "system" && system === "dark");
}
