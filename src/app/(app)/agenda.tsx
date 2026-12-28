import { appColor } from '@/components/app-colors';
import Ionicons from '@expo/vector-icons/Ionicons';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';

import { AppTopBar } from '@/components/app-topbar';
import { PageHeader } from '@/components/dashboard-header';
import { AppointmentModal } from '@/components/appointment-modal';
import { APPOINTMENT_STATUS as STATUS, appointmentEnd, dateKey, layoutAppointments, timeMinutes, type Appointment, type AppointmentStatus as StatusKey } from '@/components/agenda-model';
import { useClinicStore } from '@/components/clinic-store';
import { appointmentHoursError, minutesOf, scheduleForDate } from '@/components/clinic-settings';
import { parseAgendaDate } from '@/lib/agenda-navigation';

const WEEKDAYS = ['Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb', 'Dom'];

const VIEWS = [
  { key: 'day', label: 'Día' },
  { key: 'week', label: 'Semana' },
  { key: 'month', label: 'Mes' },
] as const;

type ViewKey = (typeof VIEWS)[number]['key'];

// One appointment = one patient + one treatment. The month view shows patient +
// time; week and day views add the treatment as a secondary line.
type CalendarEvent = Appointment;
type Cell = { day: number; inMonth: boolean; isToday: boolean };

const isSameDay = (a: Date, b: Date) =>
  a.getDate() === b.getDate() && a.getMonth() === b.getMonth() && a.getFullYear() === b.getFullYear();

const capitalize = (value: string) => value.charAt(0).toUpperCase() + value.slice(1);

function startOfWeek(reference: Date) {
  const date = new Date(reference);
  date.setDate(date.getDate() - ((date.getDay() + 6) % 7));
  return date;
}

function buildMonth(reference: Date): Cell[] {
  const year = reference.getFullYear();
  const month = reference.getMonth();
  const today = new Date();

  const firstWeekday = (new Date(year, month, 1).getDay() + 6) % 7;
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const daysInPrevMonth = new Date(year, month, 0).getDate();
  // Only render the weeks the month actually spans (4, 5 or 6), so a trailing
  // row made entirely of next-month days never appears.
  const totalCells = Math.ceil((firstWeekday + daysInMonth) / 7) * 7;

  return Array.from({ length: totalCells }, (_, index) => {
    const offset = index - firstWeekday;

    if (offset < 0) return { day: daysInPrevMonth + offset + 1, inMonth: false, isToday: false };
    if (offset >= daysInMonth) return { day: offset - daysInMonth + 1, inMonth: false, isToday: false };

    const day = offset + 1;
    return {
      day,
      inMonth: true,
      isToday: isSameDay(new Date(year, month, day), today),
    };
  });
}

