import { MobileSettings, MOBILE_SETTINGS_SECTIONS, type MobileSettingsSection } from '@/components/mobile-settings';
import { MobileClinicSettings } from '@/components/mobile-clinic-settings';
import { useNativeTheme } from '@/components/native-theme';
import { withMobileStyles } from '@/components/mobile-style-adapter';
import { appColor } from '@/components/app-colors';
import Ionicons from '@expo/vector-icons/Ionicons';
import { Link } from 'expo-router';
import { useRef, useState } from 'react';
import { Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View, useWindowDimensions } from 'react-native';

import { AppTopBar } from '@/components/app-topbar';
import { PageHeader } from '@/components/dashboard-header';
import { useClinicStore } from '@/components/clinic-store';
import { validateClinicSettings, type ClinicSettings, type DaySchedule } from '@/components/clinic-settings';
import { ServiceCatalog } from '@/components/service-catalog';
import { AgendaPreferences } from '@/components/agenda-preferences';
import { ClinicBrandingField } from '@/components/clinic-branding-field';
import { RoleSettings } from '@/components/role-settings';
import { validateNotificationSettings, type NotificationSettings } from '@/components/notification-settings';

const TABS = [
  { key: 'clinica', label: 'Clínica' },
  { key: 'servicios', label: 'Servicios' },
  { key: 'agenda', label: 'Agenda' },
  { key: 'notificaciones', label: 'Notificaciones' },
  { key: 'roles', label: 'Roles y permisos' },
  { key: 'ayuda', label: 'Ayuda' },
] as const;

const REMINDER_TIMES = [
  { key: '48', label: '48 h antes' },
  { key: '24', label: '24 h antes' },
  { key: '4', label: '4 h antes' },
  { key: '1', label: '1 h antes' },
] as const;

const REMINDER_CHANNELS = [
  { key: 'email', label: 'Correo al paciente', description: 'Dirección de su ficha.' },
  { key: 'whatsapp', label: 'WhatsApp al paciente', description: 'Teléfono de su ficha.' },
  { key: 'staff', label: 'Aviso al odontólogo', description: 'Recordatorio interno de la cita.' },
] as const;

const INTERNAL_EVENTS = [
  { key: 'nueva', label: 'Nueva cita agendada', description: 'Cuando recepción reserva una hora.' },
  { key: 'cancelada', label: 'Cita cancelada', description: 'Avisa a quien tenía la hora reservada.' },
  { key: 'paciente', label: 'Paciente nuevo', description: 'Cuando se registra una ficha nueva.' },
  { key: 'resumen', label: 'Resumen diario', description: 'La agenda del día a primera hora.' },
] as const;

const CONFIRMATION_RULES = [
  { key: 'pedir', label: 'Pedir confirmación al paciente', description: 'Se envía junto con el recordatorio.' },
  { key: 'whatsapp', label: 'Confirmar por WhatsApp', description: 'El paciente responde el mensaje para confirmar.' },
  { key: 'pendiente', label: 'Marcar como pendiente si no responde', description: 'La cita queda en ámbar en la agenda.' },
] as const;

const CONFIRMATION_DEADLINES = [
  { key: '48', label: '48 h antes' },
  { key: '24', label: '24 h antes' },
  { key: '12', label: '12 h antes' },
  { key: '6', label: '6 h antes' },
] as const;

type TabKey = (typeof TABS)[number]['key'];

