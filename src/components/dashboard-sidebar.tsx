import Ionicons from '@expo/vector-icons/Ionicons';
import { Link, usePathname, useRouter } from 'expo-router';
import { useEffect, useRef, useState, type ComponentRef } from 'react';
import { Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View, useWindowDimensions } from 'react-native';
import { AccountMenu } from './account-menu';
import { appColor } from './app-colors';
import { useClinicStore } from './clinic-store';

type NavItem = { href: '/dashboard' | '/agenda' | '/pacientes' | '/tratamientos' | '/equipo' | '/bot' | '/configuracion' | '/cuenta'; icon: keyof typeof Ionicons.glyphMap; label: string };
const GROUPS: { label: string; items: NavItem[] }[] = [
  { label: 'Principal', items: [
    { href: '/dashboard', icon: 'grid-outline', label: 'Dashboard' },
    { href: '/agenda', icon: 'calendar-outline', label: 'Agenda' },
  ] },
  { label: 'Gestión', items: [
    { href: '/pacientes', icon: 'people-outline', label: 'Pacientes' },
    { href: '/tratamientos', icon: 'pulse-outline', label: 'Seguimiento' },
    { href: '/equipo', icon: 'briefcase-outline', label: 'Equipo' },
    { href: '/bot', icon: 'chatbubbles-outline', label: 'Bot' },
  ] },
];
const SETTINGS: NavItem = { href: '/configuracion', icon: 'settings-outline', label: 'Configuración' };
const SEARCH_ITEMS: NavItem[] = [...GROUPS.flatMap(group => group.items), SETTINGS, { href: '/cuenta', icon: 'person-circle-outline', label: 'Mi cuenta' }];
const normalize = (text: string) => text.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLocaleLowerCase('es').trim();

export function DashboardSidebar({ compact = false, onNavigate }: { compact?: boolean; onNavigate?: () => void }) {
  const pathname = usePathname();
  const router = useRouter();
  const { width } = useWindowDimensions();
  const { patients, members } = useClinicStore();
  const [chosenCollapsed, setCollapsed] = useState<boolean | null>(null);
  const collapsed = chosenCollapsed ?? compact;
  const [query, setQuery] = useState('');
  const [searchFocused, setSearchFocused] = useState(false);
  const input = useRef<ComponentRef<typeof TextInput>>(null);
  const results = SEARCH_ITEMS.filter(item => normalize(item.label).includes(normalize(query)));
  const navigate = () => { setQuery(''); onNavigate?.(); };
  const search = () => { setCollapsed(false); requestAnimationFrame(() => input.current?.focus()); };
  useEffect(() => {
    if (Platform.OS !== 'web') return;
    const shortcut = (event: KeyboardEvent) => {
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'k') {
        event.preventDefault(); setCollapsed(false); requestAnimationFrame(() => input.current?.focus());
      }
    };
    window.addEventListener('keydown', shortcut);
    return () => window.removeEventListener('keydown', shortcut);
  }, []);
  const link = (item: NavItem) => <NavLink key={item.href} item={item} active={pathname === item.href} collapsed={collapsed} onNavigate={navigate} count={item.href === '/pacientes' ? patients.length : item.href === '/equipo' ? members.length : undefined} />;

  return <View testID="dashboard-sidebar" style={[s.sidebar, collapsed && s.sidebarCollapsed]}>
    <View style={[s.brandRow, collapsed && s.brandRowCollapsed]}>
      <View style={s.brandMark}><View style={s.brandDot} /></View>
      {!collapsed && <Text style={s.brand}>Odrix</Text>}
      <Pressable accessibilityRole="button" accessibilityLabel={collapsed ? 'Expandir navegación' : 'Contraer navegación'} accessibilityState={{ expanded: !collapsed }} onPress={() => { setCollapsed(!collapsed); setQuery(''); }} style={({ hovered }) => [s.toggle, !collapsed && { marginLeft: 'auto' }, hovered && s.hover]}><Ionicons name={collapsed ? 'chevron-forward' : 'chevron-back'} size={15} color={appColor('#71717A')} /></Pressable>
    </View>

    {collapsed ? <Pressable accessibilityRole="button" accessibilityLabel="Buscar sección" onPress={search} style={({ hovered }) => [s.searchCompact, hovered && s.hover]}><Ionicons name="search-outline" size={17} color={appColor('#71717A')} /></Pressable> : <View style={[s.search, searchFocused && s.searchFocused]}>
      <Ionicons name="search-outline" size={15} color={appColor('#92929F')} />
      <TextInput ref={input} accessibilityLabel="Buscar sección" placeholder="Buscar sección…" placeholderTextColor={appColor('#92929F')} value={query} maxLength={100} onFocus={() => setSearchFocused(true)} onBlur={() => setSearchFocused(false)} onChangeText={setQuery} onSubmitEditing={() => { if (query.trim() && results.length === 1) { router.push(results[0].href); navigate(); } }} style={s.searchInput} />
      {query ? <Pressable accessibilityRole="button" accessibilityLabel="Limpiar búsqueda de secciones" onPress={() => { setQuery(''); input.current?.focus(); }} hitSlop={8}><Ionicons name="close" size={14} color={appColor('#71717A')} /></Pressable> : width >= 768 && <Text style={s.shortcut}>Ctrl K</Text>}
    </View>}

    <ScrollView style={s.navigationScroll} contentContainerStyle={s.navigation} showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled">
      {!!query.trim() ? <View style={s.group}><Text style={s.groupLabel}>Resultados</Text>{results.map(link)}{results.length === 0 && <Text style={s.empty}>No hay secciones con ese nombre.</Text>}</View> : GROUPS.map((group, index) => <View key={group.label} style={[s.group, collapsed && index > 0 && s.compactGroup]}>
        {!collapsed && <Text style={s.groupLabel}>{group.label}</Text>}
        {group.items.map(link)}
      </View>)}
    </ScrollView>

    <View style={s.footer}>
      <NavLink item={SETTINGS} active={pathname===SETTINGS.href} collapsed={collapsed} onNavigate={navigate} subtle/>
      <View style={s.profile}><AccountMenu variant="sidebar" collapsed={collapsed} onNavigate={onNavigate} /></View>
    </View>


  </View>;
}