export default function AgendaScreen() {
  const { crear, fecha } = useLocalSearchParams<{ crear?: string; fecha?: string | string[] }>();
  const router = useRouter();
  type CalendarState = { reference: Date; view: ViewKey; filter: 'all' | StatusKey; query: string };
  const [calendar, setCalendar] = useState<CalendarState>(() => ({ reference: new Date(), view: 'week', filter: 'all', query: '' }));
  const linkedDate = parseAgendaDate(fecha);
  // A new inbox link takes precedence even when Agenda is already mounted.
  // Detach it when navigating/filtering so the regular controls keep working.
  const active: CalendarState = linkedDate ? { reference: linkedDate, view: 'day', filter: 'all', query: '' } : calendar;
  const { reference, view, filter, query } = active;
  const updateCalendar = (patch: Partial<CalendarState>) => {
    setCalendar(current => ({ ...(linkedDate ? active : current), ...patch }));
    if (fecha !== undefined) router.setParams({ fecha: undefined });
  };
  const setReference = (next: Date | ((current: Date) => Date)) => updateCalendar({ reference: typeof next === 'function' ? next(reference) : next });
  const setView = (next: ViewKey) => updateCalendar({ view: next });
  const setFilter = (next: 'all' | StatusKey) => updateCalendar({ filter: next });
  const setQuery = (next: string) => updateCalendar({ query: next });
  const { appointments: events, saveAppointment, cancelAppointment, agendaLoading, agendaError, canManageAgenda, reloadAgenda, settings } = useClinicStore();
  const [localEditor, setLocalEditor] = useState<{ id?: string; date: string } | null>(null);
  const editor = crear === '1' ? { date: dateKey(reference), id: undefined } : localEditor;
  const setEditor = (next: typeof localEditor) => {
    setLocalEditor(next);
    // Consume the shortcut on close/save so returning to Agenda does not reopen it.
    if (crear !== undefined) router.setParams({ crear: undefined });
  };
  const [message, setMessage] = useState('');
  const [showHoursNote, setShowHoursNote] = useState(false);
  const eventsForDay = (date: Date) => events.filter(event => event.date === dateKey(date)).sort((a, b) => a.time.localeCompare(b.time));
  const matches = (event: CalendarEvent) => (filter === 'all' || event.status === filter) &&
    `${event.patient} ${event.treatment}`.toLocaleLowerCase('es').includes(query.trim().toLocaleLowerCase('es'));

  const weekStart = startOfWeek(reference);
  const weekDays = Array.from({ length: 7 }, (_, index) => {
    const date = new Date(weekStart);
    date.setDate(weekStart.getDate() + index);
    return date;
  });

  const title =
    view === 'month'
      ? capitalize(reference.toLocaleDateString('es-ES', { month: 'long', year: 'numeric' }))
      : view === 'week'
        ? `${weekDays[0].getDate()} – ${weekDays[6].toLocaleDateString('es-ES', { day: 'numeric', month: 'long' })}`
        : capitalize(
            reference.toLocaleDateString('es-ES', { weekday: 'long', day: 'numeric', month: 'long' }),
          );

  const visibleEventCount =
    view === 'month'
      ? buildMonth(reference).filter((cell) => cell.inMonth).reduce((total, cell) => total + eventsForDay(new Date(reference.getFullYear(), reference.getMonth(), cell.day)).filter(matches).length, 0)
      : view === 'week'
        ? weekDays.reduce((total, date) => total + eventsForDay(date).filter(matches).length, 0)
        : eventsForDay(reference).filter(matches).length;
  const outsideHours = events.filter(event => event.status !== 'cancelada' && event.status !== 'completada' && appointmentHoursError(event.date, event.time, event.duration, settings)).length;

  const shift = (direction: number) => {
    setReference((current) => {
      const next = new Date(current);
      if (view === 'month') { next.setDate(1); next.setMonth(next.getMonth() + direction); }
      else if (view === 'week') next.setDate(next.getDate() + direction * 7);
      else next.setDate(next.getDate() + direction);
      return next;
    });
  };

  return (
    <ScrollView accessibilityLabel="Página de agenda" style={{ flex: 1 }} contentContainerStyle={styles.page} keyboardShouldPersistTaps="handled">
      <PageHeader title="Agenda" showAgendaShortcut={false} action={<AppTopBar actionOnly actionLabel="Nueva cita" actionIcon="calendar-outline" disabled={agendaLoading||!!agendaError||!canManageAgenda} onAction={() => setEditor({ date: dateKey(reference) })} />} />
      {!!agendaError&&<Text accessibilityRole="alert" style={styles.subtitle}>{agendaError}</Text>}
      {!!message && <View style={styles.feedback}><Ionicons name="checkmark-circle" size={18} color={appColor('#15803D', 'text')} /><Text accessibilityLiveRegion="polite" style={styles.feedbackText}>{message}</Text><Pressable accessibilityRole="button" accessibilityLabel="Cerrar confirmación" onPress={() => setMessage('')}><Ionicons name="close" size={18} color={appColor('#15803D', 'text')} /></Pressable></View>}

      <View style={styles.filterBar}>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.filterTabs}>
          {(['all', 'confirmada', 'pendiente', 'completada', 'cancelada'] as const).map(key => (
            <Pressable key={key} accessibilityRole="button" accessibilityState={{ selected: filter === key }} onPress={() => setFilter(key)} style={[styles.filterTab, filter === key && styles.filterTabActive]}>
              <Text style={[styles.filterText, filter === key && styles.filterTextActive]}>{key === 'all' ? 'Todas las citas' : STATUS[key].label + 's'}</Text>
            </Pressable>
          ))}
        </ScrollView>
        <View style={styles.searchBox}>
          <Ionicons name="search-outline" size={16} color={appColor('#71717A', 'text')} />
          <TextInput accessibilityLabel="Buscar paciente o tratamiento" value={query} onChangeText={setQuery} placeholder="Buscar cita…" placeholderTextColor={appColor('#A1A1AA', 'text')} style={styles.searchInput} />
        </View>
      </View>

      <View style={styles.header}>
        <View style={styles.headerInfo}>
          <View style={styles.periodRow}>
            <Ionicons name="calendar-outline" size={16} color={appColor('#71717A', 'text')} />
            <Text style={styles.periodLabel}>{title}</Text>
          </View>
          <View style={styles.legend}>
            <Text style={styles.subtitle}>
              {visibleEventCount} {visibleEventCount === 1 ? 'cita' : 'citas'}
            </Text>
          </View>
        </View>

        <View style={styles.headerActions}>
          <Pressable style={{minHeight:40,justifyContent:'center'}} accessibilityRole="button" accessibilityState={{busy:agendaLoading}} disabled={agendaLoading||!!editor} onPress={()=>{setMessage('');void reloadAgenda();}}><Text style={styles.filterTextActive}>{agendaLoading?'Consultando agenda…':'Recargar agenda'}</Text></Pressable>
          <View style={styles.navGroup}>
            <Pressable accessibilityRole="button" accessibilityLabel="Periodo anterior" onPress={() => shift(-1)} style={styles.navButton}>
              <Ionicons color={appColor('#18181B', 'text')} name="chevron-back" size={16} />
            </Pressable>
            <Pressable onPress={() => setReference(new Date())} style={styles.todayButton}>
              <Text style={styles.todayText}>Hoy</Text>
            </Pressable>
            <Pressable accessibilityRole="button" accessibilityLabel="Periodo siguiente" onPress={() => shift(1)} style={styles.navButton}>
              <Ionicons color={appColor('#18181B', 'text')} name="chevron-forward" size={16} />
            </Pressable>
          </View>

          <View style={styles.viewTabs}>
                {VIEWS.map((item) => (
                  <Pressable
                    key={item.key}
                    accessibilityRole="button" accessibilityState={{ selected: view === item.key }}
                    onPress={() => setView(item.key)}
                    style={[styles.viewTab, view === item.key && styles.viewTabActive]}>
                    <Text style={[styles.menuItemText, view === item.key && styles.menuItemTextActive]}>
                      {item.label}
                    </Text>
                  </Pressable>
                ))}
          </View>
        </View>
      </View>
      {outsideHours > 0 && <View style={{ gap: 8 }}><Pressable accessibilityRole="button" accessibilityLabel="Información de citas fuera de horario" accessibilityState={{ expanded: showHoursNote }} onPress={() => setShowHoursNote(value => !value)} style={({ hovered }) => [{ flexDirection: 'row', alignItems: 'center', alignSelf: 'flex-start', gap: 7, minHeight: 32, paddingHorizontal: 10, borderRadius: 8, backgroundColor: appColor('#FFF7E6', 'surface') }, hovered && { backgroundColor: appColor('#FFF0CC', 'surface') }]}><Ionicons name="alert-circle-outline" size={16} color={appColor('#B45309', 'text')} /><Text style={{ fontFamily: 'Inter', fontSize: 11, color: appColor('#B45309', 'text') }}>{outsideHours} citas fuera de horario</Text><Ionicons name={showHoursNote ? 'chevron-up' : 'chevron-down'} size={13} color={appColor('#B45309', 'text')} /></Pressable>{showHoursNote && <Text style={styles.subtitle}>Cambiar horarios no cancela citas. Revisa las que necesites reprogramar.</Text>}</View>}
      {view === 'month' ? (
        <MonthGrid reference={reference} matches={matches} eventsForDay={eventsForDay} onSelect={event => setEditor({ id: event.id, date: event.date })} onDay={date => updateCalendar({ reference: date, view: 'day' })} />
      ) : (
        <TimeGrid days={view === 'week' ? weekDays : [reference]} matches={matches} eventsForDay={eventsForDay} onSelect={event => setEditor({ id: event.id, date: event.date })} />
      )}
      {editor && canManageAgenda && !agendaError && <AppointmentModal key={editor.id ?? `new-${editor.date}`} appointment={events.find(event => event.id === editor.id)} date={editor.date} events={events} onClose={() => setEditor(null)} onSave={async event => {const saved=await saveAppointment(event);updateCalendar({ reference: new Date(`${saved.date}T12:00:00`), filter: 'all', query: '' });setMessage(editor.id?'Cita actualizada.':'Cita creada.');setEditor(null);}} onCancel={async(id,reason)=>{const current=events.find(event=>event.id===id);if(!current)throw new Error('Recarga la cita.');await cancelAppointment(current,reason);setMessage('Cita cancelada. El horario quedó disponible.');setEditor(null);}} />}
    </ScrollView>
  );
}

