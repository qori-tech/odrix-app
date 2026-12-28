import Constants from 'expo-constants';
import { createNativeAccountLinkCompletion } from './native-account-link-completion';
import type { NativeAccountFlow } from './native-account-link-model';
import { getSupabase } from './supabase';
let complete:ReturnType<typeof createNativeAccountLinkCompletion>|undefined;
export function requireNativeAccountBuild(){if(Constants.appOwnership==='expo')throw{code:'account_link_build_required'};}
export function completeNativeAccountLink(url:string,flow:NativeAccountFlow){requireNativeAccountBuild();complete??=createNativeAccountLinkCompletion(getSupabase().auth);return complete(url,flow);}
