export type ColorUse = 'text' | 'surface' | 'border';

// Ordered dark surfaces: page, panel, card, inset/control, strong control.
const darkSurfaces: Record<string, string> = {
  ffffff: '#232838',
  f8f9fc: '#131722',
  f0f0f6: '#1B2030',
  f0f7f2: '#182D27',
};

export function darkColor(light: string, use: ColorUse): string {
  const raw = light.slice(1).toLowerCase();
  if (!/^[\da-f]{6}$/.test(raw)) return light;
  const rgb = [0, 2, 4].map(offset => parseInt(raw.slice(offset, offset + 2), 16));
  const max = Math.max(...rgb), min = Math.min(...rgb), chroma = max - min;
  const brightness = (max + min) / 510;
  if (use === 'surface' && darkSurfaces[raw]) return darkSurfaces[raw];
  // Pastel status fills must be classified before near-neutral colors. Their
  // small RGB differences otherwise erase amber, lavender, green and red.
  if (use !== 'text' && min > 185 && chroma >= 9) {
    const base = use === 'border' ? 50 : 28;
    const spread = use === 'border' ? 62 : 35;
    return `#${rgb.map(value => Math.round(base + (value - min) / chroma * spread).toString(16).padStart(2, '0')).join('')}`;
  }
  if (chroma < 45) {
    if (use === 'surface') return brightness > .995 ? '#232838' : brightness > .97 ? '#131722' : brightness > .94 ? '#1E2534' : brightness > .86 ? '#2D3547' : brightness > .65 ? '#414B60' : '#191F2B';
    if (use === 'border') return '#4B556B';
    if (brightness < .3) return '#F0F1F7';
    if (brightness < .63) return '#C1C6D8';
    if (brightness < .88) return '#A6AFC6';
  } else if (use === 'text' && brightness < .7) {
    return `#${rgb.map(value => Math.round(value + (255 - value) * .5).toString(16).padStart(2, '0')).join('')}`;
  }
  return light;
}
