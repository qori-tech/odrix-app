import test from 'node:test';
import assert from 'node:assert/strict';
import { resendSignupConfirmation } from '../src/lib/signup-confirmation.ts';
import { authErrorMessage } from '../src/lib/auth-model.ts';

test('resend normalizes email and pins confirmation to the application origin',async()=>{
  let sent;
  await resendSignupConfirmation({resend:async value=>{sent=value;return{error:null};}},' QA@Example.com ','http://localhost:8081');
  assert.deepEqual(sent,{type:'signup',email:'qa@example.com',options:{emailRedirectTo:'http://localhost:8081/'}});
});
test('invalid email or redirect cannot send and delivery errors propagate',async()=>{
  let calls=0;const auth={resend:async()=>{calls++;return{error:null};}};
  for(const origin of ['javascript:alert(1)','https://user:secret@example.com','https://example.com/?next=evil','https://example.com/another'])await assert.rejects(resendSignupConfirmation(auth,'qa@example.com',origin));
  await assert.rejects(resendSignupConfirmation(auth,'invalid','https://example.com'),{code:'email_address_invalid'});
  assert.equal(calls,0);
  const failure={code:'over_email_send_rate_limit'};
  await assert.rejects(resendSignupConfirmation({resend:async()=>({error:failure})},'qa@example.com','https://example.com'),value=>value===failure);
});
test('SMTP restrictions and delivery quotas have actionable messages without raw details',()=>{
  assert.match(authErrorMessage({code:'email_address_not_authorized',message:'secret'}),/SMTP/);
  assert.match(authErrorMessage({code:'over_email_send_rate_limit',status:429}),/correos/);
  assert.doesNotMatch(authErrorMessage({code:'email_address_not_authorized',message:'secret'}),/secret/);
});
