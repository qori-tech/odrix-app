import * as Crypto from 'expo-crypto';
import { upgradeNativePkceRequest } from './native-pkce-request';
export function createAuthFetch(project:string):typeof fetch{
 if(!globalThis.crypto)Object.defineProperty(globalThis,'crypto',{value:{},configurable:true});
 if(typeof globalThis.crypto.getRandomValues!=='function')Object.defineProperty(globalThis.crypto,'getRandomValues',{value:Crypto.getRandomValues,configurable:true});
 return async(input,init)=>{
  const url=typeof input==='string'?input:input instanceof URL?input.href:input.url;
  const options=await upgradeNativePkceRequest(url,init,project,value=>Crypto.digestStringAsync(Crypto.CryptoDigestAlgorithm.SHA256,value,{encoding:Crypto.CryptoEncoding.BASE64}));
  return fetch(input,options);
 };
}
