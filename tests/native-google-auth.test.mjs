import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { createClient } from '@supabase/supabase-js';
import { NATIVE_GOOGLE_CALLBACK, prepareNativeGoogleSignIn, nativeGoogleCallbackCode, createNativeGoogleCompletion } from '../src/lib/native-google-auth.ts';
import { authErrorMessage } from '../src/lib/auth-model.ts';
const config={url:'https://qa-project.supabase.co',publishableKey:'sb_publishable_fake'};
const enabled=async()=>new Response(JSON.stringify({external:{google:true}}));
const hash=async value=>createHash('sha256').update(value).digest('base64');
const verifier='dBjftJeZ4CVP-mB92K27uhbUJU1p1r_wW1gFWFOEjXk';
const authUrl=(method='s256',challenge='E9Melhoa2OwvFrEMTJguCHaoeK1t8URWbuGJSstw-cM')=>`${config.url}/auth/v1/authorize?provider=google&redirect_to=${encodeURIComponent(NATIVE_GOOGLE_CALLBACK)}&code_challenge_method=${method}&code_challenge=${challenge}`;
const oauth=url=>({signInWithOAuth:async()=>({data:{provider:'google',url},error:null})});
const response={data:{session:{user:{id:'user-qa'}},user:{id:'user-qa'}},error:null};
test('native callback is fixed and provider settings are checked before starting',async()=>{
 let called=false;
 await assert.rejects(prepareNativeGoogleSignIn({signInWithOAuth:async()=>{called=true;}},config,hash,async()=>new Response(JSON.stringify({external:{google:false}}))),{code:'google_provider_disabled'});
 assert.equal(called,false);
 let request; await prepareNativeGoogleSignIn({signInWithOAuth:async value=>{request=value;return oauth(authUrl()).signInWithOAuth();}},config,hash,enabled);
 assert.equal(request.options.redirectTo,NATIVE_GOOGLE_CALLBACK);assert.equal(request.options.skipBrowserRedirect,true);assert.deepEqual(request.options.queryParams,{prompt:'select_account'});
});
test('native fallback is upgraded to RFC7636 SHA256 before the browser receives the URL',async()=>{
 const url=new URL(await prepareNativeGoogleSignIn(oauth(authUrl('plain',verifier)),config,hash,enabled));
 assert.equal(url.searchParams.get('code_challenge_method'),'s256');assert.equal(url.searchParams.get('code_challenge'),'E9Melhoa2OwvFrEMTJguCHaoeK1t8URWbuGJSstw-cM');assert.equal(url.href.includes(verifier),false);
});
test('SDK generated PKCE stays S256 and verifier remains in storage rather than callback',async()=>{
 const store=new Map();const client=createClient(config.url,config.publishableKey,{auth:{flowType:'pkce',detectSessionInUrl:false,persistSession:true,autoRefreshToken:false,storage:{getItem:k=>store.get(k)??null,setItem:(k,v)=>store.set(k,v),removeItem:k=>store.delete(k)}}});
 const url=new URL(await prepareNativeGoogleSignIn(client.auth,config,hash,enabled));
 assert.equal(url.searchParams.get('code_challenge_method'),'s256');assert.equal(url.searchParams.get('redirect_to'),NATIVE_GOOGLE_CALLBACK);assert.ok([...store.keys()].some(key=>key.includes('code-verifier')));
});
test('unexpected auth destinations and missing challenges never open a browser',async()=>{
 for(const url of [authUrl().replace(config.url,'https://evil.invalid'),authUrl().replace('provider=google','provider=github'),authUrl().replace('acceso-google','another-route'),authUrl('plain','short'),authUrl('unknown'),authUrl('s256','short')])await assert.rejects(prepareNativeGoogleSignIn(oauth(url),config,hash,enabled),{code:'google_callback_invalid'});
});
test('callbacks reject foreign routes, implicit tokens, duplicate values and provider text',()=>{
 for(const url of ['https://evil.invalid/?code=one','negoapp://acceso-google.evil?code=one','negoapp://user@acceso-google?code=one','negoapp://acceso-google/path?code=one','negoapp://acceso-google?code=one#tokens','negoapp://acceso-google?code=one&code=two','negoapp://acceso-google?access_token=secret','negoapp://acceso-google?code=one&refresh_token=secret','negoapp://acceso-google?code=one&sb_flow_id=one&sb_flow_id=two'])assert.throws(()=>nativeGoogleCallbackCode(url),{code:'google_callback_invalid'});
 assert.throws(()=>nativeGoogleCallbackCode('negoapp://acceso-google?error=access_denied&error_description=private'),{code:'google_auth_cancelled'});
 assert.deepEqual(nativeGoogleCallbackCode('negoapp://acceso-google?code=one'),{code:'one',flowId:null});
 assert.doesNotMatch(authErrorMessage({code:'google_auth_cancelled',message:'private'}),/private/);
});
test('warm browser result and callback route exchange their shared code once',async()=>{
 let calls=0,release;const wait=new Promise(r=>{release=r;});const complete=createNativeGoogleCompletion({exchangeCodeForSession:async()=>{calls++;await wait;return response;}});
 const first=complete('negoapp://acceso-google?code=qa');const second=complete('negoapp://acceso-google?code=qa');
 await assert.rejects(complete('negoapp://acceso-google?code=other'),{code:'google_auth_in_progress'});release();await Promise.all([first,second]);await complete('negoapp://acceso-google?code=qa');assert.equal(calls,1);
});
test('cold callback forwards a valid PKCE flow ID and failed exchanges can be retried',async()=>{
 let request,calls=0;const complete=createNativeGoogleCompletion({exchangeCodeForSession:async(...args)=>{request=args;if(++calls===1)return{data:{session:null,user:null},error:{code:'bad_code_verifier'}};return response;}});
 const url='negoapp://acceso-google?code=qa&sb_flow_id=flow_123456';await assert.rejects(complete(url),{code:'bad_code_verifier'});await complete(url);assert.deepEqual(request,['qa',{flowId:'flow_123456'}]);assert.equal(calls,2);
});
test('no session or mismatched user cannot count as successful completion',async()=>{
 for(const data of [{session:null,user:null},{session:{user:{id:'one'}},user:{id:'two'}}])await assert.rejects(createNativeGoogleCompletion({exchangeCodeForSession:async()=>({data,error:null})})('negoapp://acceso-google?code=qa'),{code:'google_native_session_missing'});
});