export default function ConfiguracionScreen() {
  const { themeStyle } = useNativeTheme();
  const { width } = useWindowDimensions();
  const [tab, setTab] = useState<TabKey>('clinica');
  const [mobileSectionOpen, setMobileSectionOpen] = useState(false);
  const [mobileHoursFocus, setMobileHoursFocus] = useState(false);
  const { settings, saveSettings, settingsSaving, settingsError: settingsReadError, settingsImageError, canManageSettings, reloadSettings, notifications, saveNotifications: persistNotifications, reloadNotifications, notificationsReady, notificationsLoading, notificationsSaving, notificationsError: notificationReadError, notificationClinicId } = useClinicStore();
  const saving = useRef(false);
  const [notificationEdits, setNotificationEdits] = useState<{ clinicId: string; value: NotificationSettings } | null>(null);
  const notificationDraft = notificationEdits?.clinicId === notificationClinicId ? notificationEdits.value : notifications;
  const notificationPending = useRef(false);
  const [notificationMessage, setNotificationMessage] = useState('');
  const [notificationError, setNotificationError] = useState('');
  const notificationDirty = JSON.stringify(notificationDraft) !== JSON.stringify(notifications);
  const updateNotifications = (patch: Partial<NotificationSettings>) => { if (!canManageSettings || !notificationsReady || notificationsSaving || notificationReadError) return; setNotificationEdits({ clinicId: notificationClinicId, value: { ...notificationDraft, ...patch } }); setNotificationMessage(''); setNotificationError(''); };
  const reloadNotificationDraft = async () => { if (notificationPending.current || notificationsSaving) return; setNotificationError(''); setNotificationMessage(''); const value = await reloadNotifications(); if (value) setNotificationEdits(null); };
  const saveNotifications = async () => {
    if (notificationPending.current || notificationsSaving || !notificationsReady || !canManageSettings || notificationReadError) return;
    const validation = validateNotificationSettings(notificationDraft);
    if (validation) { setNotificationError(validation); setNotificationMessage(''); return; }
    notificationPending.current = true; setNotificationError(''); setNotificationMessage('');
    try { await persistNotifications(notificationDraft); setNotificationEdits(null); setNotificationMessage('Preferencias guardadas en Supabase.'); }
    catch (failure) { setNotificationError(failure instanceof Error ? failure.message : 'No se pudieron guardar las preferencias.'); }
    finally { notificationPending.current = false; }
  };
  const [draft, setDraft] = useState(settings);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [imageBusy, setImageBusy] = useState(false);
  const reload = async () => { if (imageBusy || settingsSaving) return; setError(''); setMessage(''); const saved = await reloadSettings(); if (saved) setDraft(saved); };
  const update = (patch: Partial<ClinicSettings>) => { if (!canManageSettings || settingsSaving) return; setDraft(current => ({ ...current, ...patch })); setMessage(''); setError(''); };
  const dirty = draft.logo !== settings.logo || draft.cover !== settings.cover || JSON.stringify({ ...draft, logo: undefined, cover: undefined }) !== JSON.stringify({ ...settings, logo: undefined, cover: undefined });
  const save = async () => {
    if (imageBusy || saving.current || !canManageSettings) return;
    const validation = validateClinicSettings(draft);
    if (validation) { setError(validation); setMessage(''); return; }
    saving.current = true; setError(''); setMessage('');
    try { const saved = await saveSettings(draft); setDraft(saved); setMessage('Cambios guardados en Supabase.'); }
    catch (failure) { setError(failure instanceof Error ? failure.message : 'No se pudo guardar la configuración.'); }
    finally { saving.current = false; }
  };

  const sectionContent = <>
        {tab === 'clinica' && Platform.OS !== 'web' && <MobileClinicSettings draft={draft} disabled={!canManageSettings || settingsSaving || !!settingsReadError} focusHours={mobileHoursFocus} onChange={update} />}
        {tab === 'clinica' && Platform.OS === 'web' && <View style={themeStyle((!canManageSettings || settingsSaving) ? {pointerEvents:'none',opacity:.65} : undefined)}><ClinicaSection draft={draft} onChange={update} onImageBusy={setImageBusy} /></View>}
        {tab === 'servicios' && <ServiceCatalog />}
        {tab === 'agenda' && <View style={themeStyle((!canManageSettings || settingsSaving) ? {pointerEvents:'none',opacity:.65} : undefined)}><AgendaPreferences draft={draft} onChange={update} onEditHours={() => { setMobileHoursFocus(true); setTab('clinica'); }} /></View>}
        {tab === 'notificaciones' && Platform.OS !== 'web' && <View style={themeStyle({ gap: 16 })}>
          <View style={themeStyle({ padding: 14, gap: 6, borderRadius: 14, backgroundColor: appColor('#EEECFF', 'surface') })}><Text style={themeStyle({ fontSize: 12, fontWeight: '600', color: appColor('#6D5DFB') })}>Avisos internos en la campana</Text><Text style={themeStyle(styles.subtitle)}>Correo y WhatsApp pendientes de conectar.</Text></View>
          {notificationsLoading && <Text accessibilityLiveRegion="polite" style={themeStyle(styles.subtitle)}>Cargando preferencias…</Text>}
          {!!notificationReadError && canManageSettings && <Text accessibilityRole="alert" style={themeStyle(styles.subtitle)}>{notificationReadError}</Text>}
          {!!notificationError && <Text accessibilityRole="alert" style={themeStyle({ fontSize: 12, lineHeight: 18, color: appColor('#BE123C') })}>{notificationError}</Text>}
          {!!notificationMessage && <Text accessibilityLiveRegion="polite" style={themeStyle({ fontSize: 12, color: appColor('#15803D') })}>Preferencias guardadas.</Text>}
          {canManageSettings && <Pressable accessibilityRole="button" accessibilityLabel="Descartar y recargar preferencias" disabled={notificationsSaving || notificationsLoading} onPress={() => void reloadNotificationDraft()} style={themeStyle({ minHeight: 44, justifyContent: 'center' })}><Text style={themeStyle({ fontSize: 11, color: appColor('#6D5DFB') })}>Recargar preferencias</Text></Pressable>}
          {canManageSettings && notificationsReady && <NotificacionesSection disabled={notificationsSaving || !!notificationReadError} draft={notificationDraft} onChange={updateNotifications} />}
        </View>}
        {tab === 'notificaciones' && Platform.OS === 'web' && <View style={themeStyle({ gap: 16 })}>
          <PendingNotifications />
          <View style={themeStyle({ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 12 })}>
            <Text style={themeStyle(styles.subtitle)}>Avisos internos en la campana · Correo y WhatsApp pendientes.</Text>
            {notificationDirty && <Text style={themeStyle(styles.subtitle)}>Cambios sin guardar</Text>}
            <Pressable accessibilityRole="button" disabled={!notificationDirty || notificationsSaving} accessibilityState={{ disabled: !notificationDirty || notificationsSaving }} onPress={() => { setNotificationEdits(null); setNotificationError(''); setNotificationMessage(''); }}><Text style={themeStyle({ fontFamily: 'Inter', fontSize: 12, color: notificationDirty ? appColor('#6D5DFB', 'text') : appColor('#A1A1AA', 'text') })}>Descartar cambios</Text></Pressable>
            {canManageSettings && <Pressable accessibilityRole="button" disabled={notificationsSaving || notificationsLoading} onPress={() => void reloadNotificationDraft()}><Text style={themeStyle(styles.subtitle)}>Descartar y recargar preferencias</Text></Pressable>}
          </View>
          {!canManageSettings && <Text style={themeStyle(styles.subtitle)}>Necesitas permiso de Configuración para consultar estas preferencias.</Text>}
          {notificationsLoading && <Text accessibilityLiveRegion="polite" style={themeStyle(styles.subtitle)}>Cargando preferencias…</Text>}
          {!!notificationReadError && canManageSettings && <Text accessibilityRole="alert" style={themeStyle(styles.subtitle)}>{notificationReadError}</Text>}
          {!!notificationError && <Text accessibilityRole="alert" style={themeStyle({ fontFamily: 'Inter', fontSize: 13, color: appColor('#BE123C', 'text') })}>{notificationError}</Text>}
          {!!notificationMessage && <Text accessibilityLiveRegion="polite" style={themeStyle({ fontFamily: 'Inter', fontSize: 13, color: appColor('#15803D', 'text') })}>{notificationMessage}</Text>}
          {canManageSettings && notificationsReady && <NotificacionesSection disabled={notificationsSaving || !!notificationReadError} draft={notificationDraft} onChange={updateNotifications} />}
        </View>}
        {tab === 'roles' && <RoleSettings />}
        {tab === 'ayuda' && <HelpSection />}
      </>;
  if (Platform.OS !== 'web') {
    const locked = settingsSaving || notificationsSaving || imageBusy;
    const selected = mobileSectionOpen ? tab : null;
    const notificationSection = tab === 'notificaciones';
    const editableSection = tab === 'clinica' || tab === 'agenda' || notificationSection;
    const changed: MobileSettingsSection[] = [...(dirty ? ['clinica', 'agenda'] as const : []), ...(notificationDirty ? ['notificaciones'] as const : [])];
    const currentDirty = notificationSection ? notificationDirty : dirty;
    const hasReadError = notificationSection ? !!notificationReadError : !!settingsReadError;
    const title = selected ? MOBILE_SETTINGS_SECTIONS.find(item => item.key === selected)!.label : 'Configuración';
    return <MobileSettings selected={selected} clinicName={draft.name} canManage={canManageSettings} busy={locked} changed={changed}
      header={<PageHeader title={title} />}
      onSelect={value => { if (!locked) { setMobileHoursFocus(false); setTab(value); setMobileSectionOpen(true); } }}
      onBack={() => { if (!locked) setMobileSectionOpen(false); }}
      save={selected && editableSection && currentDirty ? {
        disabled: locked || hasReadError || !canManageSettings || (notificationSection && !notificationsReady), busy: locked,
        onSave: () => void (notificationSection ? saveNotifications() : save()),
        onDiscard: () => { if (locked) return; if (notificationSection) { setNotificationEdits(null); setNotificationError(''); setNotificationMessage(''); } else { setDraft(settings); setError(''); setMessage(''); } },
      } : undefined}>
      {(tab === 'clinica' || tab === 'agenda') && <>
        {!!settingsReadError && <Text accessibilityRole="alert" style={themeStyle(styles.subtitle)}>{settingsReadError}</Text>}
        {!!settingsImageError && <Text accessibilityRole="alert" style={themeStyle(styles.subtitle)}>{settingsImageError}</Text>}
        <Pressable accessibilityRole="button" accessibilityLabel="Descartar y recargar configuración" disabled={locked} onPress={() => void reload()} style={themeStyle({ minHeight: 44, flexDirection: 'row', alignItems: 'center', gap: 7 })}><Ionicons name="refresh-outline" size={16} color={appColor('#6D5DFB')} /><Text style={themeStyle({ fontSize: 11, color: appColor('#6D5DFB') })}>Recargar</Text></Pressable>
      </>}
      {!!error && <Text accessibilityRole="alert" style={themeStyle({ fontSize: 12, lineHeight: 18, color: appColor('#BE123C') })}>{error}</Text>}
      {!!message && <Text accessibilityLiveRegion="polite" style={themeStyle({ fontSize: 12, lineHeight: 18, color: appColor('#15803D') })}>Cambios guardados.</Text>}
      {sectionContent}
    </MobileSettings>;
  }

  return (
    <View style={themeStyle([styles.page, width < 768 && { paddingHorizontal: 16, paddingVertical: 20 }])}>
      <PageHeader title="Configuración" action={(tab === 'clinica' || tab === 'agenda' || tab === 'notificaciones') ? <AppTopBar actionOnly actionIcon="checkmark" actionLabel={(tab === 'notificaciones' ? notificationsSaving : settingsSaving) ? 'Guardando…' : 'Guardar cambios'} disabled={tab === 'notificaciones' ? !notificationDirty || !notificationsReady || notificationsSaving || !!notificationReadError || !canManageSettings : imageBusy || settingsSaving || !!settingsReadError || !canManageSettings || !dirty} onAction={tab === 'notificaciones' ? () => void saveNotifications() : () => void save()} /> : undefined} />
      {(tab === 'clinica' || tab === 'agenda') && <View style={themeStyle({gap:8})}>{!canManageSettings && <Text style={themeStyle(styles.subtitle)}>Solo lectura. Necesitas permiso de Configuración para editar.</Text>}{!!settingsImageError && <Text accessibilityRole="alert" style={themeStyle(styles.subtitle)}>{settingsImageError}</Text>}<Pressable accessibilityRole="button" disabled={settingsSaving || imageBusy} onPress={()=>void reload()}><Text style={themeStyle(styles.subtitle)}>Descartar y recargar configuración</Text></Pressable></View>}
      {!!error && <Text accessibilityRole="alert" accessibilityLiveRegion="polite" style={themeStyle({ fontFamily: 'Inter', fontSize: 13, color: appColor('#BE123C', 'text') })}>{error}</Text>}
      {!!message && <Text accessibilityLiveRegion="polite" style={themeStyle({ fontFamily: 'Inter', fontSize: 13, color: appColor('#15803D', 'text') })}>{message}</Text>}
      {dirty && !message && <Text style={themeStyle(styles.subtitle)}>Cambios sin guardar</Text>}

      <ScrollView horizontal style={themeStyle({ flexGrow: 0 })} contentContainerStyle={themeStyle(styles.tabs)} showsHorizontalScrollIndicator={false}>
        {TABS.map((item) => (
          <TabButton
            key={item.key}
            active={tab === item.key}
            label={item.label}
            onPress={() => { if (!settingsSaving && !imageBusy && !notificationsSaving) setTab(item.key); }}
          />
        ))}
      </ScrollView>

      <ScrollView contentContainerStyle={themeStyle(styles.scrollBody)} style={themeStyle(styles.scroll)}>{sectionContent}</ScrollView>
      
    </View>
  );
}

