import test from 'node:test';
import assert from 'node:assert/strict';
import {isImplicitInvitationCallback} from '../src/lib/invitation-callback.ts';
test('default invite email callback is supported only on dedicated route',()=>{
 const hash='#type=invite&access_token=qa-token&refresh_token=qa-refresh';
 assert.equal(isImplicitInvitationCallback('http://localhost:8081/aceptar-invitacion?invitacion=qa'+hash),true);
 for(const path of ['/','/dashboard','/acceso-google','/restablecer-clave'])assert.equal(isImplicitInvitationCallback('http://localhost:8081'+path+hash),false);
});
test('PKCE and custom hash-verification callbacks keep their original flow',()=>{
 for(const url of ['invalid','http://localhost:8081/aceptar-invitacion?token_hash=qa&type=invite','http://localhost:8081/aceptar-invitacion?code=qa','http://localhost:8081/aceptar-invitacion#type=recovery&access_token=qa&refresh_token=qa','http://localhost:8081/aceptar-invitacion#type=invite&access_token=qa'])assert.equal(isImplicitInvitationCallback(url),false);
});
