/** Upgrade only Supabase Auth JSON payloads; leave all other requests intact. */
export async function upgradeNativePkceRequest(input:string,init:RequestInit|undefined,project:string,digest:(value:string)=>Promise<string>):Promise<RequestInit|undefined>{
 const url=new URL(input);if(url.origin!==new URL(project).origin||!/^\/auth\/v1\/(recover|signup|user|otp|resend)$/.test(url.pathname)||typeof init?.body!=='string')return init;
 let body:Record<string,unknown>;try{body=JSON.parse(init.body);}catch{return init;}
 if(!body||Array.isArray(body)||body.code_challenge_method!=='plain')return init;
 if(typeof body.code_challenge!=='string'||!/^[A-Za-z0-9._~-]{43,128}$/.test(body.code_challenge))throw{code:'account_link_invalid'};
 const challenge=(await digest(body.code_challenge)).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,'');
 if(!/^[A-Za-z0-9_-]{43}$/.test(challenge))throw{code:'account_link_invalid'};
 return{...init,body:JSON.stringify({...body,code_challenge:challenge,code_challenge_method:'s256'})};
}
