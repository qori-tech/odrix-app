import test from 'node:test';import assert from 'node:assert/strict';
import { parsePatientAgenda, nextVisitLabel, assignedProfessional, patientAgendaError } from '../src/lib/patient-agenda-model.ts';
const clinic='00000000-0000-4000-8000-000000000101',patient='00000000-0000-4000-8000-000000000201',id='00000000-0000-4000-8000-000000000301';
const sample=()=>({clinic_id:clinic,generated_at:'2026-12-04T14:00:00Z',appointments:[{patient_id:patient,id,date:'2030-01-07',start_minute:545,status:'confirmada',timezone:'America/Caracas'}]});
test('next visit belongs to the patient ID and retains its local date, time and status',()=>{
 const data=parsePatientAgenda(sample(),clinic);assert.equal(nextVisitLabel(patient,data,true,false,''),'07/01/2030 · 09:05 · Confirmada');
 data.appointments[0].status='pendiente';assert.match(nextVisitLabel(patient,data,true,false,''),/Pendiente$/);
 assert.equal(nextVisitLabel(id,data,true,false,''),'Sin próxima cita');
});
test('unknown, restricted, loading and failed reads never claim an empty agenda',()=>{
 const data=parsePatientAgenda(sample(),clinic);
 assert.equal(nextVisitLabel(patient,data,false,false,''),'Agenda restringida');assert.equal(nextVisitLabel(patient,data,true,true,''),'Consultando próxima cita…');
 assert.equal(nextVisitLabel(patient,null,true,false,''),'Consultando próxima cita…');assert.equal(nextVisitLabel(patient,data,true,false,'error'),'Agenda no disponible');
});
test('patient agenda validates identity, dates, slot ranges, active states and uniqueness',()=>{
 for(const patch of [{patient_id:'bad'},{id:'bad'},{date:'2030-02-30'},{start_minute:-1},{start_minute:1440},{start_minute:1.5},{status:'cancelada'},{status:'completada'},{timezone:''}]){const data=sample();Object.assign(data.appointments[0],patch);assert.throws(()=>parsePatientAgenda(data,clinic));}
 const data=sample();data.appointments.push({...data.appointments[0]});assert.throws(()=>parsePatientAgenda(data,clinic));assert.throws(()=>parsePatientAgenda(sample(),id));
 assert.throws(()=>parsePatientAgenda({...sample(),generated_at:'invalid'},clinic));assert.throws(()=>parsePatientAgenda({...sample(),appointments:null},clinic));
});
test('agenda DTOs omit unknown fields and copy appointment objects',()=>{
 const data=sample();data.appointments[0].notes='private';const parsed=parsePatientAgenda(data,clinic);assert.equal('notes'in parsed.appointments[0],false);parsed.appointments[0].status='pendiente';assert.equal(data.appointments[0].status,'confirmada');
});
test('assigned professionals resolve by authenticated ID without confusing homonyms or failures',()=>{
 const members=[{id:'a',name:'Ana Pérez',initials:'AP'},{id:'b',name:'Ana Pérez',initials:'AX'}];
 assert.deepEqual(assignedProfessional('b',members,false,''),{dentist:'Ana Pérez',dentistInitials:'AX'});
 assert.equal(assignedProfessional(undefined,members,false,'').dentist,'Sin asignar');assert.equal(assignedProfessional('missing',members,false,'').dentist,'Profesional no disponible');
 assert.equal(assignedProfessional('a',members,true,'').dentist,'Consultando profesional…');assert.equal(assignedProfessional('a',members,false,'error').dentist,'Profesional no disponible');
});
test('patient agenda errors identify schema and permissions without private diagnostics',()=>{
 assert.match(patientAgendaError({code:'PGRST202'}),/024/);assert.match(patientAgendaError({code:'42501'}),/Pacientes y Agenda/);assert.doesNotMatch(patientAgendaError({message:'private SQL auth details'}),/private|SQL|auth/);
});
