import { usePathname } from 'expo-router';
import { useEffect } from 'react';

export function RouteScrollReset() {
  const pathname = usePathname();
  useEffect(() => {
    const frame = requestAnimationFrame(() => {
      document.querySelectorAll<HTMLElement>('[data-testid="app-content"] *').forEach(element => {
        if (element.scrollTop) element.scrollTop = 0;
      });
    });
    return () => cancelAnimationFrame(frame);
  }, [pathname]);
  return null;
}
