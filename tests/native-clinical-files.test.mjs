import test from 'node:test';
import assert from 'node:assert/strict';
import { isClinicalUploadUri, clinicalMime, clinicalFileName, clinicalSignatureMatches, privateClinicalPath, privateClinicalSignedUrl, clinicalFileError } from '../src/lib/clinical-file-model.ts';
import { createClinicalFileLease } from '../src/lib/clinical-file-lease.ts';
import { validatePhoto, photoPayload } from '../src/lib/session-photo-model.ts';
import { validateDocument } from '../src/lib/patient-document-model.ts';
const ids={clinic:'11111111-1111-4111-8111-111111111111',patient:'22222222-2222-4222-8222-222222222222',session:'33333333-3333-4333-8333-333333333333',photo:'44444444-4444-4444-8444-444444444444'};
const record={id:ids.photo,clinic_id:ids.clinic,patient_id:ids.patient,session_id:ids.session,original_name:'consulta.jpg',mime:'image/jpeg',file_size:100,state:'ready',object_path:`${ids.clinic}/${ids.patient}/${ids.session}/${ids.photo}.jpg`};
test('upload models accept native local files and web blobs, reject remote and ambiguous locations',()=>{
 for(const url of ['file:///app/cache/nego-clinical-files/qa/image.jpg','blob:qa']){
  assert.equal(isClinicalUploadUri(url),true);assert.equal(validatePhoto({name:'image.jpg',mime:'image/jpeg',size:100,url,requestKey:'native'}),'');
  assert.equal(validateDocument({name:'image.jpg',mime:'image/jpeg',size:100,url,requestKey:'native',category:'Fotografía',date:'2026-12-08',planId:'',note:''}),'');
 }
 for(const uri of ['https://example.invalid/a.jpg','data:image/png;base64,AA==','file://remote/a.jpg','file:///','file:///cache/a.jpg?x=1','file:///cache/a.jpg#fragment','content://external/a'])assert.equal(isClinicalUploadUri(uri),false,uri);
 const payload=photoPayload(ids.clinic,ids.patient,ids.session,{name:'x.jpg',mime:'image/jpeg',size:10,url:'file:///private/path',requestKey:'native'});assert.equal(JSON.stringify(payload).includes('file:///'),false);
});
test('file types use metadata conservatively and export names cannot escape their directory',()=>{
 assert.equal(clinicalMime('PHOTO.JPG'),'image/jpeg');assert.equal(clinicalMime('scan.pdf','application/octet-stream'),'application/pdf');assert.equal(clinicalMime('photo.jpg','image/svg+xml'),'image/svg+xml');
 assert.equal(clinicalMime('photo.heic'),'image/heic');
 for(const name of ['../../scan.pdf','C:\\personal\\scan.pdf','../..','a\u0000b.png','a'.repeat(400)]){const safe=clinicalFileName(name,'image/jpeg');assert.equal(/[\\/\u0000]/.test(safe),false);assert.ok(safe.endsWith('.jpg'));assert.ok(safe.length<=104);assert.equal(safe.startsWith('.'),false);}
 assert.throws(()=>clinicalFileName('file.html','text/html'),{code:'clinical_file_type'});
});
test('file contents must match their claimed image or PDF type',()=>{
 const jpeg=Uint8Array.from([255,216,255,224]);const png=Uint8Array.from([137,80,78,71,13,10,26,10]);const webp=Uint8Array.from([82,73,70,70,0,0,0,0,87,69,66,80]);const pdf=new TextEncoder().encode('%PDF-1.7');
 for(const [bytes,mime]of [[jpeg,'image/jpeg'],[png,'image/png'],[webp,'image/webp'],[pdf,'application/pdf']])assert.equal(clinicalSignatureMatches(bytes,mime),true);
 assert.equal(clinicalSignatureMatches(pdf,'image/jpeg'),false);assert.equal(clinicalSignatureMatches(new TextEncoder().encode('<svg></svg>'),'image/png'),false);assert.equal(clinicalSignatureMatches(new Uint8Array(),'application/pdf'),false);
});
test('private downloads require the current clinic, ready state and generated object path',()=>{
 assert.equal(privateClinicalPath(record,'photo',ids.clinic),record.object_path);
 for(const patch of [{clinic_id:ids.patient},{object_path:'../another/file.jpg'},{state:'pending'},{file_size:0},{file_size:21*1024*1024},{mime:'image/svg+xml'},{session_id:'other'}])assert.throws(()=>privateClinicalPath({...record,...patch},'photo',ids.clinic),{code:'clinical_file_access'});
 const document={...record,mime:'application/pdf',object_path:`${ids.clinic}/${ids.patient}/${ids.photo}.pdf`};assert.equal(privateClinicalPath(document,'document',ids.clinic),document.object_path);assert.throws(()=>privateClinicalPath(document,'photo',ids.clinic));
});
test('signed URLs stay on Supabase and the exact authorized private object',()=>{
 const origin='https://project.supabase.co',bucket='nego-session-photos';const valid=`${origin}/storage/v1/object/sign/${bucket}/${record.object_path}?token=fake-test-token`;
 assert.equal(privateClinicalSignedUrl(valid,origin,bucket,record.object_path),valid);
 for(const invalid of [valid.replace(origin,'https://evil.invalid'),valid.replace('/object/sign/','/object/public/'),valid.replace(ids.patient,ids.photo),valid.replace('https://','https://user:password@'),valid+'#fragment',valid.split('?')[0]])assert.throws(()=>privateClinicalSignedUrl(invalid,origin,bucket,record.object_path));
 assert.equal(clinicalFileError({code:'42501',message:'private token/path'}).includes('private'),false);
});
test('temporary files stay alive for the entire system picker then are removed once',()=>{
 let now=0,deleted=0;const jobs=[];const lease=createClinicalFileLease(()=>deleted++,{now:()=>now,schedule:(callback,delay)=>jobs.push({callback,delay}),graceMs:100});
 const finish=lease.hold();lease.release();now=10000;assert.equal(deleted,0);assert.equal(jobs.length,0);
 finish();finish();assert.equal(deleted,0);assert.equal(jobs.length,1);now+=200;jobs[0].callback();assert.equal(deleted,1);lease.release();assert.equal(deleted,1);assert.throws(()=>lease.hold(),{code:'clinical_file_missing'});
});
test('concurrent consumers prevent cache deletion until both have finished',()=>{
 let now=0,deleted=0;const jobs=[];const lease=createClinicalFileLease(()=>deleted++,{now:()=>now,schedule:cb=>jobs.push(cb),graceMs:1});const a=lease.hold(),b=lease.hold();lease.release();a();assert.equal(jobs.length,0);b();assert.equal(jobs.length,1);now=2;jobs[0]();assert.equal(deleted,1);
 let immediate=0;createClinicalFileLease(()=>immediate++).release();assert.equal(immediate,1);
});
