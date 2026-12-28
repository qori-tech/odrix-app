import assert from 'node:assert/strict';
import test from 'node:test';
import {validateSession,sessionPayload,sessionError} from '../src/lib/session-model.ts';
const draft={requestKey:'session-request-001',date:'2026-12-01',kind:'Control de evolución',procedure:' Reposición ',area:' 21 ',notes:' Evolución registrada ',followUp:' Control ',planId:'plan-a'};
test('session payload preserves its patient, plan and retry key without trusting an actor',()=>{
  const payload=sessionPayload('clinic-a','patient-a',{...draft,recorded_by:'spoofed',dentist:'spoofed'});
  assert.equal(payload.p_clinic_id,'clinic-a');assert.equal(payload.p_patient_id,'patient-a');assert.equal(payload.p_plan_id,'plan-a');
  assert.equal(payload.p_request_key,draft.requestKey);assert.equal(payload.p_procedure,'Reposición');assert.equal(payload.p_area,'21');
  assert.equal(Object.hasOwn(payload,'p_recorded_by'),false);assert.equal(Object.hasOwn(payload,'p_dentist'),false);
});
test('general sessions have no artificial treatment plan',()=>{
  assert.equal(sessionPayload('clinic-a','patient-a',{...draft,planId:''}).p_plan_id,null);
  assert.equal(sessionPayload('clinic-a','patient-a',{...draft,planId:undefined}).p_plan_id,null);
});
test('requires meaningful procedure and observations with an actual date and supported kind',()=>{
  assert.equal(validateSession(draft),'');assert.ok(validateSession({...draft,notes:' '}));assert.ok(validateSession({...draft,procedure:''}));
  assert.ok(validateSession({...draft,date:'2026-02-30'}));assert.equal(validateSession({...draft,date:'2028-02-29'}),'');assert.ok(validateSession({...draft,kind:'Unknown'}));
});
test('field size boundaries avoid sending overlong clinical text',()=>{
  assert.equal(validateSession({...draft,notes:'a'.repeat(8000)}),'');assert.ok(validateSession({...draft,notes:'a'.repeat(8001)}));
  assert.ok(validateSession({...draft,procedure:'a'.repeat(501)}));assert.ok(validateSession({...draft,followUp:'a'.repeat(4001)}));
});
test('parent-plan and permission errors are useful without exposing SQL diagnostics',()=>{
  assert.match(sessionError({code:'23503'}),/no corresponde/);assert.match(sessionError({code:'42501'}),/acceso clínico/);
  assert.match(sessionError({code:'PGRST202'}),/migración/);assert.doesNotMatch(sessionError({message:'private clinical note'}),/private/);
});
