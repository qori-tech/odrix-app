import { MobileAccount } from '@/components/mobile-account';
import { AccountMenu } from '@/components/account-menu';
import { useNativeTheme } from '@/components/native-theme';
import { withMobileStyles } from '@/components/mobile-style-adapter';
import { appColor } from '@/components/app-colors';
import Ionicons from '@expo/vector-icons/Ionicons';
import { useRef, useState } from 'react';
import { router } from 'expo-router';
import {validateAccountData} from '@/lib/account-profile-model';
import type {AccountProfile} from '@/components/account-model';
import { Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View, useWindowDimensions } from 'react-native';

import { AppTopBar } from '@/components/app-topbar';
import { PageHeader } from '@/components/dashboard-header';
import { useClinicStore } from '@/components/clinic-store';
import { accountInitials } from '@/components/account-model';
import { ProfilePhotoField } from '@/components/profile-photo-field';

const THEMES = [{ key: 'light', label: 'Claro', icon: 'sunny-outline' }, { key: 'dark', label: 'Oscuro', icon: 'moon-outline' }, { key: 'system', label: 'Sistema', icon: 'desktop-outline' }] as const;

// Personal notifications: solo afectan a esta cuenta. Las de la clínica viven en
// Configuración › Notificaciones.
const NOTIFICATIONS = [
  { key: 'citas', label: 'Recordatorios de citas', description: 'Antes de cada cita que atiendes.' },
  { key: 'agenda', label: 'Cambios en la agenda', description: 'Si mueven o cancelan una de tus horas.' },
  { key: 'pacientes', label: 'Nuevos pacientes', description: 'Cuando se registra una ficha nueva.' },
  { key: 'equipo', label: 'Actividad del equipo', description: 'Resumen diario de la agenda.' },
] as const;

type NotificationKey = (typeof NOTIFICATIONS)[number]['key'];

