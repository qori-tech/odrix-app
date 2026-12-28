import test from 'node:test';import assert from 'node:assert/strict';
import { sessionPlanChoice, recommendedCareStep, planVisits, sessionDefaults, sessionFields, sessionNotes } from '../src/lib/patient-care-flow.ts';
const ortho = {id:'ortho',title:'Ortodoncia',area:'Superior',start:'2026-12-01'};
test('first visit uses this plan, independent of unrelated sessions',()=>{
  assert.deepEqual(sessionDefaults(ortho,[{planId:'other'}],[],'2026-12-20'),
    {date:ortho.start,area:'Superior',kind:'Registro inicial'});
  assert.equal(sessionDefaults({...ortho,start:'2027-01-01'},[],[],'2026-12-20').date,'2026-12-20');
});
test('only matching visits supply a date, without reusing the last control',()=>{
  const visit={patientId:'a',treatment:'Control: Ortodoncia',status:'completada',date:'2026-12-10',time:'09:00'};
  const matches=planVisits('a',ortho,[visit,{...visit,patientId:'b'},{...visit,status:'cancelada'},
    {...visit,treatment:'Limpieza dental'},{...visit,date:'2026-11-20'},{...visit,status:'pendiente',date:'2026-12-30'}]);
  assert.equal(matches.length,2);
  const previous=[{planId:ortho.id,date:ortho.start}];
  const control=sessionDefaults(ortho,previous,matches,'2026-12-20');
  assert.equal(control.kind,'Control de evolución');
  assert.equal(control.date,visit.date);
  assert.equal(sessionDefaults(ortho,[...previous,{planId:ortho.id,date:visit.date}],matches,'2026-12-20').date,'2026-12-20');
});
test('optional details are readable and empty fields are omitted',()=>{
  const [first,second]=sessionFields('ORTODONCIA');
  assert.equal(sessionNotes(' Control ',{[first]:' A ',[second]:' '}),'Control\nArco y calibre: A');
  assert.equal(sessionNotes('Control',{}),'Control');
  assert.deepEqual(sessionFields(''),[]);
});
const plan=(id,status)=>({id,status});
test('a session uses the only active plan before a planned one',()=>{
 assert.equal(sessionPlanChoice([plan('planned','Planificado'),plan('active','En curso')]),'active');
 assert.equal(sessionPlanChoice([plan('planned','Planificado')]),'planned');
});
test('multiple plans require a deliberate selection instead of silently choosing general care',()=>{
 assert.equal(sessionPlanChoice([plan('a','En curso'),plan('b','En curso')]),null);
 assert.equal(sessionPlanChoice([plan('a','Planificado'),plan('b','Planificado')]),null);
});
test('closed plans are not automatically assigned but an explicit historical selection is respected',()=>{
 const plans=[plan('done','Finalizado'),plan('stopped','Suspendido')];
 assert.equal(sessionPlanChoice(plans),null);assert.equal(sessionPlanChoice(plans,'done'),'done');
 assert.equal(sessionPlanChoice(plans,'another-patient-plan'),null);assert.equal(sessionPlanChoice([]),'');
});
test('new patients are guided from reviewed history to a plan and then sessions',()=>{
 assert.equal(recommendedCareStep(false,[]),'antecedentes');assert.equal(recommendedCareStep(true,[]),'tratamientos');
 assert.equal(recommendedCareStep(true,[plan('a','En curso')]),'evolucion');assert.equal(recommendedCareStep(true,[plan('a','Planificado')]),'evolucion');
 assert.equal(recommendedCareStep(true,[plan('a','Finalizado')]),'tratamientos');
});
