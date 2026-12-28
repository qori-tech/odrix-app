import { useNativeTheme } from '@/components/native-theme';
import Ionicons from '@expo/vector-icons/Ionicons';
import { View } from 'react-native';
import { MobileButton } from './mobile-ui';
export function AppTopBar({ actionLabel = 'Nueva cita', actionIcon = 'add', onAction, disabled = false }: {
  actionLabel?: string; actionIcon?: keyof typeof Ionicons.glyphMap; showSearch?: boolean; iconOnly?: boolean; actionOnly?: boolean; onAction?: () => void; disabled?: boolean;
}) {
  const { themeStyle } = useNativeTheme();
  return <View style={themeStyle({ alignSelf: 'flex-end', maxWidth: '100%' })}><MobileButton label={actionLabel} icon={actionIcon} onPress={() => onAction?.()} disabled={disabled || !onAction} /></View>;
}