function PendingNotifications() {
  const { themeStyle, themeColor } = useNativeTheme();
  const { appointments, agendaLoading, agendaError } = useClinicStore();
  const pending = appointments.filter(item => item.status === 'pendiente').sort((a, b) => `${a.date} ${a.time}`.localeCompare(`${b.date} ${b.time}`));
  return <View style={themeStyle([styles.formRow, { flexBasis: 'auto', flexGrow: 0 }])}>
    <View style={themeStyle(styles.panelHeading)}><Ionicons name="notifications-outline" size={19} color={themeColor(appColor('#6D5DFB', 'text'))} /><Text style={themeStyle(styles.panelTitle)}>Citas por revisar · {pending.length}</Text></View>
    {!!agendaError&&<Text accessibilityRole="alert" style={themeStyle(styles.subtitle)}>{agendaError}</Text>}
    {agendaLoading&&<Text style={themeStyle(styles.subtitle)}>Consultando agenda…</Text>}
    {!pending.length && !agendaLoading && !agendaError && <Text style={themeStyle(styles.subtitle)}>No tienes citas pendientes.</Text>}
    {pending.slice(0, 5).map(item => <Link key={item.id} href="/agenda" asChild><Pressable accessibilityLabel={`Ver cita de ${item.patient}`}><View style={themeStyle(styles.roleRow)}><Ionicons name="calendar-outline" size={17} color={themeColor(appColor('#6D5DFB', 'text'))} /><View style={themeStyle(styles.roleInfo)}><Text style={themeStyle(styles.roleName)}>{item.patient}</Text><Text style={themeStyle(styles.roleDescription)}>{item.date} · {item.time}</Text></View><Ionicons name="chevron-forward" size={16} color={themeColor(appColor('#71717A', 'text'))} /></View></Pressable></Link>)}
    <Link href="/agenda" style={themeStyle({ fontFamily: 'Inter', fontSize: 13, color: appColor('#6D5DFB', 'text') })}>Ver agenda</Link>
  </View>;
}

