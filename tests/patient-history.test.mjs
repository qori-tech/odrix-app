import assert from 'node:assert/strict';
import test from 'node:test';
import { emptyHistory, historyPayload, historyError, validateHistory } from '../src/lib/patient-history-model.ts';

test('missing information is blank and unreviewed rather than invented negative findings', () => {
  const history = emptyHistory();
  assert.equal(history.reviewed, false);
  for (const key of ['allergies','conditions','medication','surgery','dental','other']) assert.equal(history[key], '');
  history.allergies = 'Changed';
  assert.equal(emptyHistory().allergies, '');
});
test('payload carries patient, clinic, and exact revision without allowing client audit fields', () => {
  const payload = historyPayload('clinic-a','patient-a',{ ...emptyHistory(), allergies: ' Penicilina ', reviewed: true, reviewed_by: 'spoofed-user' },'2026-11-25T12:00:00.000001Z');
  assert.equal(payload.p_allergies,'Penicilina');
  assert.equal(payload.p_clinic_id,'clinic-a');
  assert.equal(payload.p_patient_id,'patient-a');
  assert.equal(payload.p_expected_updated_at,'2026-11-25T12:00:00.000001Z');
  assert.equal(payload.p_reviewed,true);
  assert.equal(Object.hasOwn(payload,'p_reviewed_by'),false);
});
test('field length boundary is enforced without requiring clinical information', () => {
  assert.equal(validateHistory(emptyHistory()),'');
  assert.equal(validateHistory({ ...emptyHistory(), other: 'a'.repeat(4000) }),'');
  assert.match(validateHistory({ ...emptyHistory(), other: 'a'.repeat(4001) }),/4000/);
});
test('revision, permission and migration errors remain distinguishable without server diagnostics', () => {
  assert.match(historyError({ code: '40001' }),/otra sesión/);
  assert.match(historyError({ code: '42501' }),/acceso clínico/);
  assert.match(historyError({ code: 'PGRST202' }),/migración/);
  assert.doesNotMatch(historyError({ message: 'patient-sensitive-diagnostics' }),/sensitive/);
});