function NavLink({ item, active, collapsed, onNavigate, count, subtle=false }: { item: NavItem; active: boolean; collapsed: boolean; onNavigate: () => void; count?: number; subtle?:boolean }) {
  const [hovered, setHovered] = useState(false);
  const [focused, setFocused] = useState(false);
  const anchor = useRef<ComponentRef<typeof Pressable>>(null);
  const [position, setPosition] = useState({ x: 0, y: 0 });
  const measure = () => anchor.current?.measureInWindow((x, y, width) => setPosition({ x: x + width + 8, y }));
  return <Link asChild href={item.href}><Pressable ref={anchor} accessibilityLabel={item.label} accessibilityState={{ selected: active }} onPress={onNavigate} onFocus={() => { setFocused(true); measure(); }} onBlur={() => setFocused(false)} onHoverIn={() => { setHovered(true); measure(); }} onHoverOut={() => setHovered(false)}>
    <View style={[s.link, subtle && !collapsed && s.footerLink, collapsed && s.linkCollapsed, active && s.linkActive, !active && hovered && s.hover]}>
      <Ionicons name={item.icon} size={subtle && !collapsed?15:17} color={active ? '#FFFFFF' : appColor('#71717A')} />
      {!collapsed && <><Text style={[s.linkText,subtle && s.footerLinkText, active && s.linkTextActive]}>{item.label}</Text>{count !== undefined && <Text style={[s.count, active && s.countActive]}>{count}</Text>}</>}
      {collapsed && (hovered || focused) && <View pointerEvents="none" style={[s.tooltip, Platform.OS === 'web' ? { position: 'fixed', left: position.x, top: position.y } as any : { left: '100%', top: 0 }]}><Text style={s.tooltipText}>{item.label}</Text></View>}
    </View>
  </Pressable></Link>;
}

