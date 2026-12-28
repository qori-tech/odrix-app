import assert from 'node:assert/strict';
import test from 'node:test';
import { patientPayload, patientError, patientInitials, patientNames, patientFullName, validatePatientBasics } from '../src/lib/patient-model.ts';

const patient = { id: 'patient-a', updatedAt: '2026-11-22T12:00:00.000001Z', requestKey: 'request-001', name: ' Ana Pérez ', status: 'pendiente',
  profile: { document: ' DNI-1 ', birth: '', phone: '', email: ' ANA@example.com ', emergency: '', reason: ' Información clínica ' } };
test('contact-only writes omit clinical data while preserving identity and revision', () => {
  const payload = patientPayload('clinic-a', patient, false);
  assert.equal(payload.p_reason, null);
  assert.equal(payload.p_patient_id, 'patient-a');
  assert.equal(payload.p_expected_updated_at, patient.updatedAt);
  assert.equal(payload.p_request_key, 'request-001');
  assert.equal(payload.p_clinic_id, 'clinic-a');
  assert.equal(payload.p_birth, null);
  assert.equal(payload.p_email, 'ana@example.com');
  assert.equal(payload.p_assigned_user_id, null);
});
test('clinical write includes intake and does not invent a demo clinician', () => {
  const payload = patientPayload('clinic-a', { ...patient, id: undefined, updatedAt: undefined }, true);
  assert.equal(payload.p_reason, 'Información clínica');
  assert.equal(payload.p_patient_id, null);
  assert.equal(payload.p_expected_updated_at, null);
  assert.equal(payload.p_assigned_user_id, null);
});
test('conflict and permission failures do not leak server diagnostics', () => {
  assert.match(patientError({ code: '40001' }), /otra sesión/);
  assert.match(patientError({ code: '23505' }), /documento/);
  assert.match(patientError({ code: '42501' }), /permiso/);
  assert.match(patientError({ code: 'PGRST205' }), /migración/);
  assert.doesNotMatch(patientError({ message: 'private database diagnostics' }), /private/);
});
test('initials work without treating names as identifiers', () => {
  assert.equal(patientInitials('  Ana María Pérez  '), 'AP');
  assert.equal(patientInitials('Ana'), 'A');
  assert.equal(patientInitials(''), 'P');
});
test('patient registration requires names and phone, with optional CI and email',()=>{
  assert.equal(validatePatientBasics('Ana','Pérez','76653234',''),'');
  for(const args of [['','Pérez','76653234',''],['Ana','','76653234',''],['Ana','Pérez','',''],['Ana','Pérez','12',''],['Ana','Pérez','76653234','invalid']])assert.ok(validatePatientBasics(...args));
  const payload=patientPayload('clinic-a',{...patient,name:'María José de la Cruz',profile:{...patient.profile,firstName:'María José',lastName:'de la Cruz',document:'',email:'',phone:'76653234'}},false);
  assert.equal(payload.p_first_name,'María José');assert.equal(payload.p_last_name,'de la Cruz');
  assert.equal(payload.p_document,'');assert.equal(payload.p_email,'');
  assert.deepEqual(patientNames(payload.p_name,{firstName:payload.p_first_name,lastName:payload.p_last_name}),{firstName:'María José',lastName:'de la Cruz'});
});
test('legacy name suggestions preserve all words and modern records preserve compound boundaries',()=>{
  const legacy=patientNames('  María José de la Cruz  ');
  assert.equal(patientFullName(legacy.firstName,legacy.lastName),'María José de la Cruz');
  assert.deepEqual(patientNames('Old name',{firstName:'Ana María',lastName:'Pérez Ruiz'}),{firstName:'Ana María',lastName:'Pérez Ruiz'});
  assert.match(patientError({code:'PGRST202',message:'save_patient_identity is missing'}),/029/);
});