function HelpSection() {
  const { themeStyle, themeColor } = useNativeTheme();
  return <View style={themeStyle(styles.section)}>
    <View style={themeStyle(styles.formRow)}>
      <View style={themeStyle(styles.panelHeading)}><Ionicons name="help-circle-outline" size={19} color={themeColor(appColor('#6D5DFB', 'text'))} /><Text style={themeStyle(styles.panelTitle)}>Navegación y cuenta</Text></View>
      <Text style={themeStyle(styles.subtitle)}>{Platform.OS === 'web' ? 'Busca una sección desde el menú lateral o usa Ctrl / ⌘ + K.' : 'Usa la barra inferior y el botón + para abrir las secciones.'}</Text>
      <Text style={themeStyle(styles.subtitle)}>En tu perfil puedes abrir Mi cuenta y cerrar sesión.</Text>
      <Link href="/cuenta" style={themeStyle({ fontFamily: 'Inter', fontSize: 13, color: appColor('#6D5DFB', 'text') })}>Ir a Mi cuenta</Link>
    </View>
    <View style={themeStyle(styles.formRow)}>
      <View style={themeStyle(styles.panelHeading)}><Ionicons name="information-circle-outline" size={19} color={themeColor(appColor('#6D5DFB', 'text'))} /><Text style={themeStyle(styles.panelTitle)}>Sobre esta versión</Text></View>
      <Text style={themeStyle(styles.subtitle)}>La agenda, dashboard, ficha clínica, equipo, configuración y servicios usan Supabase. Los envíos automáticos siguen pendientes.</Text>
      <Text style={themeStyle(styles.subtitle)}>Los recordatorios todavía no envían mensajes.</Text>
    </View>
  </View>;
}

function ClinicaSection({ draft, onChange, onImageBusy }: { draft: ClinicSettings; onChange: (patch: Partial<ClinicSettings>) => void; onImageBusy: (busy: boolean) => void }) {
  const { themeStyle, themeColor } = useNativeTheme();
  const { name, phone, address, schedule } = draft;

  function updateDay(index: number, patch: Partial<DaySchedule>) {
    onChange({ schedule: schedule.map((item, i) => (i === index ? { ...item, ...patch } : item)) });
  }

  return (
    <View style={themeStyle(styles.section)}>
      <View style={themeStyle(styles.formRow)}>
        <View style={themeStyle(styles.panelHeading)}><Ionicons name="business-outline" size={19} color={themeColor(appColor('#6D5DFB', 'text'))} /><Text style={themeStyle(styles.panelTitle)}>Datos de la clínica</Text></View>
        <ClinicBrandingField name={name} logo={draft.logo} cover={draft.cover} onChange={onChange} onBusyChange={onImageBusy} />
        <View style={themeStyle(styles.stackedField)}><Text style={themeStyle(styles.fieldLabel)}>Nombre de la clínica</Text>
        <LineInput icon="business-outline" onChangeText={value => onChange({ name: value })} placeholder="Nombre" value={name} />
        </View>
        <View style={themeStyle(styles.stackedField)}><Text style={themeStyle(styles.fieldLabel)}>Teléfono</Text>
        <LineInput icon="call-outline" onChangeText={value => onChange({ phone: value })} placeholder="+51 000 000 000" value={phone} />
        </View>
        <View style={themeStyle(styles.stackedField)}><Text style={themeStyle(styles.fieldLabel)}>Dirección</Text>
        <LineInput
          icon="location-outline"
          onChangeText={value => onChange({ address: value })}
          placeholder="Calle, distrito, ciudad"
          value={address}
        />
        </View>
      </View>
      <View style={themeStyle(styles.formRow)}>
        <View style={themeStyle(styles.panelHeading)}><Ionicons name="calendar-outline" size={19} color={themeColor(appColor('#6D5DFB', 'text'))} /><Text style={themeStyle(styles.panelTitle)}>Horarios de atención</Text></View>
        <View style={themeStyle(styles.schedule)}>
          {schedule.map((item, index) => (
            <DayRow key={item.day} item={item} onChange={(patch) => updateDay(index, patch)} />
          ))}
        </View>
      </View>
    </View>
  );
}