export default function CuentaScreen() {
  const { themeStyle, themeColor, dark } = useNativeTheme();
  const { profile, saveProfile, reloadProfile, profileSaving, profileError, profileImageError } = useClinicStore();
  const { width } = useWindowDimensions();
  const [name, setName] = useState(profile.name);
  const email = profile.email;
  const [phone, setPhone] = useState(profile.phone);
  const [photo, setPhoto] = useState(profile.photo);
  const [photoBusy, setPhotoBusy] = useState(false);
  const [notice, setNotice] = useState<{ error: boolean; text: string } | null>(null);
  const [theme, setTheme] = useState(profile.theme);
  const [notifications, setNotifications] = useState<Record<NotificationKey, boolean>>(profile.notifications);
  const dirty = name !== profile.name || email !== profile.email || phone !== profile.phone || photo !== profile.photo || theme !== profile.theme || JSON.stringify(notifications) !== JSON.stringify(profile.notifications);
  const pending=useRef(false);
  const replaceDraft=(value:AccountProfile)=>{setName(value.name);setPhone(value.phone);setPhoto(value.photo);setTheme(value.theme);setNotifications({...value.notifications});};
  const discard = () => { if(profileSaving||photoBusy)return;replaceDraft(profile);setNotice(null); };
  const reload=async()=>{if(pending.current||photoBusy)return;setNotice(null);const value=await reloadProfile();if(value)replaceDraft(value);};
  const save = async () => {
    if (photoBusy||profileSaving||pending.current||profileError) return;
    const updated = { ...profile, name: name.trim().replace(/\s+/g, ' '), email: email.trim().toLowerCase(), phone: phone.trim(), photo, notifications, theme };
    const error = validateAccountData(updated);
    if (error) { setNotice({ error: true, text: error }); return; }
    pending.current=true;setNotice(null);try{const saved=await saveProfile(updated);replaceDraft(saved);setNotice({error:false,text:Platform.OS === 'web' ? 'Perfil guardado en Supabase.' : 'Cambios guardados.'});}catch(failure){setNotice({error:true,text:failure instanceof Error?failure.message:'No se pudo guardar el perfil.'});}finally{pending.current=false;}
  };

  const toggleTheme = async () => {
    if (pending.current || profileSaving || photoBusy || profileError) return;
    pending.current = true;
    setNotice(null);
    try {
      // Save only the theme on the confirmed profile; keep other local edits.
      const saved = await saveProfile({ ...profile, theme: dark ? 'light' : 'dark' });
      if (photo === profile.photo) setPhoto(saved.photo);
      setTheme(saved.theme);
    } catch (failure) {
      setNotice({ error: true, text: failure instanceof Error ? failure.message : 'No se pudo cambiar el tema.' });
    } finally { pending.current = false; }
  };
  if (Platform.OS !== 'web') return <MobileAccount
    profile={profile} name={name} phone={phone} photo={photo} theme={theme} notifications={notifications}
    busy={profileSaving || photoBusy} dirty={dirty} error={profileError}
    notice={notice ?? (profileImageError ? { error: true, text: profileImageError } : null)}
    accountMenu={<AccountMenu />}
    onName={value => { setName(value); setNotice(null); }}
    onPhone={value => { setPhone(value); setNotice(null); }}
    onTheme={value => { setTheme(value); setNotice(null); }}
    onNotification={(key, value) => { setNotifications(previous => ({ ...previous, [key]: value })); setNotice(null); }}
    onToggleTheme={() => void toggleTheme()} onSave={() => void save()} onDiscard={discard} onReload={() => void reload()}
    onPassword={() => router.push('/cambiar-clave')} onEmail={() => router.push('/cambiar-correo')}
  />;

  return (
    <ScrollView accessibilityLabel="Página de mi cuenta" contentContainerStyle={themeStyle([styles.page, width < 768 && { paddingHorizontal: 16, paddingVertical: 20 }])} keyboardShouldPersistTaps="handled">
      <PageHeader title="Mi cuenta" action={<AppTopBar actionOnly actionIcon="checkmark" actionLabel={profileSaving?'Guardando…':'Guardar cambios'} disabled={photoBusy || profileSaving || !!profileError || !dirty} onAction={()=>void save()} />} />
      <Pressable accessibilityRole="button" disabled={photoBusy||profileSaving} onPress={()=>void reload()}><Text style={themeStyle(styles.actionText)}>Descartar y recargar perfil</Text></Pressable>
      {!!profileError&&<Text accessibilityRole="alert" style={themeStyle(styles.subtitle)}>{profileError}</Text>}
      {!!profileImageError&&<Text accessibilityRole="alert" style={themeStyle(styles.subtitle)}>{profileImageError}</Text>}
      {notice && <Text accessibilityRole={notice.error ? 'alert' : undefined} accessibilityLiveRegion="polite" style={themeStyle({ fontFamily: 'Inter', fontSize: 12, color: notice.error ? appColor('#BE123C', 'text') : appColor('#15803D', 'text') })}>{notice.text}</Text>}
      {dirty && <View style={themeStyle({ flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: 12 })}><Text style={themeStyle(styles.subtitle)}>Cambios sin guardar</Text><Pressable accessibilityRole="button" disabled={photoBusy} accessibilityState={{ disabled: photoBusy }} onPress={discard} style={themeStyle({ minHeight: 36, justifyContent: 'center' })}><Text style={themeStyle(styles.actionText)}>Descartar cambios</Text></Pressable></View>}

        <View pointerEvents={profileSaving?'none':'auto'} style={themeStyle(styles.body)}>
          <View style={themeStyle(styles.mainColumn)}>
            <View style={themeStyle(styles.card)}>
              <CardHeader
                icon="person-circle-outline"
                subtitle="Datos personales de tu cuenta."
                title="Perfil"
              />

              <ProfilePhotoField disabled={profileSaving} photo={photo} initials={accountInitials(name)} onBusyChange={setPhotoBusy} onChange={value => { setPhoto(value); setNotice(null); }} />

              <Field
                icon="person-outline"
                readOnly={profileSaving}
                label="Nombre completo"
                onChangeText={value => { setName(value); setNotice(null); }}
                placeholder="Nombre y apellido"
                value={name}
              />

              <View style={themeStyle(styles.fieldRow)}>
                <Field
                  grid
                  icon="mail-outline"
                  label="Correo electrónico"
                  readOnly
                  onChangeText={() => {}}
                  placeholder="nombre@clinica.com"
                  value={email}
                />
                <Field
                  grid
                  icon="call-outline"
                  readOnly={profileSaving}
                  label="Teléfono"
                  onChangeText={value => { setPhone(value); setNotice(null); }}
                  placeholder="+51 000 000 000"
                  value={phone}
                />
              </View>
              <Pressable accessibilityRole="button" disabled={profileSaving || photoBusy} onPress={() => router.push('/cambiar-correo')} style={themeStyle({ minHeight: 44, justifyContent: 'center' })}><Text style={themeStyle(styles.actionText)}>Cambiar correo de acceso</Text></Pressable>
            </View>

            <View style={themeStyle(styles.card)}>
              <CardHeader
                icon="notifications-outline"
                subtitle="Elige qué avisos quieres recibir tú."
                title="Notificaciones"
              />

              <View style={themeStyle(styles.checkList)}>
                {NOTIFICATIONS.map((item) => (
                  <CheckRow
                    key={item.key}
                    disabled={profileSaving}
                    checked={notifications[item.key]}
                    description={item.description}
                    label={item.label}
                    onToggle={() =>
                      { setNotifications((prev) => ({ ...prev, [item.key]: !prev[item.key] })); setNotice(null); }
                    }
                  />
                ))}
              </View>

              <Text style={themeStyle(styles.footnote)}>
                Avisos, recordatorios y resumen diario en la campana.
              </Text>
            </View>
          </View>

          <View style={themeStyle(styles.sideColumn)}>
            <View style={themeStyle(styles.card)}>
              <CardHeader
                icon="lock-closed-outline"
                subtitle="Acceso a tu cuenta."
                title="Seguridad"
              />

              <View style={themeStyle(styles.passwordRow)}>
                <View style={themeStyle(styles.passwordInfo)}>
                  <Text style={themeStyle(styles.rowLabel)}>Contraseña</Text>
                  <Text style={themeStyle(styles.rowDescription)}>Gestionada por Supabase</Text>
                </View>
              </View>

              <Pressable accessibilityRole="button" disabled={profileSaving || photoBusy} onPress={() => router.push('/cambiar-clave')} style={themeStyle({ minHeight: 44, justifyContent: 'center' })}><Text style={themeStyle(styles.actionText)}>Cambiar contraseña</Text></Pressable>
            </View>

            <View style={themeStyle(styles.card)}>
              <CardHeader
                icon="options-outline"
                subtitle="Personaliza tu experiencia."
                title="Preferencias"
              />

              <View style={themeStyle(styles.selectRow)}><Text style={themeStyle(styles.rowLabel)}>Idioma</Text><Text style={themeStyle(styles.selectValueText)}>Español</Text></View>
              <View style={themeStyle({ gap: 10 })}><Text style={themeStyle(styles.rowLabel)}>Apariencia</Text><View accessibilityRole="radiogroup" accessibilityLabel="Apariencia" style={themeStyle({ flexDirection: 'row', flexWrap: 'wrap', gap: 8 })}>{THEMES.map(item => <Pressable key={item.key} accessibilityRole="radio" accessibilityLabel={`Tema ${item.label}`} aria-checked={theme === item.key} accessibilityState={{ checked: theme === item.key, disabled: profileSaving }} disabled={profileSaving} onPress={() => { setTheme(item.key); setNotice(null); }} style={themeStyle(({ hovered }) => [{ flexGrow: 1, flexBasis: 78, minHeight: 72, padding: 12, gap: 8, borderRadius: 10, borderWidth: 1, borderColor: appColor(theme === item.key ? '#6D5DFB' : '#E4E4E7', 'border'), backgroundColor: appColor(theme === item.key ? '#EEECFF' : '#FFFFFF', 'surface'), alignItems: 'center', justifyContent: 'center' }, hovered && { opacity: 0.8 }])}><Ionicons name={item.icon} size={19} color={themeColor(appColor(theme === item.key ? '#6D5DFB' : '#71717A'))} /><Text style={themeStyle([styles.selectValueText, theme === item.key && styles.actionText])}>{item.label}</Text></Pressable>)}</View><Text style={themeStyle(styles.footnote)}>Se aplica al guardar. Otros idiomas, próximamente.</Text></View>
            </View>
          </View>
        </View>
    </ScrollView>
  );
}

