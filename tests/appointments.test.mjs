import test from 'node:test';import assert from 'node:assert/strict';
import {appointmentFromRow,appointmentPayload,validateAppointmentData,appointmentError,resolveAppointmentProfessional} from '../src/lib/appointments-model.ts';
test('appointment from a patient resolves its assigned professional after team loads',()=>{
 const members=[{id:'other',name:'Otro',canAttend:true},{id:'assigned',name:'Responsable',canAttend:true}];
 assert.equal(resolveAppointmentProfessional([],undefined,'assigned'),undefined);
 assert.equal(resolveAppointmentProfessional(members,undefined,'assigned')?.id,'assigned');
 assert.equal(resolveAppointmentProfessional(members,'other','assigned')?.id,'other');
});
test('an unavailable or disabled assigned professional is never silently replaced',()=>{
 const members=[{id:'other',name:'Otro',canAttend:true},{id:'assigned',name:'Responsable',canAttend:false}];
 assert.equal(resolveAppointmentProfessional(members,undefined,'removed'),undefined);
 assert.equal(resolveAppointmentProfessional(members,undefined,'assigned')?.canAttend,false);
 assert.equal(resolveAppointmentProfessional(members)?.id,'other');
 const enabled=members.map(m=>m.id==='assigned'?{...m,canAttend:true}:m);
 assert.equal(resolveAppointmentProfessional(enabled,undefined,'assigned')?.canAttend,true);
});
const appointment={id:'appointment',patientId:'patient',dentistId:'doctor',patient:'Paciente',dentist:'Profesional',date:'2030-01-07',time:'09:00',duration:30,status:'pendiente',treatment:'Consulta',notes:''};
test('appointments require registered identities rather than names alone',()=>{assert.equal(validateAppointmentData(appointment),'');assert.ok(validateAppointmentData({...appointment,patientId:undefined}));assert.ok(validateAppointmentData({...appointment,dentistId:undefined}));});
test('date validation rejects rolled calendar days and out-of-range years',()=>{for(const date of ['2030-02-30','2030-13-01','2030-1-01','1899-12-31','2200-01-01'])assert.ok(validateAppointmentData({...appointment,date}));assert.equal(validateAppointmentData({...appointment,date:'2032-02-29'}),'');});
test('time and duration validation supports midnight ending but not crossing',()=>{assert.equal(validateAppointmentData({...appointment,time:'23:30'}),'');for(const patch of [{time:'23:45'},{time:'24:00'},{time:'9:00'},{duration:20},{duration:-30}])assert.ok(validateAppointmentData({...appointment,...patch}));});
test('only supported active writes and bounded appointment content are accepted',()=>{for(const patch of [{status:'cancelada'},{status:'unknown'},{treatment:''},{treatment:'x'.repeat(161)},{notes:'x'.repeat(2001)}])assert.ok(validateAppointmentData({...appointment,...patch}));assert.equal(validateAppointmentData({...appointment,status:'completada'}),'');});
test('appointment payload never trusts snapshot names, money, timezone or authors',()=>{const p=appointmentPayload('actual',{...appointment,patient:'spoof',dentist:'spoof',servicePriceCents:999,timezone:'spoof',updated_by:'spoof',revision:4});assert.equal(p.p_clinic_id,'actual');assert.equal(p.p_patient_id,'patient');assert.equal(p.p_dentist_id,'doctor');assert.equal(p.p_expected_revision,4);assert.equal(Object.values(p).includes('spoof'),false);for(const key of ['p_price_cents','p_currency','p_updated_by','p_timezone'])assert.equal(key in p,false);});
test('creation preserves a stable id and revision zero for retries',()=>{const p=appointmentPayload('clinic',appointment);assert.equal(p.p_id,'appointment');assert.equal(p.p_expected_revision,0);assert.equal(p.p_service_id,null);assert.deepEqual(p,appointmentPayload('clinic',appointment));});
test('stored appointment snapshots preserve service, identity and terminal audit data',()=>{const a=appointmentFromRow({id:'id',clinic_id:'clinic',patient_id:'p',dentist_id:'d',patient_name:'Nombre anterior',dentist_name:'Profesional anterior',date:'2030-01-07',start_minute:545,duration:30,status:'cancelada',treatment:'Consulta',notes:'Nota',service_id:'service',service_price_cents:1234,service_currency:'BOB',cancellation_reason:'Paciente solicitó',revision:3,timezone:'America/Caracas'});assert.equal(a.time,'09:05');assert.equal(a.patientId,'p');assert.equal(a.dentistId,'d');assert.equal(a.servicePriceCents,1234);assert.equal(a.revision,3);assert.equal(a.cancellationReason,'Paciente solicitó');assert.equal(a.timezone,'America/Caracas');});
test('server error categories are actionable without SQL diagnostics',()=>{for(const code of ['42501','40001','23P01','P0016','22023','PGRST202','XX000'])assert.equal(appointmentError({code,message:'sensitive SQL'}).includes('sensitive'),false);assert.match(appointmentError({code:'23P01'}),/cruza/);assert.match(appointmentError({code:'P0016'}),/horario/);assert.match(appointmentError({code:'40001'}),/recarga/);});
