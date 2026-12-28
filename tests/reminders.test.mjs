import test from 'node:test';
import assert from 'node:assert/strict';
import { REMINDER_TYPES, validateReminder, reminderPayload, reminderDraft, reminderMatches, reminderError } from '../src/lib/reminder-model.ts';
const draft={title:' Control mensual ',date:'2026-12-01',type:'Control',note:' Revisar ajuste ',done:false,requestKey:'qa-reminder-key'};
test('accepts supported types, historical dates and leap days',()=>{
  for(const type of REMINDER_TYPES)assert.equal(validateReminder({...draft,type}),'');
  assert.equal(validateReminder({...draft,date:'2024-02-29'}),'');
});
test('rejects impossible dates and unbounded or blank clinical content',()=>{
  for(const date of ['2026-02-29','2026-04-31','01/12/2026','invalid'])assert.ok(validateReminder({...draft,date}));
  assert.ok(validateReminder({...draft,title:'   '}));
  assert.ok(validateReminder({...draft,title:'x'.repeat(201)}));
  assert.ok(validateReminder({...draft,note:'x'.repeat(4001)}));
  assert.ok(validateReminder({...draft,type:'Other'}));
  assert.ok(validateReminder({...draft,done:'yes'}));
});
test('create payload keeps retry key and exact patient but excludes authors and completion timestamp',()=>{
  const payload=reminderPayload('clinic','patient',{...draft,created_by:'spoof',completed_at:'spoof',id:undefined});
  assert.deepEqual(payload,{p_clinic_id:'clinic',p_patient_id:'patient',p_title:'Control mensual',p_date:'2026-12-01',p_type:'Control',p_note:'Revisar ajuste',p_done:false,p_request_key:'qa-reminder-key',p_reminder_id:null,p_expected_updated_at:null});
});
test('editing and state changes carry the stored revision and preserve identity',()=>{
  const row={id:'id',title:'Control mensual',date:'2026-12-01',type:'Control',note:'Revisar ajuste',done:false,request_key:'qa-reminder-key',updated_at:'2026-12-01T10:00:00.123456Z'};
  const value=reminderDraft(row);
  assert.equal(validateReminder(value),'');
  assert.equal(reminderPayload('c','p',{...value,done:true}).p_expected_updated_at,row.updated_at);
  assert.equal(reminderPayload('c','p',value).p_reminder_id,row.id);
  assert.ok(validateReminder({...value,updatedAt:undefined}));
});
test('recovered responses must match the actual submitted contents',()=>{
  const row={...draft,title:draft.title.trim(),note:draft.note.trim()};
  assert.equal(reminderMatches(row,draft),true);
  for(const change of [{title:'Otro'},{done:true},{date:'2026-12-02'},{note:'Otra nota'},{type:'Otro'}])assert.equal(reminderMatches({...row,...change},draft),false);
});
test('conflicts, denied access and missing migration have safe actionable messages',()=>{
  for(const code of ['40001','42501','PGRST202','PGRST205','42P01','XX000']){
    const error=reminderError({code,message:'secret database diagnostic'});
    assert.ok(error);assert.equal(error.includes('secret'),false);
  }
  assert.match(reminderError({code:'40001'}),/Otra persona/);
  assert.match(reminderError({code:'42501'}),/acceso clínico/);
});