function CardHeader({
  title,
  subtitle,
  icon,
}: {
  title: string;
  subtitle: string;
  icon: keyof typeof Ionicons.glyphMap;
}) {
  const { themeStyle, themeColor } = useNativeTheme();
  return (
    <View style={themeStyle(styles.cardHeader)}>
      <View style={themeStyle(styles.cardIcon)}>
        <Ionicons color={themeColor(appColor('#6D5DFB', 'text'))} name={icon} size={17} />
      </View>
      <View style={themeStyle(styles.cardHeaderText)}>
        <Text style={themeStyle(styles.cardTitle)}>{title}</Text>
        <Text style={themeStyle(styles.cardSubtitle)}>{subtitle}</Text>
      </View>
    </View>
  );
}

function Field({
  label,
  value,
  onChangeText,
  placeholder,
  icon,
  grid = false,
  readOnly = false,
}: {
  label: string;
  value: string;
  onChangeText: (value: string) => void;
  placeholder: string;
  icon: keyof typeof Ionicons.glyphMap;
  grid?: boolean;
  readOnly?: boolean;
}) {
  const { themeStyle, themeColor } = useNativeTheme();
  const [focused, setFocused] = useState(false);

  return (
    <View style={themeStyle([styles.field, grid && { flexBasis: 200, flexGrow: 1 }])}>
      <Text style={themeStyle(styles.fieldLabel)}>{label}</Text>
      <View style={themeStyle([styles.input, focused && styles.inputFocused])}>
        <Ionicons color={themeColor(appColor('#A1A1AA', 'text'))} name={icon} size={17} />
        <TextInput
          accessibilityLabel={label}
          readOnly={readOnly}
          maxLength={label==='Nombre completo'?160:label==='Teléfono'?40:254}
          autoCapitalize={label === 'Correo electrónico' ? 'none' : 'words'}
          keyboardType={label === 'Correo electrónico' ? 'email-address' : label === 'Teléfono' ? 'phone-pad' : 'default'}
          onBlur={() => setFocused(false)}
          onChangeText={onChangeText}
          onFocus={() => setFocused(true)}
          placeholder={placeholder}
          placeholderTextColor={themeColor(appColor('#A1A1AA', 'text'))}
          style={themeStyle(styles.inputText)}
          value={value}
        />
      </View>
    </View>
  );
}

