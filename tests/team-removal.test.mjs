import test from 'node:test';
import assert from 'node:assert/strict';
import {canRemoveClinicMember,teamRemovalPayload,teamRemovalError} from '../src/lib/team-removal-model.ts';
import {teamMemberFromRow} from '../src/lib/team-directory-model.ts';
const member={id:'member',isOwner:false,membershipCreatedAt:'2026-12-05T10:00:00.123456Z',accessRevision:2};
test('only owner can remove another member; ordinary team managers and owner/self targets are excluded',()=>{
 assert.equal(canRemoveClinicMember(true,'owner',member),true);
 assert.equal(canRemoveClinicMember(false,'manager',member),false);
 assert.equal(canRemoveClinicMember(true,'member',member),false);
 assert.equal(canRemoveClinicMember(true,'owner',{...member,isOwner:true}),false);
 assert.equal(canRemoveClinicMember(true,undefined,member),false);
});
test('removal uses the membership timestamp at database precision and access revision',()=>{
 assert.deepEqual(teamRemovalPayload('clinic',member),{p_clinic_id:'clinic',p_user_id:'member',p_membership_created_at:member.membershipCreatedAt,p_expected_access_revision:2});
 assert.throws(()=>teamRemovalPayload('clinic',{...member,membershipCreatedAt:undefined}),/026/);
 assert.throws(()=>teamRemovalPayload('clinic',{...member,accessRevision:0}),/026/);
});
test('directory mapping preserves the membership identity for stale-removal protection',()=>{
 const row=teamMemberFromRow({user_id:'member',name:'Miembro QA',specialty:'Recepción',availability:'ausente',can_attend:false,revision:1,membership_created_at:member.membershipCreatedAt,access_revision:2});
 assert.equal(row.membershipCreatedAt,member.membershipCreatedAt);assert.equal(row.accessRevision,2);
});
test('errors explain access, stale membership and deployment without raw diagnostics',()=>{
 for(const code of ['42501','40001','PGRST202','XX000'])assert.equal(teamRemovalError({code,message:'private diagnostic'}).includes('private diagnostic'),false);
 assert.match(teamRemovalError({code:'42501'}),/propietario/);assert.match(teamRemovalError({code:'40001'}),/cambió/);assert.match(teamRemovalError({code:'PGRST202'}),/026/);
});
