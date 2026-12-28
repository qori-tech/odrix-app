import test from 'node:test';
import assert from 'node:assert/strict';
import {readPhoneInput,internationalPhone} from '../src/lib/phone-country.ts';

test('local numbers use the selected prefix and optional empty numbers remain empty',()=>{
  assert.equal(internationalPhone('BO','76653234'),'+59176653234');
  assert.equal(internationalPhone('PE','987654321'),'+51987654321');
  assert.equal(internationalPhone('BO',''),'');
  assert.equal(internationalPhone('','76653234'),'76653234');
});
test('international pastes select the prefix without duplicating it',()=>{
  for(const value of ['+591 7665-3234','00591 76653234']){
    const parsed=readPhoneInput(value,'VE');
    assert.deepEqual(parsed,{country:'BO',national:'76653234'});
    assert.equal(internationalPhone(parsed.country,parsed.national),'+59176653234');
  }
  assert.deepEqual(readPhoneInput('7000 0000','BO'),{country:'BO',national:'70000000'});
});
test('shared prefixes preserve the selected country and unknown prefixes are not reinterpreted',()=>{
  assert.equal(readPhoneInput('+1 787 555 1234','PR').country,'PR');
  assert.deepEqual(readPhoneInput('+44 7911 123456','BO'),{country:'',national:'+447911123456'});
});
