import test from 'node:test';
import assert from 'node:assert/strict';
import {clinicGalleryItems,galleryOptions,filterGallery} from '../src/lib/clinic-photo-gallery-model.ts';

const patients=[{id:'ana',name:'Ana Pérez'},{id:'juan',name:'Juan Ruiz'},{id:'no-photos',name:'Sin fotos'}];
const sessions={ana:[{id:'s1',date:'2026-12-10',planId:'p1',procedure:'Primer control'},{id:'s2',date:'2026-12-12',planId:'p2',procedure:'Revisión'},{id:'general',date:'2026-12-09',procedure:'Valoración'}],juan:[{id:'s1',date:'2026-12-11',planId:'p3',procedure:'Control'}]};
const plans={ana:[{id:'p1',title:'Ortodoncia'},{id:'p2',title:'Implante'}],juan:[{id:'p3',title:'Ortodoncia'}]};
const photo=(id,patient_id,session_id,extra={})=>({id,patient_id,session_id,clinic_id:'clinic-a',state:'ready',created_at:'2026-12-18T12:00:00Z',...extra});
const photos=[photo('a','ana','s1'),photo('b','ana','s2'),photo('c','juan','s1'),photo('d','ana','general'),photo('pending','ana','s1',{state:'pending'}),photo('foreign','ana','s1',{clinic_id:'clinic-b'}),photo('unknown','missing','s1'),photo('unlinked','ana','missing')];
const items=()=>clinicGalleryItems('clinic-a',photos,patients,sessions,plans);

test('gallery excludes other clinics, pending files and unavailable patients',()=>{
  assert.deepEqual(items().map(item=>item.photo.id),['a','b','c','d','unlinked']);
});
test('session and plan context always matches the photograph patient',()=>{
  assert.equal(items().find(item=>item.photo.id==='c').planKey,'plan:p3');
  assert.equal(items().find(item=>item.photo.id==='a').planKey,'plan:p1');
  assert.equal(items().find(item=>item.photo.id==='c').patientName,'Juan Ruiz');
});
test('only patients and treatments with photographs appear as filter options',()=>{
  const all=galleryOptions(items());
  assert.deepEqual(all.patients.map(item=>[item.id,item.count]),[['ana',4],['juan',1]]);
  assert.equal(all.treatments.find(item=>item.id==='plan:p3').label,'Ortodoncia · Juan Ruiz');
  const ana=galleryOptions(items(),'ana');
  assert.equal(ana.treatments.some(item=>item.id==='plan:p3'),false);
  assert.equal(ana.treatments.find(item=>item.id==='plan:p1').label,'Ortodoncia');
});
test('patient and treatment filters combine without mixing sessions or general photos',()=>{
  assert.deepEqual(filterGallery(items(),'ana','plan:p2').map(item=>item.photo.id),['b']);
  assert.deepEqual(filterGallery(items(),'all','general').map(item=>item.photo.id),['d']);
  assert.deepEqual(filterGallery(items(),'juan','plan:p1'),[]);
});
test('unknown sessions are distinct from general care and missing plans are not invented',()=>{
  assert.equal(items().find(item=>item.photo.id==='unlinked').planKey,'unlinked');
  const unknown=clinicGalleryItems('clinic-a',[photos[0]],patients,sessions,{});
  assert.equal(unknown[0].planTitle,'Tratamiento no disponible');
  assert.equal(unknown[0].planKey,'plan:p1');
});
test('chronological order follows session dates without mutating the source list',()=>{
  const source=items().filter(item=>item.date);
  const original=source.map(item=>item.photo.id);
  assert.deepEqual(filterGallery(source,'all','all').map(item=>item.photo.id),['b','c','a','d']);
  assert.deepEqual(filterGallery(source,'all','all',false).map(item=>item.photo.id),['d','a','c','b']);
  assert.deepEqual(source.map(item=>item.photo.id),original);
});