function CheckRow({
  label,
  description,
  checked,
  onToggle,
  disabled = false,
}: {
  label: string;
  description: string;
  checked: boolean;
  onToggle: () => void;
  disabled?: boolean;
}) {
  const { themeStyle, themeColor } = useNativeTheme();
  const [hovered, setHovered] = useState(false);

  return (
    <Pressable accessibilityRole="checkbox" accessibilityLabel={label} disabled={disabled} accessibilityState={{ checked, disabled }} aria-checked={checked} onHoverIn={() => setHovered(true)} onHoverOut={() => setHovered(false)} onPress={onToggle}>
      <View style={themeStyle([styles.checkRow, hovered && styles.checkRowHovered])}>
        <View style={themeStyle([styles.checkbox, checked && styles.checkboxChecked])}>
          {checked ? <Ionicons color={themeColor(appColor('#FFFFFF', 'text'))} name="checkmark" size={13} /> : null}
        </View>
        <View style={themeStyle(styles.checkInfo)}>
          <Text style={themeStyle(styles.rowLabel)}>{label}</Text>
          <Text style={themeStyle(styles.rowDescription)}>{description}</Text>
        </View>
      </View>
    </Pressable>
  );
}

// Colors follow DESIGN.md: canvas #F8F9FC, surface #FFFFFF, primary #6D5DFB,
// ink #18181B, ink-muted #52525B, ink-subtle #71717A, hairline #E4E4E7.
const baseStyles = StyleSheet.create({
  page: { flexGrow: 1, gap: 24, paddingHorizontal: 32, paddingVertical: 28 },

  header: { gap: 4 },
  title: { color: appColor('#18181B', 'text'), fontFamily: 'Inter', fontSize: 24, fontWeight: '600', letterSpacing: -0.6 },
  subtitle: { color: appColor('#71717A', 'text'), fontFamily: 'Inter', fontSize: 13 },

  scroll: { flex: 1 },
  scrollBody: { paddingBottom: 24, paddingRight: 16 },
  body: { flexDirection: 'row', flexWrap: 'wrap', gap: 16, maxWidth: 1100 },
  mainColumn: { flexBasis: 420, flexGrow: 1.6, flexShrink: 1, minWidth: 0, gap: 16 },
  sideColumn: { flexBasis: 300, flexGrow: 1, flexShrink: 1, minWidth: 0, gap: 16 },

  card: {
    backgroundColor: appColor('#FFFFFF', 'surface'),
    borderColor: appColor('#E4E4E7', 'border'),
    borderRadius: 16,
    borderWidth: 1,
    gap: 16,
    paddingHorizontal: 20,
    paddingVertical: 20,
  },
  cardHeader: { alignItems: 'center', flexDirection: 'row', gap: 12 },
  cardIcon: {
    alignItems: 'center',
    backgroundColor: appColor('#EEECFF', 'surface'),
    borderRadius: 10,
    height: 34,
    justifyContent: 'center',
    width: 34,
  },
  cardHeaderText: { flex: 1, gap: 2 },
  cardTitle: { color: appColor('#18181B', 'text'), fontFamily: 'Inter', fontSize: 15, fontWeight: '600' },
  cardSubtitle: { color: appColor('#71717A', 'text'), fontFamily: 'Inter', fontSize: 12.5 },

  photoRow: { alignItems: 'center', flexDirection: 'row', gap: 16 },
  photo: {
    alignItems: 'center',
    backgroundColor: appColor('#EEECFF', 'surface'),
    borderRadius: 9999,
    height: 76,
    justifyContent: 'center',
    width: 76,
  },
  photoText: { color: appColor('#6D5DFB', 'text'), fontFamily: 'Inter', fontSize: 25, fontWeight: '600' },
  photoActions: { flex: 1, gap: 8 },
  photoLabel: { color: appColor('#18181B', 'text'), fontFamily: 'Inter', fontSize: 13, fontWeight: '600' },
  photoButtons: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  photoHint: { color: appColor('#A1A1AA', 'text'), fontFamily: 'Inter', fontSize: 12 },

  field: { gap: 6, minWidth: 0 },
  fieldRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 12 },
  fieldLabel: { color: appColor('#52525B', 'text'), fontFamily: 'Inter', fontSize: 12.5, fontWeight: '500' },
  input: {
    alignItems: 'center',
    backgroundColor: appColor('#F8F9FC', 'surface'),
    borderColor: appColor('#E4E4E7', 'border'),
    borderRadius: 10,
    borderWidth: 1,
    flexDirection: 'row',
    gap: 10,
    height: 44,
    paddingHorizontal: 14,
  },
  inputFocused: { borderColor: appColor('#D4D4D8', 'border'), boxShadow: '0 0 0 2px rgba(109, 93, 251, 0.4)' } as any,
  inputText: { color: appColor('#18181B', 'text'), flex: 1, fontFamily: 'Inter', fontSize: 14, outlineStyle: 'none' } as any,

  checkList: { gap: 4 },
  checkRow: {
    alignItems: 'flex-start',
    borderRadius: 10,
    flexDirection: 'row',
    gap: 12,
    paddingHorizontal: 10,
    paddingVertical: 9,
  },
  checkRowHovered: { backgroundColor: appColor('#F8F9FC', 'surface') },
  checkbox: {
    alignItems: 'center',
    borderColor: appColor('#D4D4D8', 'border'),
    borderRadius: 6,
    borderWidth: 1.5,
    height: 19,
    justifyContent: 'center',
    marginTop: 1,
    width: 19,
  },
  checkboxChecked: { backgroundColor: appColor('#6D5DFB', 'surface'), borderColor: appColor('#6D5DFB', 'border') },
  checkInfo: { flex: 1, gap: 2 },
  rowLabel: { color: appColor('#18181B', 'text'), fontFamily: 'Inter', fontSize: 13, fontWeight: '500' },
  rowDescription: { color: appColor('#71717A', 'text'), fontFamily: 'Inter', fontSize: 12 },
  rowMeta: { color: appColor('#A1A1AA', 'text'), fontFamily: 'Inter', fontSize: 12 },
  footnote: { color: appColor('#A1A1AA', 'text'), fontFamily: 'Inter', fontSize: 12, lineHeight: 17 },

  passwordRow: {
    backgroundColor: appColor('#F8F9FC', 'surface'),
    borderColor: appColor('#E4E4E7', 'border'),
    borderRadius: 10,
    borderWidth: 1,
    gap: 6,
    paddingHorizontal: 14,
    paddingVertical: 12,
  },
  passwordInfo: { gap: 2 },
  passwordDots: { color: appColor('#52525B', 'text'), fontFamily: 'Inter', fontSize: 15, letterSpacing: 1 },

  actionLink: { alignItems: 'center', alignSelf: 'flex-start', flexDirection: 'row', gap: 6 },
  actionText: { color: appColor('#6D5DFB', 'text'), fontFamily: 'Inter', fontSize: 13, fontWeight: '600' },
  actionTextHovered: { color: appColor('#5C4BF0', 'text') },

  selectList: { gap: 4 },
  selectRow: {
    alignItems: 'center',
    borderRadius: 10,
    flexDirection: 'row',
    gap: 12,
    justifyContent: 'space-between',
    paddingHorizontal: 10,
    paddingVertical: 11,
  },
  selectRowHovered: { backgroundColor: appColor('#F8F9FC', 'surface') },
  selectValue: { alignItems: 'center', flexDirection: 'row', gap: 6 },
  selectValueText: { color: appColor('#71717A', 'text'), fontFamily: 'Inter', fontSize: 13 },

  ghostButton: {
    alignItems: 'center',
    backgroundColor: appColor('#FFFFFF', 'surface'),
    borderColor: appColor('#E4E4E7', 'border'),
    borderRadius: 9999,
    borderWidth: 1,
    flexDirection: 'row',
    gap: 6,
    height: 34,
    paddingHorizontal: 14,
  },
  ghostButtonHovered: { backgroundColor: appColor('#F8F9FC', 'surface'), borderColor: appColor('#D4D4D8', 'border') },
  ghostButtonText: { color: appColor('#52525B', 'text'), fontFamily: 'Inter', fontSize: 13, fontWeight: '500' },
});

