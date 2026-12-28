import assert from 'node:assert/strict';
import test from 'node:test';
import { validateTreatment,treatmentPayload,treatmentError,mapTreatment } from '../src/lib/treatment-model.ts';
const plan={id:'draft-request-001',title:' Ortodoncia ',diagnosis:' Evaluación registrada ',area:'',objective:'',start:'2026-11-25',sessions:'',status:'Planificado',dentist:' Profesional QA '};
test('creates preserve their retry key and cannot assign an arbitrary persisted plan ID',()=>{
  const payload=treatmentPayload('clinic-a','patient-a',{...plan,created_by:'spoofed'});
  assert.equal(payload.p_plan_id,null);assert.equal(payload.p_request_key,plan.id);
  assert.equal(payload.p_expected_updated_at,null);assert.equal(payload.p_sessions,null);
  assert.equal(payload.p_title,'Ortodoncia');assert.equal(Object.hasOwn(payload,'p_created_by'),false);
});
test('edits carry exact revision and immutable patient/clinic references',()=>{
  const payload=treatmentPayload('clinic-a','patient-a',{...plan,id:'stored-plan',requestKey:'original-key',updatedAt:'2026-11-25T12:00:00.000001Z',sessions:'12'});
  assert.equal(payload.p_plan_id,'stored-plan');assert.equal(payload.p_request_key,'original-key');
  assert.equal(payload.p_expected_updated_at,'2026-11-25T12:00:00.000001Z');assert.equal(payload.p_sessions,12);
  assert.equal(payload.p_clinic_id,'clinic-a');assert.equal(payload.p_patient_id,'patient-a');
});
test('validates required fields, real dates and bounded integer sessions',()=>{
  assert.equal(validateTreatment(plan),'');assert.ok(validateTreatment({...plan,diagnosis:' '}));
  assert.ok(validateTreatment({...plan,start:'2026-02-30'}));
  for(const sessions of ['0','-1','1.5','10001','Infinity'])assert.ok(validateTreatment({...plan,sessions}));
  assert.equal(validateTreatment({...plan,sessions:'10000'}),'');
  assert.ok(validateTreatment({...plan,title:'a'.repeat(161)}));
});
test('preserves all supported clinical states and maps revisions back from storage',()=>{
  for(const status of ['Planificado','En curso','Finalizado','Suspendido'])assert.equal(validateTreatment({...plan,status}),'');
  const mapped=mapTreatment({...plan,request_key:'original-key',updated_at:'revision-001',sessions:null});
  assert.equal(mapped.requestKey,'original-key');assert.equal(mapped.updatedAt,'revision-001');assert.equal(mapped.sessions,'');
});
test('concurrency and permission failures do not expose diagnostics',()=>{
  assert.match(treatmentError({code:'40001'}),/otra sesión/);assert.match(treatmentError({code:'42501'}),/acceso clínico/);
  assert.match(treatmentError({code:'PGRST202'}),/migración/);assert.doesNotMatch(treatmentError({message:'private diagnosis'}),/private/);
});
