import assert from 'node:assert/strict';
import test from 'node:test';
import {validatePhoto,photoPayload,photoError,MAX_PHOTO_BYTES} from '../src/lib/session-photo-model.ts';
import {transferSessionPhoto} from '../src/lib/session-photo-transfer.ts';
const photo={name:'foto.png',mime:'image/png',size:4,url:'blob:local-fixture',requestKey:'photo-request-001'};
test('accepts only supported raster image types and bounded nonempty files',()=>{
  for(const mime of ['image/jpeg','image/png','image/webp'])assert.equal(validatePhoto({...photo,mime}),'');
  for(const mime of ['image/svg+xml','application/pdf','text/html'])assert.ok(validatePhoto({...photo,mime}));
  for(const size of [0,-1,1.5,MAX_PHOTO_BYTES+1])assert.ok(validatePhoto({...photo,size}));
  assert.equal(validatePhoto({...photo,size:MAX_PHOTO_BYTES}),'');
});
test('rejects remote input and empty or overlong names',()=>{
  assert.ok(validatePhoto({...photo,url:'https://example.invalid/photo.png'}));assert.ok(validatePhoto({...photo,name:' '}));assert.ok(validatePhoto({...photo,name:'a'.repeat(256)}));
});
test('metadata cannot set Storage path, author or ready state',()=>{
  const payload=photoPayload('clinic-a','patient-a','session-a',{...photo,created_by:'spoofed',object_path:'other/path',state:'ready'});
  assert.equal(payload.p_session_id,'session-a');assert.equal(payload.p_request_key,photo.requestKey);
  for(const key of ['p_created_by','p_object_path','p_state'])assert.equal(Object.hasOwn(payload,key),false);
});
test('safe errors distinguish permission, missing upload and migration without diagnostics',()=>{
  assert.match(photoError({code:'42501'}),/permiso/);assert.match(photoError({code:'22023'}),/no está completa/);assert.match(photoError({code:'PGRST202'}),/migración/);assert.doesNotMatch(photoError({message:'private path'}),/private/);
});
function operations(overrides={}){const calls=[];const pending={id:'photo-a',state:'pending'};return{calls,api:{reserve:async()=>{calls.push('reserve');return pending;},read:async()=>{calls.push('read');return new ArrayBuffer(4);},upload:async()=>{calls.push('upload');return{error:null};},finalize:async()=>{calls.push('finalize');return{...pending,state:'ready'};},...overrides}};}
test('upload order reserves, reads, uploads, then verifies finalization',async()=>{
  const{api,calls}=operations();assert.equal((await transferSessionPhoto(photo,api)).state,'ready');assert.deepEqual(calls,['reserve','read','upload','finalize']);
});
test('retry of a finalized reservation does not read or reupload the file',async()=>{
  const{api,calls}=operations({reserve:async()=>({id:'photo-a',state:'ready'})});assert.equal((await transferSessionPhoto(photo,api)).state,'ready');assert.deepEqual(calls,[]);
});
test('lost upload response recovers only when server finalization confirms the object',async()=>{
  const uploadError=new Error('Lost response');const{api}=operations({upload:async()=>({error:uploadError})});assert.equal((await transferSessionPhoto(photo,api)).state,'ready');
});
test('missing object after failed upload propagates failure instead of marking success',async()=>{
  const uploadError=new Error('Upload failed');const{api}=operations({upload:async()=>({error:uploadError}),finalize:async()=>{throw new Error('No matching object');}});await assert.rejects(transferSessionPhoto(photo,api),error=>error===uploadError);
});
test('size mismatch does not send bytes to Storage',async()=>{
  const{api,calls}=operations({read:async()=>new ArrayBuffer(2)});await assert.rejects(transferSessionPhoto(photo,api),/tamaño/);assert.deepEqual(calls,['reserve']);
});
