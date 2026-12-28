import { AGENDA_DENTISTS, dateKey, type Appointment } from '@/components/agenda-model';
type SampleEvent = Pick<Appointment, 'patient' | 'treatment' | 'time' | 'status'> & { duration?: number };
const EVENTS_BY_DAY: Record<number, SampleEvent[]> = {
  3: [{ patient: 'María López', treatment: 'Limpieza dental', time: '09:00', status: 'confirmada' }],
  5: [{ patient: 'Juan Pérez', treatment: 'Control ortodoncia', time: '10:00', status: 'completada' }, { patient: 'Ana Rodríguez', treatment: 'Extracción', time: '11:00', status: 'confirmada' }],
  8: [{ patient: 'Carla Núñez', treatment: 'Control ortodoncia', time: '09:00', status: 'pendiente' }, { patient: 'Diego Ruiz', treatment: 'Revisión general', time: '12:00', status: 'confirmada' }, { patient: 'Sofía Castro', treatment: 'Blanqueamiento', time: '16:00', status: 'completada' }, { patient: 'Pablo Vega', treatment: 'Implante', time: '17:00', status: 'cancelada' }],
  9: [{ patient: 'María López', treatment: 'Limpieza dental', time: '08:30', status: 'completada', duration: 60 }, { patient: 'Diego Ruiz', treatment: 'Revisión general', time: '11:00', status: 'confirmada', duration: 90 }],
  10: [{ patient: 'Juan Pérez', treatment: 'Control ortodoncia', time: '09:30', status: 'completada' }],
  11: [{ patient: 'Ana Rodríguez', treatment: 'Extracción', time: '08:30', status: 'confirmada' }, { patient: 'Pablo Vega', treatment: 'Implante', time: '12:00', status: 'pendiente', duration: 90 }],
  12: [{ patient: 'Lucía Ortiz', treatment: 'Limpieza dental', time: '08:00', status: 'completada' }],
  13: [{ patient: 'Sofía Castro', treatment: 'Blanqueamiento', time: '09:00', status: 'confirmada', duration: 90 }, { patient: 'Elena Ruiz', treatment: 'Revisión general', time: '11:30', status: 'pendiente' }],
  14: [{ patient: 'Martín Salas', treatment: 'Seguimiento', time: '10:00', status: 'confirmada' }],
  15: [{ patient: 'Martín Salas', treatment: 'Extracción', time: '10:00', status: 'cancelada' }, { patient: 'Elena Ruiz', treatment: 'Blanqueamiento', time: '15:00', status: 'confirmada' }],
  18: [{ patient: 'Carla Núñez', treatment: 'Seguimiento', time: '11:00', status: 'pendiente' }],
  22: [{ patient: 'Diego Ruiz', treatment: 'Implante', time: '09:00', status: 'confirmada' }, { patient: 'María López', treatment: 'Seguimiento', time: '13:00', status: 'completada' }],
  25: [{ patient: 'Ana Rodríguez', treatment: 'Ortodoncia', time: '10:00', status: 'pendiente' }],
};
export function initialAppointments(): Appointment[] {
  const today = new Date();
  return Object.entries(EVENTS_BY_DAY).flatMap(([day, events]) => events.map((event, index) => ({ ...event, id: `sample-${day}-${index}`, date: dateKey(new Date(today.getFullYear(), today.getMonth(), Number(day))), dentist: AGENDA_DENTISTS[index % AGENDA_DENTISTS.length], duration: event.duration ?? 60, notes: '', ...(event.status === 'cancelada' ? { cancellationReason: 'Cancelación de demostración' } : {}) })));
}