function NotificacionesSection({ draft, onChange, disabled }: { draft: NotificationSettings; onChange: (patch: Partial<NotificationSettings>) => void; disabled: boolean }) {
  const { themeStyle } = useNativeTheme();
  const { reminderTime, channels, internal, confirmations, deadline } = draft;

  const activeChannels = REMINDER_CHANNELS.filter((item) => channels[item.key]).length;
  const activeEvents = INTERNAL_EVENTS.filter((item) => internal[item.key]).length;

  return (
    <View style={themeStyle(styles.section)}>
      <FormRow
        description="Avisos previos a la cita."
        first
        title="Recordatorios de citas">
        <View style={themeStyle(styles.reminderBlock)}>
          <ToggleBox
            disabledKeys={disabled ? ['email', 'whatsapp', 'staff'] : []}
            count={`${activeChannels} de ${REMINDER_CHANNELS.length} activos`}
            items={REMINDER_CHANNELS}
            onToggle={(key) => onChange({ channels: { ...channels, [key]: !channels[key] } })}
            title="Canales"
            values={channels}
          />

          <Text style={themeStyle(styles.fieldHint)}>Cuándo enviarlo</Text>
          <ChoiceGroup disabled={disabled} label="Recordatorio" onChange={reminderTime => onChange({ reminderTime })} options={REMINDER_TIMES} value={reminderTime} />
        </View>
      </FormRow>

      <FormRow
        description="Avisos para el equipo."
        title="Notificaciones internas">
        <ToggleBox
          disabledKeys={disabled ? ['nueva', 'cancelada', 'paciente', 'resumen'] : []}
          count={`${activeEvents} de ${INTERNAL_EVENTS.length} activos`}
          items={INTERNAL_EVENTS}
          onToggle={(key) => onChange({ internal: { ...internal, [key]: !internal[key] } })}
          title="Eventos"
          values={internal}
        />
      </FormRow>

      <FormRow
        description="Reglas de confirmación."
        title="Confirmaciones">
        <View style={themeStyle(styles.reminderBlock)}>
          <ToggleBox
            items={CONFIRMATION_RULES}
            onToggle={(key) => onChange({ confirmations: { ...confirmations, [key]: !confirmations[key] } })}
            disabledKeys={disabled ? ['pedir', 'whatsapp', 'pendiente'] : confirmations.pedir ? [] : ['whatsapp', 'pendiente']}
            title="Reglas"
            values={confirmations}
          />

          <Text style={themeStyle(styles.fieldHint)}>Plazo para confirmar</Text>
          <ChoiceGroup label="Confirmación" disabled={disabled || !confirmations.pedir} onChange={deadline => onChange({ deadline })} options={CONFIRMATION_DEADLINES} value={deadline} />
        </View>
      </FormRow>
    </View>
  );
}

function ToggleBox<Key extends string>({
  title,
  count,
  items,
  values,
  onToggle,
  disabledKeys = [],
}: {
  title: string;
  count?: string;
  items: readonly { key: Key; label: string; description: string }[];
  values: Record<Key, boolean>;
  onToggle: (key: Key) => void;
  disabledKeys?: readonly Key[];
}) {
  const { themeStyle } = useNativeTheme();
  return (
    <View style={themeStyle(styles.permBox)}>
      <View style={themeStyle(styles.permHeader)}>
        <Text style={themeStyle(styles.permHeaderTitle)}>{title}</Text>
        {count ? <Text style={themeStyle(styles.permHeaderCount)}>{count}</Text> : null}
      </View>

      {items.map((item) => (
        <View key={item.key} style={themeStyle(styles.permRow)}>
          <View style={themeStyle(styles.permInfo)}>
            <Text style={themeStyle(styles.permLabel)}>{item.label}</Text>
            <Text style={themeStyle(styles.permDescription)}>{item.description}</Text>
          </View>
          <Switch label={item.label} disabled={disabledKeys.includes(item.key)} onToggle={() => onToggle(item.key)} value={values[item.key]} />
        </View>
      ))}
    </View>
  );
}

function ChoiceGroup({
  options,
  value,
  onChange,
  label,
  disabled,
}: {
  options: readonly { key: string; label: string }[];
  value: string;
  onChange: (key: string) => void;
  label: string;
  disabled?: boolean;
}) {
  const { themeStyle } = useNativeTheme();
  return (
    <View style={themeStyle(styles.choiceGroup)}>
      {options.map((option) => (
        <Choice
          key={option.key}
          active={option.key === value}
          label={option.label}
          accessibilityLabel={`${label}: ${option.label}`}
          disabled={disabled}
          onPress={() => onChange(option.key)}
        />
      ))}
    </View>
  );
}

function Choice({ label, accessibilityLabel, disabled, active, onPress }: { label: string; accessibilityLabel: string; disabled?: boolean; active: boolean; onPress: () => void }) {
  const { themeStyle } = useNativeTheme();
  const [hovered, setHovered] = useState(false);

  return (
    <Pressable accessibilityLabel={accessibilityLabel} disabled={disabled} accessibilityRole="button" accessibilityState={{ selected: active, disabled }} style={themeStyle({ opacity: disabled ? 0.45 : 1 })} onHoverIn={() => setHovered(true)} onHoverOut={() => setHovered(false)} onPress={onPress}>
      <View style={themeStyle([styles.choice, active && styles.choiceActive, !active && hovered && styles.choiceHovered])}>
        <Text style={themeStyle([styles.choiceText, active && styles.choiceTextActive])}>{label}</Text>
      </View>
    </Pressable>
  );
}

function DayRow({
  item,
  onChange,
}: {
  item: DaySchedule;
  onChange: (patch: Partial<DaySchedule>) => void;
}) {
  const { themeStyle } = useNativeTheme();
  return (
    <View style={themeStyle(styles.dayRow)}>
      <View style={themeStyle(styles.dayLabel)}>
        <Switch label={`Atención ${item.day}`} onToggle={() => onChange({ open: !item.open })} value={item.open} />
        <Text style={themeStyle([styles.dayName, !item.open && styles.dayNameOff])}>{item.day}</Text>
      </View>

      {item.open ? (
        <View style={themeStyle(styles.dayTimes)}>
          <TimeInput label={`Apertura ${item.day}`} onChangeText={(value) => onChange({ from: value })} value={item.from} />
          <Text style={themeStyle(styles.dayDash)}>–</Text>
          <TimeInput label={`Cierre ${item.day}`} onChangeText={(value) => onChange({ to: value })} value={item.to} />
        </View>
      ) : (
        <View style={themeStyle(styles.closed)}>
          <Text style={themeStyle(styles.closedText)}>Cerrado</Text>
        </View>
      )}
    </View>
  );
}

function TimeInput({ value, onChangeText, label }: { value: string; onChangeText: (value: string) => void; label?: string }) {
  const { themeStyle, themeColor } = useNativeTheme();
  const [focused, setFocused] = useState(false);

  return (
    <TextInput
      accessibilityLabel={label}
      placeholder="HH:MM"
      maxLength={5}
      onBlur={() => setFocused(false)}
      onChangeText={onChangeText}
      onFocus={() => setFocused(true)}
      placeholderTextColor={themeColor(appColor('#A1A1AA', 'text'))}
      style={themeStyle([styles.timeInput, focused && styles.inputFocused])}
      value={value}
    />
  );
}

