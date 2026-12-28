import test from 'node:test';
import assert from 'node:assert/strict';
import { parseTeamMetrics, teamMetricsError } from '../src/lib/team-metrics-model.ts';
const clinic = '00000000-0000-4000-8000-000000000101';
const uid = '00000000-0000-4000-8000-000000000001';
const sample = () => ({ clinic_id: clinic, today: '2026-12-04', timezone: 'America/Caracas', generated_at: '2026-12-04T14:00:00Z', permissions: { patients: true, agenda: true }, members: [{ user_id: uid, patients: 3, appointments: 2 }] });

test('team metrics bind to the requested clinic and copy only known aggregate fields', () => {
  const value = sample();value.members[0].patient_names = ['Must not propagate'];
  const parsed = parseTeamMetrics(value, clinic);
  assert.deepEqual(parsed.members, [{ user_id: uid, patients: 3, appointments: 2 }]);
  parsed.members[0].patients = 99;parsed.permissions.patients = false;
  assert.equal(value.members[0].patients, 3);assert.equal(value.permissions.patients, true);
  assert.throws(() => parseTeamMetrics(value, '00000000-0000-4000-8000-000000000102'));
});

test('team metrics distinguish authorized zero counts from restricted nulls', () => {
  const value = sample();value.members[0].patients = 0;
  assert.equal(parseTeamMetrics(value, clinic).members[0].patients, 0);
  value.permissions.patients = false;value.members[0].patients = null;
  assert.equal(parseTeamMetrics(value, clinic).members[0].patients, null);
  value.permissions.agenda = false;value.members[0].appointments = null;
  assert.equal(parseTeamMetrics(value, clinic).members[0].appointments, null);
  value.members[0].patients = 0;assert.throws(() => parseTeamMetrics(value, clinic));
});

test('team metrics reject malformed counts, identities and duplicate members', () => {
  for (const count of [-1, 0.5, '2', undefined, null, Infinity, Number.MAX_SAFE_INTEGER + 1]) {
    for (const key of ['patients', 'appointments']) { const value = sample();value.members[0][key] = count;assert.throws(() => parseTeamMetrics(value, clinic)); }
  }
  const value = sample();value.members.push(value.members[0]);assert.throws(() => parseTeamMetrics(value, clinic));
  value.members = [{ ...value.members[0], user_id: 'spoof' }];assert.throws(() => parseTeamMetrics(value, clinic));
});

test('team metrics reject invalid dates, timestamps, permissions and missing rows', () => {
  for (const patch of [{ today: '2030-02-30' }, { today: '2200-01-01' }, { generated_at: 'bad' }, { timezone: '' }, { permissions: { patients: 'true', agenda: true } }, { permissions: null }, { members: null }]) assert.throws(() => parseTeamMetrics({ ...sample(), ...patch }, clinic));
  assert.deepEqual(parseTeamMetrics({ ...sample(), members: [] }, clinic).members, []);
});

test('team metrics errors distinguish migration, permission and timezone without diagnostics', () => {
  assert.match(teamMetricsError({ code: 'PGRST202' }), /023/);
  assert.match(teamMetricsError({ code: '42501' }), /acceso/);
  assert.match(teamMetricsError({ code: '22023' }), /zona horaria/);
  assert.doesNotMatch(teamMetricsError({ message: 'private SQL auth patient name' }), /private|SQL|auth|patient/);
});