type GridActions = { eventsForDay: (date: Date) => Appointment[]; onSelect: (event: Appointment) => void; matches: (event: Appointment) => boolean };
function MonthGrid({ reference, matches, eventsForDay, onSelect, onDay }: GridActions & { reference: Date; onDay: (date: Date) => void }) {
  const { settings } = useClinicStore();
  const cells = buildMonth(reference);
  const weeks = Array.from({ length: cells.length / 7 }, (_, week) =>
    cells.slice(week * 7, week * 7 + 7),
  );

  return (
    <View style={[styles.calendar, { minHeight: 540 }]}>
      <View style={styles.weekdayRow}>
        {WEEKDAYS.map((weekday) => (
          <View key={weekday} style={styles.weekdayCell}>
            <Text style={styles.weekdayText}>{weekday}</Text>
          </View>
        ))}
      </View>

      <View style={styles.grid}>
        {weeks.map((week, weekIndex) => (
          <View key={weekIndex} style={styles.weekRow}>
            {week.map((cell, dayIndex) => (
              <DayCell
                key={`${weekIndex}-${dayIndex}`}
                cell={cell}
                events={cell.inMonth ? eventsForDay(new Date(reference.getFullYear(), reference.getMonth(), cell.day)).filter(matches) : []}
                onSelect={onSelect}
                closed={cell.inMonth && !scheduleForDate(settings, dateKey(new Date(reference.getFullYear(), reference.getMonth(), cell.day)))?.open}
                onDay={() => onDay(new Date(reference.getFullYear(), reference.getMonth(), cell.day))}
              />
            ))}
          </View>
        ))}
      </View>
    </View>
  );
}

