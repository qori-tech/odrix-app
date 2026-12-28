import { useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';
import { AppointmentModal } from '@/components/appointment-modal';
import { dateKey } from '@/components/agenda-model';
import { useClinicStore } from '@/components/clinic-store';
import { PageHeader } from '@/components/dashboard-header';
import { MobileAgenda } from '@/components/mobile-agenda';
import { parseAgendaDate } from '@/lib/agenda-navigation';
import { calendarToday } from '@/lib/mobile-calendar-model';

export default function NativeAgendaScreen() {
  const { appointments, saveAppointment, cancelAppointment, agendaLoading, agendaError, canManageAgenda, reloadAgenda, agendaTimezone } = useClinicStore();
  const { crear, fecha } = useLocalSearchParams<{ crear?: string; fecha?: string }>();
  const router = useRouter();
  const today = calendarToday(agendaTimezone);
  const [chosen, setChosen] = useState(today);
  const linked = parseAgendaDate(fecha);
  const selected = linked ? dateKey(linked) : chosen;
  const [localEditor, setLocalEditor] = useState<{ id?: string; date: string } | null>(null);
  const editor = crear === '1' ? { date: selected, id: undefined } : localEditor;
  const [message, setMessage] = useState('');
  const select = (date: string) => { setChosen(date); setMessage(''); if (fecha !== undefined) router.setParams({ fecha: undefined }); };
  const close = () => { setLocalEditor(null); if (crear !== undefined) router.setParams({ crear: undefined }); };
  return <>
    <MobileAgenda events={canManageAgenda ? appointments : []} selected={selected} today={today} loading={agendaLoading} error={agendaError} canManage={canManageAgenda} header={<PageHeader title="Agenda" showAgendaShortcut={false} />} message={message} onSelect={select} onRefresh={() => void reloadAgenda()} onCreate={() => setLocalEditor({ date: selected })} onOpen={event => setLocalEditor({ id: event.id, date: event.date })} />
    {editor && canManageAgenda && !agendaError && <AppointmentModal key={editor.id ?? `new-${editor.date}`} appointment={appointments.find(event => event.id === editor.id)} date={editor.date} events={appointments} onClose={close} onSave={async event => { const saved = await saveAppointment(event);select(saved.date);setMessage(editor.id ? 'Cita actualizada.' : 'Cita creada.');close(); }} onCancel={async (id, reason) => { const current = appointments.find(event => event.id === id);if (!current) throw new Error('Recarga la cita.');await cancelAppointment(current, reason);setMessage('Cita cancelada.');close(); }} />}
  </>;
}
