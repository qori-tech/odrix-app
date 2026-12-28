import { Text } from 'react-native';
import type { ClinicSettings } from './clinic-settings';

export type ClinicBrandingProps = { name: string; logo?: string; cover?: string; onChange: (patch: Pick<ClinicSettings, 'logo' | 'cover'>) => void; onBusyChange?: (busy: boolean) => void };
export function ClinicBrandingField(_props: ClinicBrandingProps) {
  return <Text>La carga de imágenes está disponible en la versión web.</Text>;
}
