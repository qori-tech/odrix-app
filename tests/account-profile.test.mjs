import test from 'node:test';import assert from 'node:assert/strict';
import {accountFromRow,validateAccountData,accountPayload,accountError} from '../src/lib/account-profile-model.ts';
import {accountPhotoForMember} from '../src/components/account-model.ts';
test('team avatar follows account ID and never shares a personal photo with another member',()=>{
 const own={memberId:'ana',photo:'blob:ana'};
 assert.equal(accountPhotoForMember(own,'ana'),'blob:ana');
 assert.equal(accountPhotoForMember(own,'juan'),undefined);
 assert.equal(accountPhotoForMember({memberId:'juan',photo:'blob:juan'},'ana'),undefined);
 assert.equal(accountPhotoForMember({memberId:'ana'},'ana'),undefined);
 assert.equal(accountPhotoForMember({memberId:'',photo:'blob:stale'},''),undefined);
});
const profile={memberId:'user',name:' Ana  Pérez ',email:'auth@example.invalid',phone:'+58 412 1234567',theme:'system',notifications:{citas:true,agenda:false,pacientes:false,equipo:true}};
test('account mapping uses stored identity and private photo preview',()=>{const p=accountFromRow({id:'actual',full_name:'Ana Pérez',email:'actual@example.invalid',phone:'',account_theme:'dark',account_notifications:profile.notifications,avatar_path:'private/path.png',account_revision:4},'blob:preview');assert.equal(p.memberId,'actual');assert.equal(p.name,'Ana Pérez');assert.equal(p.email,'actual@example.invalid');assert.equal(p.photo,'blob:preview');assert.equal(p.theme,'dark');assert.notEqual(p.notifications,profile.notifications);});
test('account fields respect name and contact bounds',()=>{assert.equal(validateAccountData(profile),'');for(const patch of [{name:'ab'},{name:'x'.repeat(161)},{phone:'123'},{phone:'letters'},{phone:'+1234567890123456'},{theme:'other'}])assert.ok(validateAccountData({...profile,...patch}));assert.equal(validateAccountData({...profile,phone:''}),'');});
test('account preferences require exactly four booleans',()=>{for(const notifications of [{...profile.notifications,root:true},{agenda:true,pacientes:false,equipo:true},{...profile.notifications,citas:'true'}])assert.ok(validateAccountData({...profile,notifications}));});
test('account write never supplies an identity, login email, role or inline photo',()=>{const p=accountPayload({...profile,email:'spoof@example.invalid',memberId:'other',photo:'data:image/png;base64,AA==',role:'admin'},3,'user/avatar.png');assert.deepEqual(Object.keys(p).sort(),['p_name','p_phone','p_theme','p_notifications','p_avatar','p_expected_revision'].sort());assert.equal(p.p_name,'Ana Pérez');assert.equal(p.p_expected_revision,3);assert.equal(p.p_avatar,'user/avatar.png');assert.equal(JSON.stringify(p).includes('spoof'),false);assert.equal(JSON.stringify(p).includes('base64'),false);assert.equal(JSON.stringify(p).includes('admin'),false);});
test('avatar removal uses a null path and initial saves preserve revision zero',()=>{const p=accountPayload(profile,0,null);assert.equal(p.p_avatar,null);assert.equal(p.p_expected_revision,0);});
test('account errors distinguish concurrency, access and migration safely',()=>{for(const code of ['42501','40001','22023','PGRST202','XX000'])assert.equal(accountError({code,message:'private diagnostic'}).includes('private'),false);assert.match(accountError({code:'40001'}),/otra pestaña/);assert.match(accountError({code:'PGRST202'}),/018/);});
