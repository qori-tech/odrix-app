export type NativeAccountFlow='recovery'|'email_change'|'invite'|'signup';
export const NATIVE_AUTH_BASE='negoapp://';
export const NATIVE_ACCOUNT_ROUTES={recovery:'restablecer-clave',email_change:'confirmar-correo',invite:'aceptar-invitacion',signup:'confirmar-cuenta'} as const;
export function nativeAccountRedirect(flow:NativeAccountFlow){return NATIVE_AUTH_BASE+NATIVE_ACCOUNT_ROUTES[flow];}
export type ParsedAccountLink={flow:NativeAccountFlow;invitationId?:string;grant:{kind:'code';code:string;flowId?:string}|{kind:'otp';tokenHash:string}|{kind:'invite_tokens';accessToken:string;refreshToken:string}|{kind:'status'}};
const uuid=/^[a-f\d]{8}-[a-f\d]{4}-[a-f\d]{4}-[a-f\d]{4}-[a-f\d]{12}$/i;
export function parseNativeAccountLink(value:string,expected:NativeAccountFlow):ParsedAccountLink{
 let url:URL;try{url=new URL(value);}catch{throw{code:'account_link_invalid'};}
 if(url.protocol!=='negoapp:'||url.hostname!==NATIVE_ACCOUNT_ROUTES[expected]||url.pathname||url.username||url.password||url.port)throw{code:'account_link_invalid'};
 const query=url.searchParams,hash=new URLSearchParams(url.hash.slice(1));
 for(const params of [query,hash])for(const key of ['code','token_hash','type','access_token','refresh_token','invitacion','sb_flow_id'])if(params.getAll(key).length>1)throw{code:'account_link_invalid'};
 if(query.has('error')||query.has('error_code')||hash.has('error')||hash.has('error_code'))throw{code:'account_link_invalid'};
 const invitationId=query.get('invitacion')??undefined;
 if(expected==='invite'&&(!invitationId||!uuid.test(invitationId)))throw{code:'account_link_invalid'};
 if(expected!=='invite'&&invitationId)throw{code:'account_link_invalid'};
 const code=query.get('code'),tokenHash=query.get('token_hash');
 const accessToken=hash.get('access_token'),refreshToken=hash.get('refresh_token');
 if(query.has('access_token')||query.has('refresh_token')||hash.has('code')||hash.has('token_hash'))throw{code:'account_link_invalid'};
 if([query.has('code'),query.has('token_hash'),hash.has('access_token')||hash.has('refresh_token')].filter(Boolean).length>1)throw{code:'account_link_invalid'};
 if(code){
  if(url.hash||code.length>4096||!code.trim()||query.has('type'))throw{code:'account_link_invalid'};
  const flowId=query.get('sb_flow_id')??undefined;if(flowId&&!/^[A-Za-z0-9_-]{8,64}$/.test(flowId))throw{code:'account_link_invalid'};
  return{flow:expected,invitationId,grant:{kind:'code',code,flowId}};
 }
 if(tokenHash){if(url.hash||tokenHash.length>4096||!tokenHash.trim()||query.get('type')!==expected)throw{code:'account_link_invalid'};return{flow:expected,invitationId,grant:{kind:'otp',tokenHash}};}
 if(accessToken||refreshToken){if(query.has('type')||query.has('sb_flow_id')||expected!=='invite'||hash.get('type')!=='invite'||!accessToken||!refreshToken||accessToken.length>16000||refreshToken.length>16000)throw{code:'account_link_invalid'};return{flow:expected,invitationId,grant:{kind:'invite_tokens',accessToken,refreshToken}};}
 if(url.hash||query.has('type')||query.has('code')||query.has('token_hash')||!['email_change','invite'].includes(expected))throw{code:'account_link_invalid'};
 return{flow:expected,invitationId,grant:{kind:'status'}};
}
