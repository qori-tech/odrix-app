import type { SupabaseClient } from '@supabase/supabase-js';
import { parseNativeAccountLink, type NativeAccountFlow } from './native-account-link-model.ts';
type Auth=Pick<SupabaseClient['auth'],'getSession'|'getUser'|'verifyOtp'|'exchangeCodeForSession'|'setSession'>;
export type AccountLinkResult={flow:NativeAccountFlow;userId:string|null;invitationId?:string};
export function createNativeAccountLinkCompletion(auth:Auth){
 let pending:{url:string;promise:Promise<AccountLinkResult>}|undefined;
 let last:{url:string;result:AccountLinkResult}|undefined;
 return async(url:string,expected:NativeAccountFlow):Promise<AccountLinkResult>=>{
  const parsed=parseNativeAccountLink(url,expected);
  if(pending){if(pending.url===url)return pending.promise;throw{code:'account_link_busy'};}
  const work=async():Promise<AccountLinkResult>=>{
   const previous=await auth.getSession();if(previous.error)throw previous.error;const current=previous.data.session;
   if(last?.url===url&&last.result.userId===current?.user.id)return last.result;
   const grant=parsed.grant;
   if(current&&['invite','signup'].includes(expected)&&['code','otp'].includes(grant.kind))throw{code:'account_link_account_choice'};
   if(current&&expected==='email_change'&&grant.kind==='otp')throw{code:'account_link_account_choice'};
   // The default email confirmation endpoint already applies the change before
   // redirecting. Refresh the signed-in identity instead of replacing its session
   // with a code that might belong to another account. The UI checks new_email.
   if(grant.kind==='code'&&!(expected==='email_change'&&current)){
    const{data,error}=await auth.exchangeCodeForSession(grant.code,grant.flowId?{flowId:grant.flowId}:undefined);if(error)throw error;
    if(expected==='recovery'&&(data as typeof data & {redirectType?:string|null}).redirectType!=='recovery')throw{code:'account_link_invalid'};
    if(expected!=='recovery'&&(data as typeof data & {redirectType?:string|null}).redirectType==='recovery')throw{code:'account_link_invalid'};
   }else if(grant.kind==='otp'){
    const{error}=await auth.verifyOtp({token_hash:grant.tokenHash,type:expected});if(error)throw error;
   }else if(grant.kind==='invite_tokens'){
    const verified=await auth.getUser(grant.accessToken);if(verified.error)throw verified.error;
    if(!verified.data.user||verified.data.user.is_anonymous)throw{code:'account_link_invalid'};
    if(current&&current.user.id!==verified.data.user.id)throw{code:'account_link_account_choice'};
    const{error}=await auth.setSession({access_token:grant.accessToken,refresh_token:grant.refreshToken});if(error)throw error;
   }
   const local=await auth.getSession();if(local.error)throw local.error;
   if(!local.data.session){if(expected==='email_change'||(expected==='invite'&&grant.kind==='status'))return{flow:expected,userId:null,invitationId:parsed.invitationId};throw{code:'session_not_found'};}
   const verified=await auth.getUser();if(verified.error)throw verified.error;
   if(!verified.data.user||verified.data.user.is_anonymous||verified.data.user.id!==local.data.session.user.id)throw{code:'session_not_found'};
   if(expected==='email_change'&&current&&verified.data.user.id!==current.user.id){
    const restored=await auth.setSession({access_token:current.access_token,refresh_token:current.refresh_token});
    if(restored.error)throw restored.error;throw{code:'account_link_account_choice'};
   }
   return{flow:expected,userId:verified.data.user.id,invitationId:parsed.invitationId};
  };
  const promise=work();pending={url,promise};
  try{const result=await promise;last={url,result};return result;}finally{if(pending?.promise===promise)pending=undefined;}
 };
}