function Switch({ value, onToggle, label, disabled }: { value: boolean; onToggle: () => void; label?: string; disabled?: boolean }) {
  const { themeStyle } = useNativeTheme();
  return (
    <Pressable accessibilityRole="switch" aria-checked={value} accessibilityLabel={label} disabled={disabled} accessibilityState={{ checked: value, disabled }} style={themeStyle({ opacity: disabled ? 0.45 : 1 })} hitSlop={6} onPress={onToggle}>
      <View style={themeStyle([styles.switchTrack, value && styles.switchTrackOn])}>
        <View style={themeStyle([styles.switchKnob, value && styles.switchKnobOn])} />
      </View>
    </Pressable>
  );
}

function LineInput({
  value,
  onChangeText,
  placeholder,
  icon,
}: {
  value: string;
  onChangeText: (value: string) => void;
  placeholder: string;
  icon: keyof typeof Ionicons.glyphMap;
}) {
  const { themeStyle, themeColor } = useNativeTheme();
  const [focused, setFocused] = useState(false);

  return (
    <View style={themeStyle([styles.input, focused && styles.inputFocused])}>
      <Ionicons color={themeColor(appColor('#A1A1AA', 'text'))} name={icon} size={17} />
      <TextInput
        onBlur={() => setFocused(false)}
        onChangeText={onChangeText}
        onFocus={() => setFocused(true)}
        placeholder={placeholder}
        placeholderTextColor={themeColor(appColor('#A1A1AA', 'text'))}
        style={themeStyle(styles.inputText)}
        value={value}
      />
    </View>
  );
}

function FormRow({
  title,
  description,
  first,
  children,
}: {
  title: string;
  description: string;
  first?: boolean;
  children: React.ReactNode;
}) {
  const { themeStyle } = useNativeTheme();
  return (
    <View style={themeStyle([styles.formRow, !first && styles.formRowDivided])}>
      <View style={themeStyle(styles.formLabel)}>
        <Text style={themeStyle(styles.formTitle)}>{title}</Text>
        {!!description && <Text style={themeStyle(styles.formDescription)}>{description}</Text>}
      </View>
      <View style={themeStyle(styles.formField)}>{children}</View>
    </View>
  );
}

function TabButton({
  label,
  active,
  onPress,
}: {
  label: string;
  active: boolean;
  onPress: () => void;
}) {
  const { themeStyle } = useNativeTheme();
  const [hovered, setHovered] = useState(false);

  return (
    <Pressable accessibilityRole="button" accessibilityState={{ selected: active }} onHoverIn={() => setHovered(true)} onHoverOut={() => setHovered(false)} onPress={onPress}>
      <View style={themeStyle([styles.tab, active && styles.tabActive, !active && hovered && styles.tabHovered])}>
        <Text style={themeStyle([styles.tabText, active && styles.tabTextActive])}>{label}</Text>
      </View>
    </Pressable>
  );
}

