import { Text } from 'react-native';

export type ClinicalUpload = { name: string; size: number; mime: string; url: string };
export type PickerProps = { onFiles: (files: ClinicalUpload[]) => void; multiple?: boolean; label?: string; imagesOnly?: boolean };
export function ClinicalFilePicker(_props: PickerProps) { return <Text>Los adjuntos de esta versión están disponibles en la aplicación web.</Text>; }
export function ClinicalFileActions(_props: { url: string; name: string }) { return null; }
