import { appColor } from '@/components/app-colors';
import Ionicons from '@expo/vector-icons/Ionicons';
import { useState } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';

export function AppTopBar({
  actionLabel = 'Nueva cita',
  actionIcon = 'add',
  showSearch = true,
  iconOnly = false,
  actionOnly = false,
  onAction,
  disabled = false,
}: {
  actionLabel?: string;
  actionIcon?: keyof typeof Ionicons.glyphMap;
  showSearch?: boolean;
  iconOnly?: boolean;
  actionOnly?: boolean;
  onAction?: () => void;
  disabled?: boolean;
}) {
  const [query, setQuery] = useState('');
  const [focused, setFocused] = useState(false);

  return (
    <View style={[styles.topBar, !showSearch && styles.topBarWithoutSearch]}>
      {showSearch && !actionOnly && <View style={[styles.search, focused && styles.searchFocused]}>
        <Ionicons color={appColor('#71717A', 'text')} name="search-outline" size={19} />
        <TextInput
          onBlur={() => setFocused(false)}
          onChangeText={setQuery}
          onFocus={() => setFocused(true)}
          placeholder="Buscar"
          placeholderTextColor={appColor('#A1A1AA', 'text')}
          style={styles.searchInput}
          value={query}
        />
      </View>}

      <View style={styles.actions}>
        <Pressable onPress={onAction} disabled={disabled} accessibilityRole="button" accessibilityLabel={actionLabel} accessibilityState={{ disabled }} style={({ hovered, pressed }) => [styles.newButton, actionOnly && styles.compactButton, iconOnly && styles.iconButton, (hovered || pressed) && !disabled && { backgroundColor: appColor('#5C4BF0', 'surface') }, disabled && { opacity: 0.5 }]}>
          <Ionicons color={appColor('#FFFFFF', 'text')} name={actionIcon} size={17} />
          {!iconOnly && <Text style={[styles.newButtonText, actionOnly && styles.compactText]}>{actionLabel}</Text>}
        </Pressable>
        {!actionOnly && <Pressable style={styles.avatar}>
          <Text style={styles.avatarText}>CA</Text>
        </Pressable>}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  topBarWithoutSearch: { justifyContent: 'flex-end' },
  topBar: { alignItems: 'center', flexDirection: 'row', gap: 24, justifyContent: 'space-between' },
  search: {
    alignItems: 'center',
    backgroundColor: appColor('#FFFFFF', 'surface'),
    borderColor: appColor('#E4E4E7', 'border'),
    borderRadius: 9999,
    borderWidth: 1,
    flex: 1,
    flexDirection: 'row',
    gap: 10,
    height: 48,
    maxWidth: 620,
    paddingHorizontal: 20,
  },
  searchFocused: { borderColor: appColor('#D4D4D8', 'border'), boxShadow: '0 0 0 2px rgba(109, 93, 251, 0.4)' } as any,
  searchInput: { color: appColor('#18181B', 'text'), flex: 1, fontFamily: 'Inter', fontSize: 15, outlineStyle: 'none' } as any,
  actions: { alignItems: 'center', flexDirection: 'row', gap: 12 },
  newButton: {
    alignItems: 'center',
    backgroundColor: appColor('#6D5DFB', 'surface'),
    borderRadius: 9999,
    flexDirection: 'row',
    gap: 6,
    height: 44,
    paddingHorizontal: 20,
  },
  newButtonText: { color: appColor('#FFFFFF', 'text'), fontFamily: 'Inter', fontSize: 14, fontWeight: '500' },
  iconButton: { width: 44, paddingHorizontal: 0, justifyContent: 'center' },
  compactButton: { borderRadius: 8, height: 38, paddingHorizontal: 14 },
  compactText: { fontSize: 12 },
  avatar: {
    alignItems: 'center',
    backgroundColor: appColor('#EEECFF', 'surface'),
    borderRadius: 9999,
    height: 44,
    justifyContent: 'center',
    width: 44,
  },
  avatarText: { color: appColor('#6D5DFB', 'text'), fontFamily: 'Inter', fontSize: 14, fontWeight: '600' },
});