function TimeGrid({ days, matches, eventsForDay, onSelect }: GridActions & { days: Date[] }) {
  const rowHeight = 104;
  const { settings } = useClinicStore();
  const schedules = days.map(date => scheduleForDate(settings, dateKey(date))).filter(day => day?.open);
  const existing = days.flatMap(eventsForDay);
  const starts = [...schedules.map(day => minutesOf(day!.from)), ...existing.map(event => timeMinutes(event.time))];
  const ends = [...schedules.map(day => minutesOf(day!.to)), ...existing.map(event => timeMinutes(event.time) + event.duration)];
  const startHour = starts.length ? Math.floor(Math.min(...starts) / 60) : 8;
  const endHour = ends.length ? Math.ceil(Math.max(...ends) / 60) : 20;
  const hours = Array.from({ length: Math.max(1, endHour - startHour) }, (_, index) => startHour + index);
  const gridHeight = hours.length * rowHeight;
  return (
    <View style={styles.calendar}>
      <ScrollView horizontal style={{ flexGrow: 0 }} contentContainerStyle={{ flexGrow: 1 }}>
        <View style={{ flex: 1, minWidth: days.length > 1 ? 900 : 320 }}>
          <View style={styles.weekdayRow}>
            <View style={styles.hourGutter}><Text style={styles.zoneLabel}>Local</Text></View>
            {days.map(date => (
              <View key={date.toISOString()} style={[styles.weekdayCell, isSameDay(date, new Date()) && styles.todayColumn]}>
                <Text style={styles.weekdayText}>{capitalize(date.toLocaleDateString('es-ES', { weekday: 'short' }))}</Text>
                <View style={[styles.dayPill, isSameDay(date, new Date()) && styles.dayPillToday]}>
                  <Text style={[styles.dayPillText, isSameDay(date, new Date()) && styles.dayPillTextToday]}>{date.getDate()}</Text>
                </View>
                <Text style={styles.zoneLabel}>{(() => { const day = scheduleForDate(settings, dateKey(date)); return day?.open ? `${day.from} – ${day.to}` : 'Cerrado'; })()}</Text>
              </View>
            ))}
          </View>
            <View style={{ flexDirection: 'row', height: gridHeight }}>
              <View style={styles.hourGutter}>
                {hours.map(hour => <Text key={hour} style={[styles.hourLabel, { position: 'absolute', top: (hour - startHour) * rowHeight + 6, left: 12 }]}>{String(hour).padStart(2, '0')}:00</Text>)}
              </View>
              {days.map(date => {
                const dayKey = dateKey(date);
                const day = scheduleForDate(settings, dayKey);
                const offset = (time: string) => Math.min(gridHeight, Math.max(0, (minutesOf(time) / 60 - startHour) * rowHeight));
                const closedRanges = day?.open
                  ? [{ from: 0, to: offset(day.from) }, { from: offset(day.to), to: gridHeight }]
                  : [{ from: 0, to: gridHeight }];
                return <View key={dayKey} testID={`calendar-day-${dayKey}`} style={[styles.timeColumn, date.getDay() === 0 && styles.weekendColumn]}>
                  {closedRanges.filter(range => range.to > range.from).map(range => <View key={range.from} testID={`closed-hours-${dayKey}-${range.from}`} pointerEvents="none" style={[styles.closedHours, { top: range.from, height: range.to - range.from }]}>
                    {range.to - range.from >= 40 && <Text numberOfLines={1} style={styles.closedHoursLabel}>{day?.open ? 'Fuera de horario' : 'Cerrado'}</Text>}
                  </View>)}
                  {hours.map(hour => <View testID={`calendar-line-${dayKey}-${hour}`} pointerEvents="none" key={hour} style={[styles.timeLine, { top: (hour - startHour) * rowHeight }]} />)}
                  {layoutAppointments(eventsForDay(date).filter(matches)).map(({ event, lane, lanes }) => {
                    const status = STATUS[event.status];
                    const minutes = timeMinutes(event.time) - startHour * 60;
                    return (
                      <Pressable key={event.id} accessibilityRole="button" accessibilityLabel={`${event.time}, ${event.patient}, ${event.treatment}, ${status.label}`}
                        onPress={() => onSelect(event)} style={({ hovered, pressed }) => [styles.scheduleEvent, { left: `${lane / lanes * 100}%`, right: undefined, width: `${100 / lanes}%`, borderRightWidth: 4, borderRightColor: appColor('#FFFFFF', 'border'), top: minutes / 60 * rowHeight + 2, height: event.duration / 60 * rowHeight - 4, backgroundColor: status.tint, borderLeftColor: status.dot }, event.duration <= 30 && { paddingVertical: event.duration === 15 ? 2 : 4, gap: 2 }, (hovered || pressed) && { opacity: 0.8 }]}>
                        {event.duration > 15 && <Text numberOfLines={1} style={[styles.hourEventTime, event.duration === 30 && { fontSize: 10, lineHeight: 12 }, { color: status.color }]}>{event.time} – {appointmentEnd(event)}</Text>}
                        <Text numberOfLines={event.duration <= 30 ? 1 : 2} style={[styles.hourEventLabel, event.duration === 15 && { fontSize: 11, lineHeight: 14 }, { color: status.color }, event.status === 'cancelada' && styles.eventCancelled]}>{event.patient}</Text>
                        {event.duration > 30 && <Text numberOfLines={1} style={[styles.treatmentLabel, { color: status.color }]}>{event.treatment}</Text>}
                      </Pressable>
                    );
                  })}
                </View>;
              })}
            </View>
        </View>
      </ScrollView>
    </View>
  );
}

