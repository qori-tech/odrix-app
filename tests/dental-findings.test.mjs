import assert from 'node:assert/strict';
import test from 'node:test';
import { validTooth, validateFinding, findingPayload, dentalError } from '../src/lib/dental-finding-model.ts';

const draft = { tooth: 11, surfaces: ['Pieza completa'], condition: 'Bracket', status: 'Pendiente', notes: '', date: '2026-11-25', requestKey: 'request-001' };
test('accepts permanent and primary FDI boundaries and rejects unavailable tooth numbers', () => {
  for (const tooth of [11,18,21,28,31,38,41,48,51,55,61,65,71,75,81,85]) assert.equal(validTooth(tooth),true,String(tooth));
  for (const tooth of [0,10,19,49,50,56,86,99,11.5,NaN]) assert.equal(validTooth(tooth),false,String(tooth));
});
test('surface rules depend on tooth and exclude mixed whole-tooth records', () => {
  assert.equal(validateFinding({ ...draft,surfaces: ['Palatina','Incisal'] }),'');
  assert.ok(validateFinding({ ...draft,tooth: 41,surfaces: ['Palatina'] }));
  assert.ok(validateFinding({ ...draft,tooth: 18,surfaces: ['Incisal'] }));
  assert.ok(validateFinding({ ...draft,surfaces: ['Pieza completa','Mesial'] }));
  assert.ok(validateFinding({ ...draft,surfaces: ['Mesial','Mesial'] }));
  assert.ok(validateFinding({ ...draft,surfaces: [] }));
});
test('whole-tooth procedures and other findings require appropriate details', () => {
  assert.ok(validateFinding({ ...draft,condition: 'Extracción',surfaces: ['Mesial'] }));
  assert.equal(validateFinding({ ...draft,condition: 'Pieza ausente' }),'');
  assert.ok(validateFinding({ ...draft,condition: 'Otro' }));
  assert.equal(validateFinding({ ...draft,condition: 'Otro',notes: 'Observación registrada' }),'');
});
test('validates calendar dates, state, and notes limit', () => {
  assert.ok(validateFinding({ ...draft,date: '2026-02-30' }));
  assert.equal(validateFinding({ ...draft,date: '2028-02-29' }),'');
  assert.ok(validateFinding({ ...draft,status: 'Unknown' }));
  assert.ok(validateFinding({ ...draft,notes: 'a'.repeat(4001) }));
});
test('retry payload keeps its key but cannot spoof the author', () => {
  const payload = findingPayload('clinic-a','patient-a',{ ...draft,recorded_by: 'spoofed',dentist: 'spoofed' });
  assert.equal(payload.p_request_key,'request-001');
  assert.equal(payload.p_patient_id,'patient-a');
  assert.equal(Object.hasOwn(payload,'p_recorded_by'),false);
  assert.equal(Object.hasOwn(payload,'p_dentist'),false);
  assert.notEqual(payload.p_surfaces,draft.surfaces);
});
test('permission and migration failures do not leak server content', () => {
  assert.match(dentalError({ code: '42501' }),/acceso clínico/);
  assert.match(dentalError({ code: 'PGRST202' }),/migración/);
  assert.doesNotMatch(dentalError({ message: 'private dental record' }),/private/);
});
