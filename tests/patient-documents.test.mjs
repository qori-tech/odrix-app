import test from 'node:test';import assert from 'node:assert/strict';
import {DOCUMENT_MIMES,DOCUMENT_CATEGORIES,validateDocument,documentPayload,documentMatches,documentError} from '../src/lib/patient-document-model.ts';
import {transferDocument} from '../src/lib/document-transfer.ts';
const file={name:' qa.pdf ',mime:'application/pdf',size:4,url:'blob:fixture',requestKey:'qa-document-key',category:'Radiografía',date:'2026-12-02',planId:'',note:' QA '};
const row={id:'document-id',original_name:'qa.pdf',mime:file.mime,file_size:4,category:file.category,date:file.date,plan_id:null,note:'QA',state:'pending'};
test('supports PDF/images and documented categories with exact size boundaries',()=>{
 for(const mime of DOCUMENT_MIMES)for(const category of DOCUMENT_CATEGORIES)assert.equal(validateDocument({...file,mime,category,size:20*1024*1024}),'');
 for(const size of [0,-1,1.5,20*1024*1024+1])assert.ok(validateDocument({...file,size}));
});
test('rejects executable formats, external sources and invalid metadata',()=>{
 for(const change of [{mime:'text/html'},{mime:'image/svg+xml'},{url:'https://example.invalid/a.pdf'},{name:' '},{name:'x'.repeat(256)},{note:'x'.repeat(4001)},{date:'2026-02-29'},{date:'0000-01-01'},{category:'unknown'}])assert.ok(validateDocument({...file,...change}));
});
test('payload preserves patient, optional plan and retry key but excludes client paths or authors',()=>{
 const payload=documentPayload('clinic','patient',{...file,created_by:'spoof',object_path:'spoof',state:'ready'});
 assert.deepEqual(payload,{p_clinic_id:'clinic',p_patient_id:'patient',p_plan_id:null,p_name:'qa.pdf',p_mime:'application/pdf',p_size:4,p_category:'Radiografía',p_date:'2026-12-02',p_note:'QA',p_request_key:'qa-document-key'});
 assert.equal(documentPayload('clinic','patient',{...file,planId:'plan'}).p_plan_id,'plan');
});
test('a recovered reservation must match the original file and frozen metadata',()=>{
 assert.equal(documentMatches(row,file),true);
 for(const change of [{category:'Otro'},{mime:'image/png'},{plan_id:'other-plan'},{file_size:5},{note:'other'},{date:'2026-12-03'},{original_name:'other.pdf'}])assert.equal(documentMatches({...row,...change},file),false);
});
test('denied access, missing migration and wrong-parent errors do not expose server diagnostics',()=>{
 for(const code of ['42501','23503','22023','PGRST202','42P01','XX000'])assert.equal(documentError({code,message:'secret diagnostics'}).includes('secret'),false);
 assert.match(documentError({code:'23503'}),/tratamiento/);
});
test('transfer reserves before bytes and confirms the actual server result',async()=>{
 const calls=[];const result=await transferDocument(file,{reserve:async()=>{calls.push('reserve');return row;},read:async()=>{calls.push('read');return new ArrayBuffer(4);},upload:async(r,bytes)=>{assert.equal(r.id,row.id);assert.equal(bytes.byteLength,4);calls.push('upload');return {error:null};},finalize:async()=>{calls.push('finalize');return {...row,state:'ready'};}});
 assert.deepEqual(calls,['reserve','read','upload','finalize']);assert.equal(result.state,'ready');
});
test('ready reservation does not read bytes or overwrite an existing document',async()=>{
 const unexpected=async()=>assert.fail('unexpected file transfer');assert.equal((await transferDocument(file,{reserve:async()=>({...row,state:'ready'}),read:unexpected,upload:unexpected,finalize:unexpected})).state,'ready');
});
test('lost upload response is recovered only if finalization proves the file exists',async()=>{
 const result=await transferDocument(file,{reserve:async()=>row,read:async()=>new ArrayBuffer(4),upload:async()=>({error:new Error('lost response')}),finalize:async()=>({...row,state:'ready'})});assert.equal(result.state,'ready');
});
test('missing binary after a failed upload stays a failure',async()=>{
 const failure=new Error('upload failed');await assert.rejects(transferDocument(file,{reserve:async()=>row,read:async()=>new ArrayBuffer(4),upload:async()=>({error:failure}),finalize:async()=>{throw new Error('missing');}}),error=>error===failure);
});
test('changed file size is rejected before upload or finalization',async()=>{
 await assert.rejects(transferDocument(file,{reserve:async()=>row,read:async()=>new ArrayBuffer(3),upload:async()=>assert.fail('upload'),finalize:async()=>assert.fail('finalize')}),/tamaño/);
});