function DayCell({ cell, events, onSelect, onDay, closed }: { cell: Cell; events: CalendarEvent[]; onSelect: (event: Appointment) => void; onDay: () => void; closed: boolean }) {
  const [hovered, setHovered] = useState(false);
  const visible = events.slice(0, 2);
  const hidden = events.length - visible.length;

  return (
    <View style={styles.dayCellWrap}>
      <View style={[styles.dayCell, !cell.inMonth && styles.dayCellMuted, hovered && styles.dayCellHovered]}>
        <Pressable accessibilityRole="button" accessibilityLabel={`Ver citas del día ${cell.day}`} disabled={!cell.inMonth} onPress={onDay} onHoverIn={() => setHovered(true)} onHoverOut={() => setHovered(false)} style={cell.isToday ? styles.todayBadge : styles.dayNumberWrap}>
          <Text
            style={[
              styles.dayNumber,
              !cell.inMonth && styles.dayNumberMuted,
              cell.isToday && styles.dayNumberToday,
            ]}>
            {cell.day}
          </Text>
        </Pressable>
        {closed && <Text style={styles.eventMore}>Cerrado</Text>}

        <View style={styles.events}>
          {visible.map((event) => {
            const status = STATUS[event.status];
            return (
              <Pressable key={event.id} accessibilityRole="button" accessibilityLabel={`${event.time}, ${event.patient}, ${status.label}`} onPress={() => onSelect(event)} style={[styles.event, { backgroundColor: status.tint }]}>
                <Text
                  numberOfLines={1}
                  style={[
                    styles.eventLabel,
                    { color: status.color },
                    event.status === 'cancelada' && styles.eventCancelled,
                  ]}>
                  {event.patient}
                </Text>
                <Text style={[styles.eventTime, { color: status.color }]}>{event.time}</Text>
              </Pressable>
            );
          })}
          {hidden > 0 && <Pressable accessibilityRole="button" accessibilityLabel={`Ver las ${events.length} citas del día ${cell.day}`} onPress={onDay}><Text style={styles.eventMore}>{hidden} más</Text></Pressable>}
        </View>
      </View>
    </View>
  );
}

