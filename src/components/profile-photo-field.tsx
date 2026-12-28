import { Text } from 'react-native';

export type ProfilePhotoProps = { photo?: string; initials: string; onChange: (photo?: string) => void; onBusyChange?: (busy: boolean) => void; disabled?: boolean };
export function ProfilePhotoField(_props: ProfilePhotoProps) {
  return <Text>El cambio de foto está disponible en la versión web.</Text>;
}
