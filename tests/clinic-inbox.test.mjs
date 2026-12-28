import assert from 'node:assert/strict';
import test from 'node:test';
import { parseClinicInbox, inboxReadPayload, visibleUnreadIds, inboxTitle, inboxTarget, inboxError, inboxAppointmentLabel, inboxSummaryLabel, inboxDestination } from '../src/lib/clinic-inbox-model.ts';
import { parseAgendaDate } from '../src/lib/agenda-navigation.ts';
const clinic = '00000000-0000-4000-8000-000000000101';
const row = (read_at = null) => ({ id: '00000000-0000-4000-8000-000000000201', kind: 'appointment_created', created_at: '2026-12-04T12:00:00Z', read_at, name: 'Paciente QA', date: '2026-12-05', start_minute: 540 });
test('parses a bounded inbox and preserves the server unread total', () => {
  const source = { unread: 80, items: [row()] }, result = parseClinicInbox(source);
  assert.equal(result.unread, 80); result.items[0].name = 'Changed'; assert.equal(source.items[0].name, 'Paciente QA');
});
test('rejects malformed IDs, timestamps, kinds, counts and oversized responses', () => {
  for (const patch of [{ id: 'bad' }, { kind: 'payment' }, { created_at: 'invalid' }, { read_at: 'invalid' }, { name: null }, { date: 'bad-date' }, { start_minute: -1 }, { start_minute: 1440 }]) assert.throws(() => parseClinicInbox({ unread: 1, items: [{ ...row(), ...patch }] }));
  for (const unread of [-1, 0, 0.5, '1']) assert.throws(() => parseClinicInbox({ unread, items: [row()] }));
  assert.throws(() => parseClinicInbox({ unread: 100, items: Array(51).fill(row()) }));
  assert.throws(() => parseClinicInbox({ unread: 2, items: [row(), row()] }));
});
test('only marks displayed unread IDs and deduplicates them', () => {
  const items = [row(), row(), { ...row('2026-12-04T13:00:00Z'), id: '00000000-0000-4000-8000-000000000202' }];
  assert.deepEqual(visibleUnreadIds(items), [row().id]);
  assert.deepEqual(inboxReadPayload(clinic, visibleUnreadIds(items)), { p_clinic_id: clinic, p_ids: [row().id] });
});
test('read mutations cannot choose a recipient, timestamp or arbitrary batch', () => {
  const payload = inboxReadPayload(clinic, [row().id, row().id]);
  assert.deepEqual(Object.keys(payload).sort(), ['p_clinic_id', 'p_ids']);
  assert.equal(payload.p_ids.length, 1);
  for (const ids of [[], ['bad-id'], Array(51).fill(row().id)]) assert.throws(() => inboxReadPayload(clinic, ids));
  assert.throws(() => inboxReadPayload('invalid-clinic', [row().id]));
});
test('event routes are fixed app destinations and do not use server links', () => {
  assert.equal(inboxTitle('appointment_cancelled'), 'Cita cancelada');
  assert.equal(inboxTarget('appointment_created'), '/agenda');
  assert.equal(inboxTarget('patient_created'), '/pacientes');
});
test('permission and missing schema errors are safe and actionable', () => {
  assert.match(inboxError({ code: '42501' }), /acceso/);
  assert.match(inboxError({ code: 'PGRST202' }), /020/);
  assert.doesNotMatch(inboxError({ message: 'private SQL recipient information' }), /private|SQL|recipient/);
});
test('reminders retain their appointment time and use the agenda route', () => {
  const item = { ...row(), kind: 'appointment_reminder', date: '2026-12-05', start_minute: 545 };
  const parsed = parseClinicInbox({ unread: 1, items: [item] });
  assert.equal(inboxTitle(parsed.items[0].kind), 'Recordatorio de cita');
  assert.equal(inboxTarget(item.kind), '/agenda');
  assert.equal(inboxAppointmentLabel(item), '05/12/2026 · 09:05');
  assert.equal(inboxAppointmentLabel({ ...item, start_minute: 0 }), '05/12/2026 · 00:00');
  assert.equal(inboxAppointmentLabel(row()), '');
});
test('reminders cannot omit the appointment date or time', () => {
  for (const patch of [{ date: null }, { start_minute: null }]) assert.throws(() => parseClinicInbox({ unread: 1, items: [{ ...row(), kind: 'appointment_reminder', ...patch }] }));
});