const styles = withMobileStyles(baseStyles, {
  page: { paddingHorizontal: 18, paddingVertical: 18, gap: 16, backgroundColor: '#F8F9FC' }, body: { flexDirection: 'column', flexWrap: 'nowrap', maxWidth: '100%', gap: 14 }, mainColumn: { flexBasis: 'auto', flexGrow: 0, width: '100%', gap: 14 }, sideColumn: { flexBasis: 'auto', flexGrow: 0, width: '100%', gap: 14 },
  card: { paddingHorizontal: 16, paddingVertical: 16, gap: 16, borderColor: '#ECECF1', borderRadius: 16 }, cardHeader: { gap: 9 }, cardTitle: { fontSize: 15 }, cardSubtitle: { fontSize: 11, lineHeight: 17 }, cardIcon: { width: 32, height: 32, borderRadius: 11 }, input: { height: 48, borderRadius: 12, borderColor: '#ECECF1', backgroundColor: '#FAF9FE', paddingHorizontal: 12 }, inputText: { fontSize: 13, minWidth: 0 }, inputFocused: { borderColor: '#6D5DFB', boxShadow: undefined }, fieldLabel: { fontSize: 11 },
  checkRow: { minHeight: 56, paddingHorizontal: 0, paddingVertical: 10 }, rowLabel: { fontSize: 12 }, rowDescription: { fontSize: 11, lineHeight: 17 }, rowMeta: { fontSize: 10 }, footnote: { fontSize: 10, lineHeight: 16 }, passwordRow: { borderRadius: 13, borderColor: '#ECECF1' }, actionLink: { minHeight: 44 }, actionText: { fontSize: 12 }, selectRow: { minHeight: 48, paddingHorizontal: 0 }, selectValueText: { fontSize: 12 }, ghostButton: { height: 44, borderRadius: 13 }, ghostButtonText: { fontSize: 11 },
});
