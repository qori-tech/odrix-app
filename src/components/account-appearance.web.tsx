import { useEffect } from 'react';
import { useClinicStore } from './clinic-store';

export function AccountAppearance() {
  const { profile } = useClinicStore();
  useEffect(() => {
    const root = document.documentElement;
    root.style.colorScheme = profile.theme === 'system' ? 'light dark' : profile.theme;
    root.lang = 'es';
    return () => { root.style.colorScheme = 'light'; };
  }, [profile.theme]);
  return null;
}