test('daily summary shows the local date, counts and fixed agenda destination', () => {
  const item = { ...row(), kind: 'daily_summary', name: 'Clínica QA', date: '2030-01-07', start_minute: null, summary: { total: 5, pending: 2, confirmed: 2, completed: 1 } };
  const parsed = parseClinicInbox({ unread: 1, items: [item] }).items[0];
  assert.equal(inboxTitle(parsed.kind), 'Resumen del día');
  assert.equal(inboxTarget(parsed.kind), '/agenda');
  assert.equal(inboxSummaryLabel(parsed), '07/01/2030 · 5 citas · 2 pendientes · 2 confirmadas');
  parsed.summary.pending = 99;
  assert.equal(item.summary.pending, 2);
  assert.equal(inboxSummaryLabel(row()), '');
});

test('daily summary rejects incomplete or inconsistent snapshots', () => {
  const item = { ...row(), kind: 'daily_summary', start_minute: null, summary: { total: 1, pending: 1, confirmed: 0, completed: 0 } };
  for (const patch of [{ summary: null }, { date: null }, { start_minute: 540 }, { summary: { total: 0, pending: 0, confirmed: 0, completed: 0 } }, { summary: { total: 1, pending: -1, confirmed: 2, completed: 0 } }, { summary: { total: 5, pending: 1, confirmed: 0, completed: 0 } }, { summary: { total: 1, pending: 1, confirmed: 0 } }, { summary: { total: 1, pending: '1', confirmed: 0, completed: 0 } }]) assert.throws(() => parseClinicInbox({ unread: 1, items: [{ ...item, ...patch }] }));
  assert.throws(() => parseClinicInbox({ unread: 1, items: [{ ...row(), summary: item.summary }] }));
  assert.match(inboxSummaryLabel(item), /1 cita ·/);
});

test('inbox destinations carry the local date without trusting server links', () => {
  for (const kind of ['daily_summary', 'appointment_created', 'appointment_cancelled', 'appointment_reminder']) {
    assert.deepEqual(inboxDestination({ ...row(), kind, date: '2030-01-07', url: 'https://example.invalid' }), { pathname: '/agenda', params: { fecha: '2030-01-07' } });
  }
  assert.equal(inboxDestination({ ...row(), kind: 'patient_created' }), '/pacientes');
  assert.equal(inboxDestination({ ...row(), date: null }), '/agenda');
  assert.equal(inboxDestination({ ...row(), date: '2030-02-30' }), '/agenda');
});

test('calendar links reject impossible dates, duplicate parameters and unsupported years', () => {
  for (const value of [undefined, null, ['2030-01-07', '2030-01-08'], '2030-02-29', '2030-02-30', '2030-00-01', '2030-13-01', '2030-01-00', '1899-12-31', '2200-01-01', '2030-1-7', '2030-01-07T00:00:00Z', 'https://example.invalid']) assert.equal(parseAgendaDate(value), null);
  for (const value of ['1900-01-01', '2028-02-29', '2199-12-31']) {
    const date = parseAgendaDate(value);
    const key = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
    assert.equal(key, value);
    assert.equal(date.getHours(), 12);
  }
});

test('inbox responses reject calendar dates that would silently roll over', () => {
  for (const date of ['2030-02-30', '2030-13-01', '1899-12-31', '2200-01-01']) assert.throws(() => parseClinicInbox({ unread: 1, items: [{ ...row(), date }] }));
});
