/** Read at submission time so SSR and other members' devices cannot override a clinic. */
export function detectDeviceTimezone(): string | null {
  try {
    const timezone = Intl.DateTimeFormat().resolvedOptions().timeZone?.trim();
    if (!timezone) return null;
    new Intl.DateTimeFormat('en', { timeZone: timezone }).format(0);
    return timezone;
  } catch {
    return null;
  }
}