const s = StyleSheet.create({
  sidebar: { width: 232, height: '100%', minHeight: 0, paddingHorizontal: 12, paddingVertical: 16, backgroundColor: appColor('#F4F4F7', 'surface'), borderRightWidth: 1, borderColor: appColor('#E4E4E7', 'border') },
  sidebarCollapsed: { width: 68, paddingHorizontal: 10 },
  brandRow: { minHeight: 40, flexDirection: 'row', alignItems: 'center', gap: 9, paddingHorizontal: 6, marginBottom: 18 },
  brandRowCollapsed: { flexDirection: 'column', paddingHorizontal: 0, gap: 10 },
  brandMark: { width: 25, height: 25, borderRadius: 7, backgroundColor: appColor('#6D5DFB', 'surface'), alignItems: 'center', justifyContent: 'center', transform: [{ rotate: '-10deg' }] },
  brandDot: { width: 7, height: 7, borderRadius: 2, backgroundColor: '#FFFFFF' },
  brand: { fontFamily: 'Inter', fontSize: 19, fontWeight: '700', letterSpacing: -.8, color: appColor('#18181B') },
  toggle: { width: 28, height: 28, borderRadius: 7, alignItems: 'center', justifyContent: 'center' },
  search: { flexDirection: 'row', alignItems: 'center', gap: 7, minHeight: 36, paddingHorizontal: 9, borderRadius: 8, backgroundColor: appColor('#FFFFFF', 'surface'), borderWidth: 1, borderColor: appColor('#E4E4E7', 'border'), marginBottom: 24 },
  searchInput: { flex: 1, minWidth: 0, height: 36, paddingVertical: 0, fontFamily: 'Inter', fontSize: 11, color: appColor('#18181B'), outlineWidth: 0 },
  searchFocused: { borderColor: appColor('#6D5DFB', 'border'), boxShadow: '0 0 0 2px rgba(109,93,251,.12)' },
  shortcut: { fontFamily: 'Inter', fontSize: 9, color: appColor('#92929F'), backgroundColor: appColor('#F4F4F7', 'surface'), paddingHorizontal: 4, paddingVertical: 2, borderRadius: 4 },
  searchCompact: { minHeight: 40, alignItems: 'center', justifyContent: 'center', borderRadius: 8, marginBottom: 18 },
  navigationScroll: { flex: 1, minHeight: 0 }, navigation: { gap: 18, paddingBottom: 16 }, group: { gap: 4 }, compactGroup: { borderTopWidth: 1, borderTopColor: appColor('#E4E4E7', 'border'), paddingTop: 14 },
  groupLabel: { fontFamily: 'Inter', fontSize: 10, fontWeight: '500', color: appColor('#92929F'), paddingHorizontal: 10, marginBottom: 5 },
  link: { minHeight: 38, flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 10, borderRadius: 8 },
  linkCollapsed: { justifyContent: 'center', paddingHorizontal: 0 },
  linkActive: { backgroundColor: appColor('#6D5DFB', 'surface'), boxShadow: '0 2px 6px rgba(109,93,251,.18)' },
  hover: { backgroundColor: appColor('#EAEAF0', 'surface') },
  linkText: { flex: 1, fontFamily: 'Inter', fontSize: 12, lineHeight: 17, fontWeight: '500', color: appColor('#71717A') },
  linkTextActive: { color: '#FFFFFF', fontWeight: '600' },
  count: { fontFamily: 'Inter', fontSize: 10, color: appColor('#92929F'), backgroundColor: appColor('#EAEAF0', 'surface'), paddingHorizontal: 6, paddingVertical: 2, borderRadius: 5 }, countActive: { color: '#FFFFFF', backgroundColor: 'rgba(255,255,255,.18)' },
  empty: { fontFamily: 'Inter', fontSize: 11, lineHeight: 18, color: appColor('#71717A'), paddingHorizontal: 10, paddingVertical: 8 },
  footer: { marginTop: 'auto', gap: 8,paddingTop:8 },
  footerLink:{minHeight:36,gap:8},
  footerLinkText:{fontSize:11,lineHeight:16},
  profile: { paddingTop: 2 },
  tooltip: { position: 'absolute', zIndex: 1000, minWidth: 100, paddingHorizontal: 10, paddingVertical: 8, borderRadius: 7, backgroundColor: appColor('#18181B', 'surface') }, tooltipText: { fontFamily: 'Inter', fontSize: 11, color: '#FFFFFF' },
});
