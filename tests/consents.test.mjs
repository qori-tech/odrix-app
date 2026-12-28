import test from 'node:test';import assert from 'node:assert/strict';
import {CONSENT_DECISIONS,validateConsent,consentPayload,consentDraft,consentMatches,consentError} from '../src/lib/consent-model.ts';
const draft={title:' Ortodoncia ',planId:'',decision:'Pendiente',date:'2026-12-02',signer:'',relationship:'Paciente',note:' Observaciones ',documentId:'',requestKey:'qa-consent-001'};
test('pending records can have no signer or attachment; decisions require an identified person',()=>{
 assert.equal(validateConsent(draft),'');
 for(const decision of CONSENT_DECISIONS){assert.equal(validateConsent({...draft,decision,signer:'Persona QA'}),'');if(decision!=='Pendiente')assert.ok(validateConsent({...draft,decision}));}
});
test('accepts a named representative while rejecting unsupported decisions and relationships',()=>{
 assert.equal(validateConsent({...draft,decision:'Aceptado',signer:'Representante QA',relationship:'Representante legal'}),'');
 assert.ok(validateConsent({...draft,decision:'Signed'}));assert.ok(validateConsent({...draft,relationship:'Unknown'}));
});
test('requires real calendar dates and bounded clinical content',()=>{
 for(const date of ['2026-02-29','2026-04-31','0000-01-01','02/12/2026','bad'])assert.ok(validateConsent({...draft,date}));
 assert.equal(validateConsent({...draft,date:'2024-02-29'}),'');
 for(const change of [{title:' '},{title:'x'.repeat(501)},{signer:'x'.repeat(201)},{note:'x'.repeat(8001)}])assert.ok(validateConsent({...draft,...change}));
});
test('create payload binds the patient and optional relationships without spoofing authors, history or revisions',()=>{
 assert.deepEqual(consentPayload('clinic','patient',{...draft,created_by:'spoof',updated_by:'spoof',revision:undefined}),{p_clinic_id:'clinic',p_patient_id:'patient',p_plan_id:null,p_title:'Ortodoncia',p_decision:'Pendiente',p_date:'2026-12-02',p_signer:'',p_relationship:'Paciente',p_note:'Observaciones',p_document_id:null,p_request_key:'qa-consent-001',p_consent_id:null,p_expected_revision:null});
});
test('edits preserve the exact consent identity and numeric revision',()=>{
 const stored={id:'consent',revision:3,title:'Ortodoncia',plan_id:'plan',decision:'Aceptado',date:'2026-12-02',signer:'Paciente QA',relationship:'Paciente',note:'Observaciones',document_id:'document',request_key:'qa-consent-001'};
 const value=consentDraft(stored);assert.equal(validateConsent(value),'');const payload=consentPayload('clinic','patient',value);
 assert.equal(payload.p_expected_revision,3);assert.equal(payload.p_consent_id,'consent');assert.equal(payload.p_plan_id,'plan');assert.equal(payload.p_document_id,'document');
 for(const revision of [undefined,0,-1,1.5])assert.ok(validateConsent({...value,revision}));
});
test('recovered responses must match the submitted decision, person and attachment',()=>{
 const stored={title:'Ortodoncia',plan_id:null,decision:'Pendiente',date:draft.date,signer:'',relationship:'Paciente',note:'Observaciones',document_id:null};assert.equal(consentMatches(stored,draft),true);
 for(const change of [{title:'Otro'},{plan_id:'other'},{decision:'Aceptado'},{date:'2026-12-03'},{signer:'Other'},{relationship:'Representante legal'},{note:'Other'},{document_id:'other'}])assert.equal(consentMatches({...stored,...change},draft),false);
});
test('database errors are actionable without exposing raw diagnostics',()=>{
 for(const code of ['40001','42501','PGRST202','PGRST205','42P01','23503','22023','XX000'])assert.equal(consentError({code,message:'secret diagnostic'}).includes('secret'),false);
 assert.match(consentError({code:'40001'}),/Otra persona/);assert.match(consentError({code:'22023'}),/documento/);
});
