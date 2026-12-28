import { appColor } from '@/components/app-colors';
import type { ServiceCurrency } from './service-model';
export const APPOINTMENT_STATUS = {
  confirmada: { label: 'Confirmada', dot: appColor('#6D5DFB', 'text'), tint: appColor('#EEECFF', 'surface'), color: appColor('#4B3BDB', 'text') },
  pendiente: { label: 'Pendiente', dot: appColor('#F59E0B', 'text'), tint: appColor('#FEF3C7', 'surface'), color: appColor('#B45309', 'text') },
  completada: { label: 'Completada', dot: appColor('#16A34A', 'text'), tint: appColor('#DCFCE7', 'surface'), color: appColor('#15803D', 'text') },
  cancelada: { label: 'Cancelada', dot: appColor('#DC2626', 'text'), tint: appColor('#FEE2E2', 'surface'), color: appColor('#B91C1C', 'text') },
} as const;
export const AGENDA_DENTISTS = ['Carla Aguirre', 'Luis Medina', 'Ana Torres'];
export type AppointmentStatus = keyof typeof APPOINTMENT_STATUS;
export type Appointment = { id: string; date: string; patient: string; treatment: string; dentist: string; time: string; duration: number; status: AppointmentStatus; notes: string; cancellationReason?: string; serviceId?: string; servicePriceCents?: number; serviceCurrency?: ServiceCurrency; patientId?: string; dentistId?: string; revision?: number; timezone?: string };
export const dateKey = (date: Date) => `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
export const timeMinutes = (time: string) => Number(time.slice(0, 2)) * 60 + Number(time.slice(3));
export const appointmentEnd = (event: Pick<Appointment, 'time' | 'duration'>) => {
  const minutes = timeMinutes(event.time) + event.duration;
  return `${String(Math.floor(minutes / 60)).padStart(2, '0')}:${String(minutes % 60).padStart(2, '0')}`;
};
const normalize = (text: string) => text.trim().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/\s+/g, ' ').toLocaleLowerCase('es');
export function appointmentConflict(candidate: Appointment, events: Appointment[], buffer = 0) {
  if (candidate.status === 'cancelada') return undefined;
  return events.find(event => event.id !== candidate.id && event.date === candidate.date && event.status !== 'cancelada' &&
    (((event.dentistId && candidate.dentistId ? event.dentistId === candidate.dentistId : event.dentist === candidate.dentist) && timeMinutes(candidate.time) < timeMinutes(event.time) + event.duration + buffer && timeMinutes(event.time) < timeMinutes(candidate.time) + candidate.duration + buffer) ||
      ((event.patientId && candidate.patientId ? event.patientId === candidate.patientId : normalize(event.patient) === normalize(candidate.patient)) && timeMinutes(candidate.time) < timeMinutes(event.time) + event.duration && timeMinutes(event.time) < timeMinutes(candidate.time) + candidate.duration)));
}

// Assign separate lanes to overlapping appointments, including cancelled records.
export function layoutAppointments(events: Appointment[]) {
  const sorted = [...events].sort((a, b) => timeMinutes(a.time) - timeMinutes(b.time) || a.id.localeCompare(b.id));
  const groups: { event: Appointment; lane: number }[][] = [];
  let groupEnd = -1;
  for (const event of sorted) {
    const start = timeMinutes(event.time);
    if (!groups.length || start >= groupEnd) { groups.push([]); groupEnd = start + event.duration; }
    const group = groups[groups.length - 1];
    const occupied = group.filter(item => timeMinutes(item.event.time) + item.event.duration > start).map(item => item.lane);
    let lane = 0;
    while (occupied.includes(lane)) lane++;
    group.push({ event, lane });
    groupEnd = Math.max(groupEnd, start + event.duration);
  }
  return groups.flatMap(group => group.map(item => ({ ...item, lanes: Math.max(...group.map(entry => entry.lane)) + 1 })));
}
