import test from 'node:test';
import assert from 'node:assert/strict';
import { suggestedCountry,suggestedCurrency,clinicCurrency,validateOnboarding,onboardingPayload,onboardingError } from '../src/lib/clinic-onboarding-model.ts';
const draft={fullName:'  Carla   Aguirre ',phone:'+591 70000000',position:'both',clinicName:' Clínica Aurora ',country:'BO',currency:'BOB'};

test('country follows the device timezone before locale and suggestions remain editable',()=>{
  assert.equal(suggestedCountry('America/La_Paz','en-US'),'BO');
  assert.equal(suggestedCountry('America/Caracas','es-ES'),'VE');
  assert.equal(suggestedCountry(null,'es-PE'),'PE');
  assert.equal(suggestedCountry(null,'es-419'),'');
  assert.equal(suggestedCurrency('BO'),'BOB');assert.equal(suggestedCurrency('VE'),'VES');
  assert.equal(suggestedCurrency('ES'),'EUR');assert.equal(suggestedCurrency('US'),'USD');
});
test('the first step only requires a valid personal identity and supported position',()=>{
  assert.equal(validateOnboarding({...draft,clinicName:'',country:''},1),'');
  assert.equal(validateOnboarding({...draft,phone:''},1),'');
  for(const change of [{fullName:'A'},{fullName:'a'.repeat(121)},{phone:'123'},{phone:'call me'},{position:'owner'}])assert.ok(validateOnboarding({...draft,...change},1));
});
test('submission validates clinic, country, currency and device timezone before RPC',()=>{
  assert.equal(validateOnboarding(draft),'');
  for(const change of [{clinicName:'A'},{clinicName:'a'.repeat(121)},{country:'ZZ'},{currency:'FAKE'}])assert.throws(()=>onboardingPayload({...draft,...change},'America/La_Paz'));
  assert.throws(()=>onboardingPayload(draft,''));
});
test('only normalized onboarding fields go to the server; ownership and permissions are never caller supplied',()=>{
  const payload=onboardingPayload({...draft,owner_id:'other',permissions:['everything']},'America/La_Paz');
  assert.deepEqual(payload,{p_full_name:'Carla Aguirre',p_phone:'+591 70000000',p_position:'both',p_clinic_name:'Clínica Aurora',p_country:'BO',p_currency:'BOB',p_timezone:'America/La_Paz'});
  assert.equal('owner_id' in payload,false);assert.equal('permissions' in payload,false);
});
test('legacy clinics have a safe currency default and migration errors do not expose SQL',()=>{
  assert.equal(clinicCurrency(undefined),'USD');assert.equal(clinicCurrency('BOB'),'BOB');assert.equal(clinicCurrency('wrong'),'USD');
  assert.match(onboardingError({code:'PGRST202'}),/027/);
  assert.match(onboardingError({code:'22023',message:'Invalid configuration revision'}),/028/);
  assert.doesNotMatch(onboardingError({code:'unknown',message:'private SQL diagnostic'}),/private SQL/);
});