// Colors follow DESIGN.md: canvas #F8F9FC, surface #FFFFFF, primary #6D5DFB,
// ink #18181B, ink-subtle #71717A, hairline #E4E4E7. Event chips use the
// semantic tints (success / warning / error) plus the indigo tint.
const styles = StyleSheet.create({
  page: { flexGrow: 1, gap: 20, paddingHorizontal: 32, paddingTop: 28, paddingBottom: 24 },
  feedback: { flexDirection: 'row', alignItems: 'center', gap: 10, padding: 12, borderRadius: 10, backgroundColor: appColor('#EDF8F0', 'surface') },
  feedbackText: { flex: 1, fontFamily: 'Inter', fontSize: 12, color: appColor('#15803D', 'text') },
  pageHeading: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 20 },
  pageTitle: { color: appColor('#18181B', 'text'), fontFamily: 'Inter', fontSize: 28, fontWeight: '600', letterSpacing: -0.8 },
  periodRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  periodLabel: { color: appColor('#52525B', 'text'), fontFamily: 'Inter', fontSize: 14, fontWeight: '500', lineHeight: 20 },
  filterBar: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 16 },
  filterTabs: { gap: 4, padding: 4, backgroundColor: appColor('#F0EFF5', 'surface'), borderRadius: 10 },
  filterTab: { minHeight: 38, paddingHorizontal: 12, justifyContent: 'center', borderRadius: 7 },
  filterTabActive: { backgroundColor: appColor('#FFFFFF', 'surface') },
  filterText: { fontFamily: 'Inter', fontSize: 13, color: appColor('#71717A', 'text') },
  filterTextActive: { color: appColor('#6D5DFB', 'text'), fontWeight: '600' },
  searchBox: { flexDirection: 'row', alignItems: 'center', gap: 8, backgroundColor: appColor('#FFFFFF', 'surface'), borderWidth: 1, borderColor: appColor('#E4E4E7', 'border'), borderRadius: 8, paddingHorizontal: 12, marginBottom: 8 },
  searchInput: { height: 38, width: 160, fontFamily: 'Inter', fontSize: 12, color: appColor('#18181B', 'text'), outlineWidth: 0 },
  viewTabs: { flexDirection: 'row', backgroundColor: appColor('#F0EFF5', 'surface'), padding: 4, borderRadius: 10 },
  viewTab: { minHeight: 36, paddingHorizontal: 14, justifyContent: 'center', borderRadius: 7 },
  viewTabActive: { backgroundColor: appColor('#FFFFFF', 'surface') },
  zoneLabel: { fontFamily: 'Inter', fontSize: 10, color: appColor('#A1A1AA', 'text'), marginTop: 14 },
  todayColumn: { backgroundColor: appColor('#F0EDFF', 'surface') },
  timeColumn: { flex: 1, borderLeftWidth: 1, borderColor: appColor('#E4E4E7', 'border') },
  closedHours: { position: 'absolute', left: 0, right: 0, zIndex: 0, backgroundColor: appColor('#F8F9FC', 'surface') },
  closedHoursLabel: { fontFamily: 'Inter', fontSize: 10, color: appColor('#71717A', 'text'), paddingHorizontal: 8, paddingTop: 10, textAlign: 'center' },
  weekendColumn: { backgroundColor: appColor('#FAFAFC', 'surface') },
  timeLine: { position: 'absolute', left: 0, right: 0, height: 1, zIndex: 1, backgroundColor: appColor('#E4E4E7', 'border') },
  scheduleEvent: { position: 'absolute', left: 5, right: 5, zIndex: 2, borderRadius: 8, borderLeftWidth: 3, paddingHorizontal: 8, paddingVertical: 8, gap: 4, overflow: 'hidden' },
  treatmentLabel: { fontFamily: 'Inter', fontSize: 11, lineHeight: 15 },
  modalOverlay: { flex: 1, backgroundColor: 'rgba(24,24,27,0.3)', alignItems: 'center', justifyContent: 'center', padding: 24 },
  eventDetail: { backgroundColor: appColor('#FFFFFF', 'surface'), borderRadius: 20, padding: 28, width: '100%', maxWidth: 420, gap: 16 },
  detailHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  detailPatient: { fontFamily: 'Inter', fontSize: 20, fontWeight: '600', color: appColor('#18181B', 'text') },

  header: { alignItems: 'center', flexDirection: 'row', flexWrap: 'wrap', gap: 20, justifyContent: 'space-between', zIndex: 10 },
  headerInfo: { flex: 1, gap: 6 },
  title: { color: appColor('#18181B', 'text'), fontFamily: 'Inter', fontSize: 24, fontWeight: '600', letterSpacing: -0.6 },
  subtitle: { color: appColor('#71717A', 'text'), fontFamily: 'Inter', fontSize: 13 },
  legend: { alignItems: 'center', flexDirection: 'row', flexWrap: 'wrap', gap: 12 },
  legendItem: { alignItems: 'center', flexDirection: 'row', gap: 6 },
  legendDot: { borderRadius: 9999, height: 8, width: 8 },
  legendLabel: { color: appColor('#71717A', 'text'), fontFamily: 'Inter', fontSize: 12, fontWeight: '500' },
  headerActions: { alignItems: 'center', flexDirection: 'row', gap: 10 },
  navGroup: {
    alignItems: 'center',
    backgroundColor: appColor('#FFFFFF', 'surface'),
    borderColor: appColor('#E4E4E7', 'border'),
    borderRadius: 9999,
    borderWidth: 1,
    flexDirection: 'row',
    gap: 2,
    padding: 3,
  },
  navButton: { alignItems: 'center', borderRadius: 9999, height: 30, justifyContent: 'center', width: 30 },
  todayButton: { borderRadius: 9999, paddingHorizontal: 12, paddingVertical: 6 },
  todayText: { color: appColor('#18181B', 'text'), fontFamily: 'Inter', fontSize: 13, fontWeight: '500', userSelect: 'none' } as any,

  viewSelectWrap: { position: 'relative', zIndex: 20 },
  viewSelect: {
    alignItems: 'center',
    backgroundColor: appColor('#FFFFFF', 'surface'),
    borderColor: appColor('#E4E4E7', 'border'),
    borderRadius: 9999,
    borderWidth: 1,
    flexDirection: 'row',
    gap: 8,
    height: 38,
    paddingHorizontal: 16,
  },
  viewSelectText: { color: appColor('#18181B', 'text'), fontFamily: 'Inter', fontSize: 13, fontWeight: '500', userSelect: 'none' } as any,
  menu: {
    backgroundColor: appColor('#FFFFFF', 'surface'),
    borderColor: appColor('#E4E4E7', 'border'),
    borderRadius: 12,
    borderWidth: 1,
    boxShadow: '0 8px 24px rgba(24, 24, 27, 0.12)',
    gap: 2,
    padding: 6,
    position: 'absolute',
    right: 0,
    top: 44,
    width: 170,
  } as any,
  menuItem: {
    alignItems: 'center',
    borderRadius: 8,
    flexDirection: 'row',
    gap: 8,
    justifyContent: 'space-between',
    paddingHorizontal: 10,
    paddingVertical: 8,
  },
  menuItemText: { color: appColor('#71717A', 'text'), fontFamily: 'Inter', fontSize: 13, fontWeight: '500', userSelect: 'none' } as any,
  menuItemTextActive: { color: appColor('#6D5DFB', 'text'), fontWeight: '600' },

  calendar: {
    backgroundColor: appColor('#FFFFFF', 'surface'),
    borderColor: appColor('#E4E4E7', 'border'),
    borderRadius: 16,
    borderWidth: 1,
    minHeight: 0,
    overflow: 'hidden',
  },
  weekdayRow: { backgroundColor: appColor('#F8F9FC', 'surface'), flexDirection: 'row' },
  weekdayCell: { alignItems: 'center', flex: 1, gap: 4, paddingVertical: 8 },
  weekdayText: { color: appColor('#71717A', 'text'), fontFamily: 'Inter', fontSize: 12, fontWeight: '500', textAlign: 'center' },
  dayPill: { alignItems: 'center', borderRadius: 9999, height: 22, justifyContent: 'center', width: 22 },
  dayPillToday: { backgroundColor: appColor('#6D5DFB', 'surface') },
  dayPillText: { color: appColor('#18181B', 'text'), fontFamily: 'Inter', fontSize: 12, fontWeight: '600' },
  dayPillTextToday: { color: appColor('#FFFFFF', 'text') },

  grid: { flex: 1 },
  weekRow: { borderTopColor: appColor('#E4E4E7', 'border'), borderTopWidth: 1, flex: 1, flexDirection: 'row' },
  dayCellWrap: { flex: 1, overflow: 'hidden' },
  dayCell: { flex: 1, gap: 4, overflow: 'hidden', paddingHorizontal: 6, paddingVertical: 6 },
  dayCellMuted: { backgroundColor: appColor('#FAFAFB', 'surface') },
  dayCellHovered: { backgroundColor: appColor('#F8F9FC', 'surface') },
  dayNumberWrap: { alignItems: 'center', height: 22, justifyContent: 'center', width: 22 },
  todayBadge: {
    alignItems: 'center',
    backgroundColor: appColor('#6D5DFB', 'surface'),
    borderRadius: 9999,
    height: 22,
    justifyContent: 'center',
    width: 22,
  },
  dayNumber: { color: appColor('#18181B', 'text'), fontFamily: 'Inter', fontSize: 12, fontWeight: '500' },
  dayNumberMuted: { color: appColor('#A1A1AA', 'text') },
  dayNumberToday: { color: appColor('#FFFFFF', 'text'), fontWeight: '600' },
  events: { gap: 3, overflow: 'hidden' },
  event: {
    alignItems: 'center',
    borderRadius: 6,
    flexDirection: 'row',
    gap: 6,
    justifyContent: 'space-between',
    paddingHorizontal: 6,
    paddingVertical: 3,
  },
  eventLabel: { flex: 1, fontFamily: 'Inter', fontSize: 11, fontWeight: '500', lineHeight: 15 },
  eventCancelled: { textDecorationLine: 'line-through' },
  eventTime: { fontFamily: 'Inter', fontSize: 10, fontWeight: '500', lineHeight: 15 },
  eventMore: { color: appColor('#71717A', 'text'), fontFamily: 'Inter', fontSize: 10, lineHeight: 14, paddingHorizontal: 6 },

  hourRow: { borderTopColor: appColor('#E4E4E7', 'border'), borderTopWidth: 1, flexDirection: 'row', minHeight: 56 },
  hourGutter: { paddingHorizontal: 10, paddingTop: 6, width: 64 },
  hourLabel: { color: appColor('#A1A1AA', 'text'), fontFamily: 'Inter', fontSize: 11, fontWeight: '500' },
  hourCell: {
    borderLeftColor: appColor('#F1F1F3', 'border'),
    borderLeftWidth: 1,
    flex: 1,
    gap: 4,
    paddingHorizontal: 6,
    paddingVertical: 6,
  },
  hourEvent: { borderLeftWidth: 3, borderRadius: 6, gap: 2, paddingHorizontal: 8, paddingVertical: 6 },
  hourEventLabel: { fontFamily: 'Inter', fontSize: 13, lineHeight: 18, fontWeight: '600' },
  hourEventTime: { fontFamily: 'Inter', fontSize: 11, lineHeight: 16 },
});
