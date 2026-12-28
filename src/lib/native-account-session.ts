import type { NativeAccountFlow } from './native-account-link-model';
import type { AccountLinkResult } from './native-account-link-completion';
export async function completeNativeAccountLink(_url:string,_flow:NativeAccountFlow):Promise<AccountLinkResult>{throw{code:'account_link_invalid'};}
export function requireNativeAccountBuild():void{}
