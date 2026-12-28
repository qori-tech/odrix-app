import { useNativeTheme } from '@/components/native-theme';
import Ionicons from '@expo/vector-icons/Ionicons';
import { Image } from 'expo-image';
import { Link } from 'expo-router';
import { useRef, useState, type ComponentRef } from 'react';
import { Modal, Platform, Pressable, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { accountInitials } from './account-model';
import { appColor } from './app-colors';
import { useClinicStore } from './clinic-store';
import { SignOutButton } from './sign-out-button';

export function AccountMenu({ variant = 'avatar', collapsed = false, onNavigate }: { variant?: 'avatar' | 'sidebar'; collapsed?: boolean; onNavigate?: () => void }) {
  const { themeStyle, themeColor } = useNativeTheme();
  const { profile } = useClinicStore();
  const { width, height } = useWindowDimensions();
  const webCard=Platform.OS==='web' && variant==='sidebar' && !collapsed;
  const anchor = useRef<ComponentRef<typeof Pressable>>(null);
  const [open, setOpen] = useState(false);
  const [position, setPosition] = useState({ x: 0, y: 20, width: 44, height: 44 });
  const [menuHeight, setMenuHeight] = useState(236);
  const menuWidth = Math.min(variant === 'sidebar' ? 248 : 264, width - 24);
  const close = () => setOpen(false);
  const navigate = () => { close(); onNavigate?.(); };
  const show = () => anchor.current?.measureInWindow((x, y, width, height) => {
    setPosition({ x, y, width, height });
    setOpen(true);
  });
  return <>
    <Pressable ref={anchor} accessibilityRole="button" accessibilityLabel="Abrir menú de cuenta" aria-haspopup="dialog" accessibilityState={{ expanded: open }} onPress={show}
      style={themeStyle(({ hovered, pressed }) => [s.trigger, variant === 'sidebar' && s.profileTrigger,webCard && s.webCard, variant === 'sidebar' && collapsed && s.compactProfile, (hovered || pressed || open) && { backgroundColor: appColor('#EEECFF', 'surface') }])}>
      <View style={themeStyle([s.avatar,webCard && s.webAvatar])}>{profile.photo ? <Image source={{ uri: profile.photo }} contentFit="cover" accessibilityLabel={`Foto de ${profile.name}`} style={themeStyle(StyleSheet.absoluteFill)} /> : <Text style={themeStyle([s.initials,webCard && s.webInitials])}>{accountInitials(profile.name)}</Text>}</View>
      {variant === 'sidebar' && !collapsed && <><View style={themeStyle([s.profileInfo,webCard && s.webInfo])}><Text numberOfLines={1} style={themeStyle([s.profileName,webCard && s.webName])}>{profile.name}</Text><Text numberOfLines={1} style={themeStyle([s.profileEmail,webCard && s.webEmail])}>{profile.email}</Text></View><Ionicons name={webCard?'chevron-expand':open ? 'chevron-down' : 'chevron-up'} size={webCard?12:14} color={themeColor(appColor('#92929F'))} /></>}
    </Pressable>
    <Modal visible={open} transparent animationType="fade" onRequestClose={close}>
      <View style={themeStyle(s.overlay)}>
        <Pressable accessibilityRole="button" accessibilityLabel="Cerrar menú de cuenta" onPress={close} style={themeStyle(StyleSheet.absoluteFill)} />
        <View testID="account-menu" accessibilityViewIsModal accessibilityLabel="Menú de cuenta" onLayout={event => setMenuHeight(event.nativeEvent.layout.height)} style={themeStyle([s.menu, { width: menuWidth, left: Math.max(12, Math.min(variant === 'sidebar' ? position.x : position.x + position.width - menuWidth, width - menuWidth - 12)), top: Math.max(12, Math.min(variant === 'sidebar' ? position.y - menuHeight - 8 : position.y + position.height + 8, height - menuHeight - 12)) }])}>
          <View style={themeStyle(s.identity)}><Text numberOfLines={1} style={themeStyle(s.name)}>{profile.name}</Text><Text numberOfLines={1} style={themeStyle(s.email)}>{profile.email}</Text></View>
          <MenuLink href="/cuenta" label="Mi cuenta" icon="person-circle-outline" onPress={navigate} />
          <MenuLink href="/configuracion" label="Configuración" icon="settings-outline" onPress={navigate} />
          <View style={themeStyle(s.divider)} />
          <SignOutButton onSignOut={navigate} />
        </View>
      </View>
    </Modal>
  </>;
}

function MenuLink({ href, label, icon, onPress }: { href: '/cuenta' | '/configuracion'; label: string; icon: keyof typeof Ionicons.glyphMap; onPress: () => void }) {
  const { themeStyle, themeColor } = useNativeTheme();
  const [hovered, setHovered] = useState(false);
  return <Link href={href} asChild><Pressable accessibilityLabel={label} onPress={onPress} onHoverIn={() => setHovered(true)} onHoverOut={() => setHovered(false)}>
    <View style={themeStyle([s.item, hovered && { backgroundColor: appColor('#F4F3F8', 'surface') }])}><Ionicons name={icon} size={17} color={themeColor(appColor('#71717A'))} /><Text style={themeStyle(s.itemText)}>{label}</Text></View>
  </Pressable></Link>;
}

const s = StyleSheet.create({
  trigger: { width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center' },
  profileTrigger: { width: '100%', minHeight: 58, height: 'auto', borderRadius: 10, flexDirection: 'row', justifyContent: 'flex-start', gap: 10, paddingHorizontal: 8, paddingVertical: 10 },
  webCard:{minHeight:48,paddingHorizontal:8,paddingVertical:8,gap:8,borderRadius:11,
    backgroundColor:appColor('#FFFFFF','surface'),borderWidth:1,borderColor:appColor('#E9E9F1','border'),
    boxShadow:'0 2px 6px rgba(24,24,39,0.035)'},
  webAvatar:{width:28,height:28,borderRadius:14,backgroundColor:'#6D5DFB'},
  webInitials:{color:'#FFFFFF',fontSize:10},
  webInfo:{gap:1},
  webName:{fontSize:11,lineHeight:15,fontWeight:'600'},
  webEmail:{fontSize:9,lineHeight:13},
  compactProfile: { width: 44, height: 48, minHeight: 48, paddingHorizontal: 5, justifyContent: 'center', alignSelf: 'center' },
  profileInfo: { flex: 1, minWidth: 0, gap: 3 },
  profileName: { fontFamily: 'Inter', fontSize: 12, fontWeight: '600', color: appColor('#18181B') },
  profileEmail: { fontFamily: 'Inter', fontSize: 10, color: appColor('#92929F') },
  avatar: { width: 34, height: 34, borderRadius: 17, backgroundColor: appColor('#EEECFF', 'surface'), alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
  initials: { fontFamily: 'Inter', fontSize: 11, fontWeight: '600', color: appColor('#6D5DFB') },
  overlay: { flex: 1 },
  menu: { position: 'absolute', borderRadius: 16, padding: 8, backgroundColor: appColor('#FFFFFF', 'surface'), borderWidth: 1, borderColor: appColor('#E4E4E7', 'border'), boxShadow: '0 12px 40px rgba(24,24,27,0.14)' },
  identity: { paddingHorizontal: 14, paddingTop: 12, paddingBottom: 16, gap: 5, marginBottom: 4, borderBottomWidth: 1, borderColor: appColor('#E4E4E7', 'border') },
  name: { fontFamily: 'Inter', fontSize: 13, fontWeight: '600', color: appColor('#18181B') },
  email: { fontFamily: 'Inter', fontSize: 11, color: appColor('#71717A') },
  item: { minHeight: 44, flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 14, borderRadius: 10 },
  itemText: { fontFamily: 'Inter', fontSize: 12, fontWeight: '500', color: appColor('#52525B') },
  divider: { height: 1, backgroundColor: appColor('#E4E4E7', 'border'), marginVertical: 6, marginHorizontal: 6 },
});