// Colors follow DESIGN.md: canvas #F8F9FC, surface #FFFFFF, primary #6D5DFB,
// ink #18181B, ink-muted #52525B, ink-subtle #71717A, hairline #E4E4E7.
const baseStyles = StyleSheet.create({
  page: { flex: 1, gap: 24, paddingHorizontal: 32, paddingVertical: 28 },

  header: { gap: 4 },
  title: { color: appColor('#18181B', 'text'), fontFamily: 'Inter', fontSize: 24, fontWeight: '600', letterSpacing: -0.6 },
  subtitle: { color: appColor('#71717A', 'text'), fontFamily: 'Inter', fontSize: 13 },

  tabs: {
    alignSelf: 'flex-start',
    backgroundColor: appColor('#F1F1F3', 'surface'),
    borderRadius: 9999,
    flexDirection: 'row',
    gap: 4,
    padding: 4,
  },
  tab: { borderRadius: 9999, paddingHorizontal: 16, paddingVertical: 8 },
  tabActive: { backgroundColor: appColor('#FFFFFF', 'surface'), boxShadow: '0 1px 3px rgba(24, 24, 27, 0.08)' } as any,
  tabHovered: { backgroundColor: 'rgba(255, 255, 255, 0.6)' },
  tabText: { color: appColor('#71717A', 'text'), fontFamily: 'Inter', fontSize: 13, fontWeight: '500' },
  tabTextActive: { color: appColor('#18181B', 'text'), fontWeight: '600' },

  scroll: { flex: 1 },
  scrollBody: { paddingBottom: 80, paddingRight: 0 },
  section: { maxWidth: 1440, width: '100%', flexDirection: 'row', flexWrap: 'wrap', alignItems: 'stretch', gap: 24 },

  // Cards wrap to one column when two readable panels no longer fit.
  formRow: { flexBasis: 440, flexGrow: 1, flexShrink: 1, minWidth: 0, gap: 20, padding: 24, borderRadius: 16, borderWidth: 1, borderColor: appColor('#E4E4E7', 'border'), backgroundColor: appColor('#FFFFFF', 'surface') },
  formRowDivided: { borderTopColor: appColor('#E4E4E7', 'border'), borderTopWidth: 1 },
  formLabel: { gap: 6 },
  panelHeading: { flexDirection: 'row', alignItems: 'center', gap: 9 },
  panelTitle: { fontFamily: 'Inter', fontSize: 15, fontWeight: '600', color: appColor('#18181B', 'text') },
  stackedField: { gap: 8 },
  fieldLabel: { fontFamily: 'Inter', fontSize: 12, color: appColor('#71717A', 'text') },
  formTitle: { color: appColor('#18181B', 'text'), fontFamily: 'Inter', fontSize: 14, fontWeight: '600' },
  formDescription: { color: appColor('#71717A', 'text'), fontFamily: 'Inter', fontSize: 12.5, lineHeight: 18 },
  formField: { minWidth: 0 },

  input: {
    alignItems: 'center',
    backgroundColor: appColor('#FFFFFF', 'surface'),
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

  logoBlock: { gap: 10 },
  banner: {
    alignItems: 'flex-end',
    backgroundColor: appColor('#EEECFF', 'surface'),
    borderColor: appColor('#E4E4E7', 'border'),
    borderRadius: 14,
    borderWidth: 1,
    height: 132,
    padding: 12,
  },
  logoRow: { alignItems: 'flex-end', flexDirection: 'row', flexWrap: 'wrap', gap: 12, marginTop: -30, paddingLeft: 20 },
  logoMark: {
    alignItems: 'center',
    backgroundColor: appColor('#6D5DFB', 'surface'),
    borderColor: appColor('#FFFFFF', 'border'),
    borderRadius: 9999,
    borderWidth: 4,
    height: 68,
    justifyContent: 'center',
    width: 68,
  },
  logoText: { color: appColor('#FFFFFF', 'text'), fontFamily: 'Inter', fontSize: 24, fontWeight: '700' },
  logoActions: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, paddingBottom: 6 },
  hint: { color: appColor('#A1A1AA', 'text'), fontFamily: 'Inter', fontSize: 12, paddingLeft: 20 },

  ghostButton: {
    alignItems: 'center',
    backgroundColor: appColor('#FFFFFF', 'surface'),
    borderColor: appColor('#E4E4E7', 'border'),
    borderRadius: 9999,
    borderWidth: 1,
    flexDirection: 'row',
    gap: 6,
    height: 36,
    paddingHorizontal: 14,
  },
  ghostButtonCompact: { height: 32, paddingHorizontal: 12 },
  ghostButtonHovered: { backgroundColor: appColor('#F8F9FC', 'surface'), borderColor: appColor('#D4D4D8', 'border') },
  ghostButtonText: { color: appColor('#52525B', 'text'), fontFamily: 'Inter', fontSize: 13, fontWeight: '500' },

  schedule: { gap: 8 },
  dayRow: {
    alignItems: 'center',
    backgroundColor: appColor('#FFFFFF', 'surface'),
    borderColor: appColor('#E4E4E7', 'border'),
    borderRadius: 10,
    borderWidth: 1,
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 12,
    justifyContent: 'space-between',
    paddingHorizontal: 14,
    paddingVertical: 9,
  },
  dayLabel: { alignItems: 'center', flexDirection: 'row', gap: 10 },
  dayName: { color: appColor('#18181B', 'text'), fontFamily: 'Inter', fontSize: 13, fontWeight: '500' },
  dayNameOff: { color: appColor('#A1A1AA', 'text') },
  dayTimes: { alignItems: 'center', flexDirection: 'row', gap: 8 },
  dayDash: { color: appColor('#A1A1AA', 'text'), fontFamily: 'Inter', fontSize: 13 },
  timeInput: {
    backgroundColor: appColor('#F8F9FC', 'surface'),
    borderColor: appColor('#E4E4E7', 'border'),
    borderRadius: 8,
    borderWidth: 1,
    color: appColor('#18181B', 'text'),
    fontFamily: 'Inter',
    fontSize: 13,
    height: 32,
    outlineStyle: 'none',
    paddingHorizontal: 10,
    textAlign: 'center',
    width: 82,
  } as any,
  closed: { backgroundColor: appColor('#F1F1F3', 'surface'), borderRadius: 9999, paddingHorizontal: 12, paddingVertical: 5 },
  closedText: { color: appColor('#71717A', 'text'), fontFamily: 'Inter', fontSize: 12, fontWeight: '500' },

  switchTrack: {
    backgroundColor: appColor('#D4D4D8', 'surface'),
    borderRadius: 9999,
    height: 20,
    justifyContent: 'center',
    padding: 2,
    width: 36,
  },
  switchTrackOn: { backgroundColor: appColor('#6D5DFB', 'surface') },
  switchKnob: { backgroundColor: appColor('#FFFFFF', 'surface'), borderRadius: 9999, height: 16, width: 16 },
  switchKnobOn: { marginLeft: 'auto' },

  choiceGroup: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  choice: {
    backgroundColor: appColor('#FFFFFF', 'surface'),
    borderColor: appColor('#E4E4E7', 'border'),
    borderRadius: 9999,
    borderWidth: 1,
    paddingHorizontal: 16,
    paddingVertical: 9,
  },
  choiceActive: { backgroundColor: appColor('#EEECFF', 'surface'), borderColor: appColor('#6D5DFB', 'border') },
  choiceHovered: { borderColor: appColor('#D4D4D8', 'border') },
  choiceText: { color: appColor('#52525B', 'text'), fontFamily: 'Inter', fontSize: 13, fontWeight: '500' },
  choiceTextActive: { color: appColor('#4B3BDB', 'text'), fontWeight: '600' },

  rangeRow: {
    alignItems: 'center',
    alignSelf: 'flex-start',
    backgroundColor: appColor('#FFFFFF', 'surface'),
    borderColor: appColor('#E4E4E7', 'border'),
    borderRadius: 10,
    borderWidth: 1,
    flexDirection: 'row',
    gap: 10,
    paddingHorizontal: 14,
    paddingVertical: 9,
  },
  rangeLabel: { color: appColor('#71717A', 'text'), fontFamily: 'Inter', fontSize: 13 },

  reminderBlock: { gap: 10 },
  fieldHint: { color: appColor('#52525B', 'text'), fontFamily: 'Inter', fontSize: 12.5, fontWeight: '500', marginTop: 4 },

  list: { gap: 8 },
  listAction: { alignItems: 'flex-start', paddingTop: 2 },
  roleRow: {
    alignItems: 'center',
    backgroundColor: appColor('#FFFFFF', 'surface'),
    borderColor: appColor('#E4E4E7', 'border'),
    borderRadius: 10,
    borderWidth: 1,
    flexDirection: 'row',
    gap: 12,
    paddingHorizontal: 14,
    paddingVertical: 11,
  },
  roleRowActive: { backgroundColor: appColor('#F7F6FF', 'surface'), borderColor: appColor('#6D5DFB', 'border') },
  roleRowHovered: { borderColor: appColor('#D4D4D8', 'border') },
  roleInfo: { flex: 1, gap: 2 },
  roleName: { color: appColor('#18181B', 'text'), fontFamily: 'Inter', fontSize: 13, fontWeight: '600' },
  roleNameActive: { color: appColor('#4B3BDB', 'text') },
  roleDescription: { color: appColor('#71717A', 'text'), fontFamily: 'Inter', fontSize: 12 },
  roleMembers: { alignItems: 'center', flexDirection: 'row', gap: 5 },
  roleMembersText: { color: appColor('#71717A', 'text'), fontFamily: 'Inter', fontSize: 12, fontWeight: '500' },

  permBox: { backgroundColor: appColor('#FFFFFF', 'surface'), borderColor: appColor('#E4E4E7', 'border'), borderRadius: 12, borderWidth: 1 },
  permHeader: {
    alignItems: 'center',
    flexDirection: 'row',
    gap: 12,
    justifyContent: 'space-between',
    paddingHorizontal: 14,
    paddingVertical: 11,
  },
  permHeaderTitle: { color: appColor('#18181B', 'text'), fontFamily: 'Inter', fontSize: 13, fontWeight: '600' },
  permHeaderCount: { color: appColor('#71717A', 'text'), fontFamily: 'Inter', fontSize: 12 },
  permRow: {
    alignItems: 'center',
    borderTopColor: appColor('#F1F1F3', 'border'),
    borderTopWidth: 1,
    flexDirection: 'row',
    gap: 12,
    justifyContent: 'space-between',
    paddingHorizontal: 14,
    paddingVertical: 11,
  },
  permInfo: { flex: 1, gap: 2 },
  permLabel: { color: appColor('#18181B', 'text'), fontFamily: 'Inter', fontSize: 13, fontWeight: '500' },
  permDescription: { color: appColor('#71717A', 'text'), fontFamily: 'Inter', fontSize: 12 },

  accessRow: {
    alignItems: 'center',
    backgroundColor: appColor('#FFFFFF', 'surface'),
    borderColor: appColor('#E4E4E7', 'border'),
    borderRadius: 10,
    borderWidth: 1,
    flexDirection: 'row',
    gap: 12,
    paddingHorizontal: 14,
    paddingVertical: 10,
  },
  accessAvatar: {
    alignItems: 'center',
    backgroundColor: appColor('#EEECFF', 'surface'),
    borderRadius: 9999,
    height: 34,
    justifyContent: 'center',
    width: 34,
  },
  accessInitials: { color: appColor('#6D5DFB', 'text'), fontFamily: 'Inter', fontSize: 12, fontWeight: '600' },
  accessInfo: { flex: 1, gap: 1 },
  accessName: { color: appColor('#18181B', 'text'), fontFamily: 'Inter', fontSize: 13, fontWeight: '500' },
  accessEmail: { color: appColor('#A1A1AA', 'text'), fontFamily: 'Inter', fontSize: 12 },
  rolePill: { backgroundColor: appColor('#F1F1F3', 'surface'), borderRadius: 9999, paddingHorizontal: 10, paddingVertical: 4 },
  rolePillText: { color: appColor('#52525B', 'text'), fontFamily: 'Inter', fontSize: 11, fontWeight: '500' },
  accessTime: { color: appColor('#71717A', 'text'), fontFamily: 'Inter', fontSize: 12, textAlign: 'right', width: 116 },
  accessTimePending: { color: appColor('#B45309', 'text'), fontWeight: '500' },

});

