import test from 'node:test';
import assert from 'node:assert/strict';
import {handleTeamInvite} from '../supabase/functions/_shared/invite-handler.ts';
import {invitationError,teamInvitationOutcome} from '../src/lib/team-invitation-model.ts';
test('form closes only for sent emails; existing accounts require explicit linking, not a send error',()=>{
 assert.equal(teamInvitationOutcome('sent').action,'close');
 const existing=teamInvitationOutcome('existing_account');
 assert.equal(existing.action,'link');assert.match(existing.message,/Confirma Vincular cuenta/);assert.match(existing.message,/contraseña no cambia/);
 assert.equal(teamInvitationOutcome('failed').action,'retry');assert.equal(teamInvitationOutcome('sending').action,'retry');
});
test('deployment errors identify missing function, web origin and migration without exposing diagnostics',()=>{
 assert.match(invitationError({code:'NOT_FOUND'}),/desplegar.*invite-team-member/);
 assert.match(invitationError({code:'configuration_required'}),/APP_WEB_URL/);
 assert.match(invitationError({code:'function_unreachable'}),/desplegada/);
 assert.match(invitationError({code:'PGRST202'}),/025/);
 assert.equal(invitationError({code:'UNKNOWN',message:'private diagnostic'}).includes('private diagnostic'),false);
});
const origin='http://localhost:8081';
function fixture(overrides={}) {
 const calls=[];
 const deps={verify:async()=>true,prepare:async()=>({data:{id:'invitation',email:'qa@example.invalid',name:'QA',should_send:true,delivery:'sending',dispatched_at:'lease'},error:null}),send:async(email,url)=>{calls.push(['send',email,url]);return {error:null};},finish:async(...args)=>{calls.push(['finish',...args]);return {error:null};},...overrides};
 return {deps,calls};
}
const request=(body={},headers={})=>new Request(origin,{method:'POST',headers:{Authorization:'Bearer qa',Origin:origin,...headers},body:JSON.stringify(body)});
test('rejects anonymous or invalid sessions before sending or preparing',async()=>{
 for(const headers of [{Authorization:''},{Authorization:'Bearer invalid'}]){
  let prepared=false;const {deps,calls}=fixture({verify:async()=>false,prepare:async()=>{prepared=true;throw Error();}});
  assert.equal((await handleTeamInvite(request({},headers),origin,deps)).status,401);assert.equal(prepared,false);assert.equal(calls.length,0);
 }
});
test('requires configured safe origin and denies foreign browser origins',async()=>{
 const {deps,calls}=fixture();
 assert.equal((await handleTeamInvite(request(),'',deps)).status,503);
 assert.equal((await handleTeamInvite(request(),'http://external.invalid',deps)).status,503);
 assert.equal((await handleTeamInvite(request({}, {Origin:'https://foreign.invalid'}),origin,deps)).status,403);assert.equal(calls.length,0);
});
test('owner or role failure never sends an invitation',async()=>{
 const {deps,calls}=fixture({prepare:async()=>({data:null,error:{code:'42501'}})});
 assert.equal((await handleTeamInvite(request(),origin,deps)).status,403);assert.equal(calls.length,0);
});
test('completed/inflight request does not send another email',async()=>{
 const {deps,calls}=fixture({prepare:async()=>({data:{id:'i',delivery:'sent',should_send:false},error:null})});
 assert.deepEqual(await (await handleTeamInvite(request(),origin,deps)).json(),{id:'i',delivery:'sent'});assert.equal(calls.length,0);
});
test('sends fixed callback with invitation ID and records delivery lease',async()=>{
 const {deps,calls}=fixture();const result=await handleTeamInvite(request({redirectTo:'https://foreign.invalid'}),origin,deps);
 assert.equal(result.status,200);assert.equal((await result.json()).delivery,'sent');
 assert.equal(calls[0][2],origin+'/aceptar-invitacion?invitacion=invitation');assert.deepEqual(calls[1],['finish','invitation','lease','sent']);
});
test('existing accounts and SMTP failures do not report successful delivery',async()=>{
 for(const [code,expected] of [['email_exists','existing_account'],['user_already_exists','existing_account'],['smtp_failure','failed']]){
  const {deps}=fixture({send:async()=>({error:{code}})});assert.equal((await (await handleTeamInvite(request(),origin,deps)).json()).delivery,expected);
 }
});
test('uncertain delivery persistence is retryable and never leaks diagnostics',async()=>{
 const {deps}=fixture({finish:async()=>({error:{code:'private diagnostic'}})});
 const response=await handleTeamInvite(request(),origin,deps);assert.equal(response.status,503);assert.equal((await response.text()).includes('private diagnostic'),false);
});
test('rejects malformed and oversized bodies before owner RPC',async()=>{
 let prepared=false;const {deps}=fixture({prepare:async()=>{prepared=true;throw Error();}});
 assert.equal((await handleTeamInvite(request([]),origin,deps)).status,400);
 assert.equal((await handleTeamInvite(request({text:'x'.repeat(8001)}),origin,deps)).status,413);assert.equal(prepared,false);
});
