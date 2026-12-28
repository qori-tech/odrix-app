export type DaySchedule = { day: string; open: boolean; from: string; to: string };
export type ClinicSettings = { name: string; phone: string; address: string; schedule: DaySchedule[]; duration: number; buffer: number; logo?: string; cover?: string };
export const DEFAULT_CLINIC_SETTINGS: ClinicSettings = {
  name: 'Clínica Dental Odrix', phone: '+51 987 654 321', address: 'Av. Larco 1234, Miraflores, Lima', duration: 30, buffer: 10,
  schedule: [
    { day: 'Lunes', open: true, from: '09:00', to: '19:00' },
    { day: 'Martes', open: true, from: '09:00', to: '19:00' },
    { day: 'Miércoles', open: true, from: '09:00', to: '19:00' },
    { day: 'Jueves', open: true, from: '09:00', to: '19:00' },
    { day: 'Viernes', open: true, from: '09:00', to: '18:00' },
    { day: 'Sábado', open: true, from: '09:00', to: '13:00' },
    { day: 'Domingo', open: false, from: '09:00', to: '13:00' },
  ],
};
export const validTime = (value: string, closing = false) => /^([01]\d|2[0-3]):[0-5]\d$/.test(value) || (closing && value === '24:00');
export const minutesOf = (time: string) => Number(time.slice(0, 2)) * 60 + Number(time.slice(3));
export function scheduleForDate(settings: ClinicSettings, date: string) {
  const parsed = new Date(`${date}T12:00:00Z`);
  return settings.schedule[(parsed.getUTCDay() + 6) % 7];
}
export function validateClinicSettings(settings: ClinicSettings) {
  if (!settings.name.trim()) return 'Escribe el nombre de la clínica.';
  for (const day of settings.schedule) {
    if (!day.open) continue;
    if (!validTime(day.from) || !validTime(day.to, true)) return `${day.day}: usa horas válidas con el formato HH:MM.`;
    if (minutesOf(day.from) >= minutesOf(day.to)) return `${day.day}: la hora de cierre debe ser posterior a la apertura.`;
  }
  if (![15, 30, 45, 60].includes(settings.duration) || ![0, 5, 10, 15].includes(settings.buffer)) return 'Revisa la duración predeterminada y el tiempo entre citas.';
  return '';
}
export function appointmentHoursError(date: string, time: string, duration: number, settings: ClinicSettings) {
  const day = scheduleForDate(settings, date);
  if (!day) return 'Revisa la fecha de la cita.';
  if (!day.open) return `${day.day}: la clínica está cerrada. Elige otro día o modifica los horarios en Configuración.`;
  if (minutesOf(time) < minutesOf(day.from) || minutesOf(time) + duration > minutesOf(day.to)) return `${day.day}: la cita completa debe quedar dentro del horario de ${day.from} a ${day.to}.`;
  return '';
}
