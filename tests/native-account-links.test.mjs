import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { parseNativeAccountLink, nativeAccountRedirect, NATIVE_AUTH_BASE } from '../src/lib/native-account-link-model.ts';
import { createNativeAccountLinkCompletion } from '../src/lib/native-account-link-completion.ts';
import { upgradeNativePkceRequest } from '../src/lib/native-pkce-request.ts';
import { recoveryRedirect } from '../src/lib/password-model.ts';
import { emailChangeRedirect } from '../src/lib/email-change.ts';
import { handleTeamInvite } from '../supabase/functions/_shared/invite-handler.ts';

const invitationId='11111111-1111-4111-8111-111111111111';
const invite=`negoapp://aceptar-invitacion?invitacion=${invitationId}`;
function fixture(initial=null, overrides={}) {
  let session=initial ? {user:{id:initial},access_token:initial,refresh_token:'refresh'} : null;
  const calls=[];
  const auth={
    getSession:async()=>({data:{session},error:null}),
    getUser:async(token)=>({data:{user:{id:token??session?.user.id}},error:null}),
    exchangeCodeForSession:async(code)=>{calls.push(['code',code]);session={user:{id:'recipient'}};return{data:{session,user:session.user,redirectType:'recovery'},error:null};},
    verifyOtp:async(options)=>{calls.push(['otp',options]);session={user:{id:'recipient'}};return{data:{session,user:session.user},error:null};},
    setSession:async(tokens)=>{calls.push(['session',tokens]);session={...tokens,user:{id:tokens.access_token}};return{data:{session},error:null};},
    ...overrides,
  };
  return{auth,calls,complete:createNativeAccountLinkCompletion(auth)};
}
test('mobile destinations are fixed and web callbacks retain their paths',()=>{
  assert.equal(recoveryRedirect(NATIVE_AUTH_BASE),'negoapp://restablecer-clave');
  assert.equal(emailChangeRedirect(NATIVE_AUTH_BASE),'negoapp://confirmar-correo');
  assert.equal(recoveryRedirect('http://localhost:8081'),'http://localhost:8081/restablecer-clave');
  assert.equal(emailChangeRedirect('https://clinic.example'),'https://clinic.example/confirmar-correo');
  for(const flow of ['signup','recovery','email_change'])assert.equal(parseNativeAccountLink(nativeAccountRedirect(flow)+'?code=one',flow).grant.code,'one');
});
test('malformed, mixed and foreign callbacks fail before Auth is called',()=>{
  for(const url of ['https://evil.invalid/?code=x','negoapp://restablecer-clave.evil?code=x','negoapp://user@restablecer-clave?code=x','negoapp://restablecer-clave/path?code=x','negoapp://restablecer-clave?code=x&code=y','negoapp://restablecer-clave?code=x&token_hash=','negoapp://restablecer-clave?code=x#access_token=secret','negoapp://restablecer-clave?access_token=secret','negoapp://restablecer-clave?token_hash=x&type=invite','negoapp://restablecer-clave?error=bad&error_description=secret'])assert.throws(()=>parseNativeAccountLink(url,'recovery'),{code:'account_link_invalid'});
  assert.throws(()=>parseNativeAccountLink('negoapp://aceptar-invitacion?token_hash=x&type=invite','invite'),{code:'account_link_invalid'});
  assert.throws(()=>parseNativeAccountLink(invite+'&token_hash=#access_token=x&refresh_token=y&type=invite','invite'),{code:'account_link_invalid'});
});
test('simultaneous cold/warm callbacks consume a code once and reject another pending code',async()=>{
  let release;const wait=new Promise(resolve=>{release=resolve;});
  const f=fixture(null,{getSession:async()=>{await wait;return{data:{session:{user:{id:'recipient'}}},error:null};}});
  const url='negoapp://restablecer-clave?code=one';
  const a=f.complete(url,'recovery'),b=f.complete(url,'recovery');
  await assert.rejects(f.complete(url.replace('one','two'),'recovery'),{code:'account_link_busy'});
  release();await Promise.all([a,b]);await f.complete(url,'recovery');
  assert.equal(f.calls.filter(c=>c[0]==='code').length,1);
});
test('recovery requires a recovery PKCE verifier, not a query type or regular login code',async()=>{
  const f=fixture(null,{exchangeCodeForSession:async()=>({data:{session:{user:{id:'recipient'}},redirectType:null},error:null})});
  await assert.rejects(f.complete('negoapp://restablecer-clave?code=login','recovery'),{code:'account_link_invalid'});
  const valid=fixture();assert.equal((await valid.complete('negoapp://restablecer-clave?code=reset','recovery')).flow,'recovery');
});
test('OTP uses the fixed operation type and failures permit retry without logging credentials',async()=>{
  let attempts=0;const f=fixture(null,{verifyOtp:async()=>{if(++attempts===1)return{error:{code:'otp_expired'}};return{data:{},error:null};}});
  const url='negoapp://confirmar-correo?token_hash=one&type=email_change';
  await assert.rejects(f.complete(url,'email_change'),{code:'otp_expired'});
  assert.equal((await f.complete(url,'email_change')).userId,null);
  const recovery=fixture();await recovery.complete('negoapp://restablecer-clave?token_hash=reset&type=recovery','recovery');
  assert.deepEqual(recovery.calls[0],['otp',{token_hash:'reset',type:'recovery'}]);
});
test('an invitation does not consume an OTP or replace another active account',async()=>{
  const f=fixture('owner');
  await assert.rejects(f.complete(invite+'&token_hash=one&type=invite','invite'),{code:'account_link_account_choice'});
  assert.equal(f.calls.length,0);
  await assert.rejects(f.complete(invite+'#access_token=recipient&refresh_token=refresh&type=invite','invite'),{code:'account_link_account_choice'});
  assert.equal(f.calls.length,0);
});
test('default invite fragment verifies the user before installing the session and preserves the invitation ID',async()=>{
  const f=fixture();const result=await f.complete(invite+'#access_token=recipient&refresh_token=refresh&type=invite','invite');
  assert.equal(result.userId,'recipient');assert.equal(result.invitationId,invitationId);
  assert.equal(f.calls[0][0],'session');
  const status=fixture();assert.equal((await status.complete(invite,'invite')).userId,null);
});
test('native PKCE JSON is upgraded with RFC7636 S256 only for this project Auth',async()=>{
  const project='https://qa.supabase.co';
  const verifier='dBjftJeZ4CVP-mB92K27uhbUJU1p1r_wW1gFWFOEjXk';
  const init={method:'POST',body:JSON.stringify({email:'qa@example.invalid',code_challenge:verifier,code_challenge_method:'plain'})};
  const digest=async value=>createHash('sha256').update(value).digest('base64');
  const updated=await upgradeNativePkceRequest(project+'/auth/v1/recover',init,project,digest);
  assert.equal(JSON.parse(updated.body).code_challenge,'E9Melhoa2OwvFrEMTJguCHaoeK1t8URWbuGJSstw-cM');
  assert.equal(JSON.parse(updated.body).code_challenge_method,'s256');
  assert.equal(JSON.parse(updated.body).email,'qa@example.invalid');
  assert.equal(JSON.parse(init.body).code_challenge_method,'plain');
  for(const url of ['https://foreign.invalid/auth/v1/recover',project+'/rest/v1/patients',project+'/auth/v1/token'])assert.equal(await upgradeNativePkceRequest(url,init,project,digest),init);
});
test('invitation email metadata receives the server-created ID; no client redirect overrides',async()=>{
  let args;const origin='http://localhost:8081';
  const response=await handleTeamInvite(new Request(origin,{method:'POST',headers:{Authorization:'Bearer fake',Origin:origin},body:JSON.stringify({redirectTo:'https://evil.invalid'})}),origin,{
    verify:async()=>true,
    prepare:async()=>({data:{id:invitationId,email:'qa@example.invalid',name:'QA',delivery:'sending',should_send:true,dispatched_at:'lease'},error:null}),
    send:async(...value)=>{args=value;return{error:null};},finish:async()=>({error:null}),
  });
  assert.equal(response.status,200);assert.equal(args[3],invitationId);
  assert.equal(args[1],origin+'/aceptar-invitacion?invitacion='+invitationId);
});

test('email confirmation refreshes the active identity without adopting another account code',async()=>{
 const f=fixture('owner');
 const result=await f.complete('negoapp://confirmar-correo?code=another-account','email_change');
 assert.equal(result.userId,'owner');assert.equal(f.calls.length,0);
 await assert.rejects(f.complete('negoapp://confirmar-correo?token_hash=one&type=email_change','email_change'),{code:'account_link_account_choice'});
 assert.equal(f.calls.length,0);
});
