import { parseAgendaDate } from './agenda-navigation.ts';
const key = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

export function calendarMonthDays(value: string) {
  const reference = parseAgendaDate(value);
  if (!reference) return [];
  const first = new Date(reference.getFullYear(), reference.getMonth(), 1, 12);
  const offset = (first.getDay() + 6) % 7;
  const length = new Date(reference.getFullYear(), reference.getMonth() + 1, 0, 12).getDate();
  const cells = Math.ceil((offset + length) / 7) * 7;
  return Array.from({ length: cells }, (_, index) => {
    const date = new Date(reference.getFullYear(), reference.getMonth(), index - offset + 1, 12);
    return { key: key(date), day: date.getDate(), inMonth: date.getMonth() === reference.getMonth() };
  });
}
export function shiftCalendarMonth(value: string, direction: -1 | 1) {
  const reference = parseAgendaDate(value);
  if (!reference) return value;
  const target = new Date(reference.getFullYear(), reference.getMonth() + direction, 1, 12);
  if (target.getFullYear() < 1900 || target.getFullYear() > 2199) return value;
  const last = new Date(target.getFullYear(), target.getMonth() + 1, 0, 12).getDate();
  target.setDate(Math.min(reference.getDate(), last));
  return key(target);
}
export function calendarToday(timezone: string, now = new Date()) {
  try {
    const parts = new Intl.DateTimeFormat('en', { timeZone: timezone, year: 'numeric', month: '2-digit', day: '2-digit' }).formatToParts(now);
    return ['year', 'month', 'day'].map(type => parts.find(part => part.type === type)?.value).join('-');
  } catch { return key(now); }
}
