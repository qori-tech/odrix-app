import { useEffect, useRef, useState } from 'react';

export function useImageUpload({ onChange, onBusyChange }: { onChange: (image: string) => void; onBusyChange?: (busy: boolean) => void }) {
  const input = useRef<HTMLInputElement>(null);
  const reader = useRef<FileReader | null>(null);
  const active = useRef(true);
  const changeCallback = useRef(onChange);
  const busyCallback = useRef(onBusyChange);
  useEffect(() => { changeCallback.current = onChange; busyCallback.current = onBusyChange; }, [onChange, onBusyChange]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  useEffect(() => {
    active.current = true;
    return () => { active.current = false; reader.current?.abort(); busyCallback.current?.(false); };
  }, []);
  const finish = (message = '') => { if (active.current) { setBusy(false); busyCallback.current?.(false); setError(message); } };
  const selectFile = (file?: File) => {
    if (!file || busy) return;
    if (!['image/png', 'image/jpeg', 'image/webp'].includes(file.type) || !file.size || file.size > 5 * 1024 * 1024) { setError('Usa una imagen PNG, JPG o WEBP de hasta 5 MB.'); return; }
    setBusy(true); busyCallback.current?.(true); setError('');
    const fileReader = new FileReader(); reader.current = fileReader;
    fileReader.onerror = () => finish('No se pudo leer la imagen. Inténtalo de nuevo.');
    fileReader.onload = () => {
      if (!active.current) return;
      const value = fileReader.result;
      if (typeof value !== 'string') { finish('No se pudo leer la imagen.'); return; }
      const image = new window.Image();
      image.onload = () => { if (active.current) { changeCallback.current(value); finish(); } };
      image.onerror = () => finish('El archivo no contiene una imagen válida.');
      image.src = value;
    };
    fileReader.readAsDataURL(file);
  };
  return { input, busy, error, selectFile, clearError: () => setError('') };
}
