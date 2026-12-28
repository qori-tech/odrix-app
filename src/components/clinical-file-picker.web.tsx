import { appColor } from '@/components/app-colors';
import { useId, useRef, useState } from 'react';
import type { PickerProps } from './clinical-file-picker';

export function ClinicalFilePicker({ onFiles, multiple = true, label = 'Adjuntar archivos', imagesOnly = false }: PickerProps) {
  const input = useRef<HTMLInputElement>(null);
  const id = useId();
  const [error, setError] = useState('');
  return <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
    <button type="button" onClick={() => input.current?.click()} style={{ alignSelf: 'flex-start', minHeight: 40, padding: '0 14px', background: appColor('#6D5DFB', 'surface'), color: 'white', border: 0, borderRadius: 8, font: '500 12px Inter, sans-serif', cursor: 'pointer' }}>{label}</button>
    <input ref={input} id={id} aria-label={label} type="file" accept={imagesOnly ? 'image/jpeg,image/png,image/webp' : 'application/pdf,image/jpeg,image/png,image/webp'} multiple={multiple} style={{ display: 'none' }} onChange={event => {
      const files = Array.from(event.target.files ?? []);
      const accepted = files.filter(file => (imagesOnly ? ['image/jpeg', 'image/png', 'image/webp'] : ['application/pdf', 'image/jpeg', 'image/png', 'image/webp']).includes(file.type) && file.size > 0 && file.size <= 20 * 1024 * 1024);
      setError(accepted.length !== files.length ? `Algunos archivos no se adjuntaron. Usa ${imagesOnly ? 'JPG, PNG o WEBP' : 'PDF, JPG, PNG o WEBP'} de hasta 20 MB por archivo.` : '');
      if (accepted.length) onFiles(accepted.map(file => ({ name: file.name, mime: file.type, size: file.size, url: URL.createObjectURL(file) })));
      event.target.value = '';
    }} />
    {!!error && <span role="status" style={{ color: appColor('#BE3948', 'text'), font: '12px Inter, sans-serif' }}>{error}</span>}
  </div>;
}

export function ClinicalFileActions({ url, name }: { url: string; name: string }) {
  return <div style={{ display: 'flex', gap: 16, flexWrap: 'wrap', font: '500 12px Inter, sans-serif' }}>
    <a href={url} target="_blank" rel="noopener noreferrer" style={{ color: appColor('#6D5DFB', 'text'), padding: '10px 0' }} aria-label={`Abrir ${name}`}>Abrir archivo</a>
    <a href={url} download={name} style={{ color: appColor('#52525B', 'text'), padding: '10px 0' }} aria-label={`Descargar ${name}`}>Descargar</a>
  </div>;
}