const styles = withMobileStyles(baseStyles, {
  page: { paddingHorizontal: 18, paddingTop: 18, paddingBottom: 0, gap: 16, backgroundColor: '#F8F9FC' }, tabs: { backgroundColor: 'transparent', gap: 7, padding: 0, paddingBottom: 4 }, tab: { minHeight: 44, borderRadius: 14, paddingHorizontal: 13, justifyContent: 'center', backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: '#ECECF1' }, tabActive: { backgroundColor: '#EEECFF', borderColor: '#E1DAFF', boxShadow: undefined }, tabText: { fontSize: 11 }, tabTextActive: { color: '#6D5DFB' },
  scrollBody: { paddingBottom: 24 }, section: { flexDirection: 'column', flexWrap: 'nowrap', gap: 14 }, formRow: { flexBasis: 'auto', flexGrow: 0, width: '100%', padding: 16, gap: 16, borderRadius: 16, borderColor: '#ECECF1' }, panelTitle: { fontSize: 15 }, subtitle: { fontSize: 11, lineHeight: 17 }, formTitle: { fontSize: 13 }, formDescription: { fontSize: 11, lineHeight: 17 }, fieldLabel: { fontSize: 11 },
  input: { height: 48, borderRadius: 12, paddingHorizontal: 12, backgroundColor: '#FAF9FE', borderColor: '#ECECF1' }, inputText: { fontSize: 13, minWidth: 0 }, inputFocused: { borderColor: '#6D5DFB', boxShadow: undefined }, dayRow: { paddingHorizontal: 10, paddingVertical: 10, gap: 8, borderRadius: 13, borderColor: '#ECECF1' }, dayLabel: { width: '100%', justifyContent: 'space-between' }, dayName: { fontSize: 12 }, dayTimes: { justifyContent: 'flex-end', width: '100%' }, timeInput: { width: 78, height: 44, fontSize: 12, borderRadius: 11 },
  ghostButton: { height: 44, borderRadius: 13, paddingHorizontal: 12 }, ghostButtonCompact: { height: 44 }, ghostButtonText: { fontSize: 11 }, choice: { minHeight: 44, justifyContent: 'center', paddingHorizontal: 12, borderRadius: 13 }, choiceText: { fontSize: 11 }, rangeRow: { flexWrap: 'wrap', alignSelf: 'stretch', borderRadius: 13, minHeight: 44 }, rangeLabel: { fontSize: 11 }, roleRow: { minHeight: 56, borderRadius: 13, paddingHorizontal: 12 }, roleName: { fontSize: 12 }, roleDescription: { fontSize: 11, lineHeight: 17 }, permHeader: { minHeight: 52 }, permRow: { minHeight: 56 }, permLabel: { fontSize: 12 }, permDescription: { fontSize: 11, lineHeight: 17 },
});
