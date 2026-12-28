import test from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
const require=createRequire(import.meta.url);
const relocate=require('../scripts/netlify-assets.cjs');
test('exported dependency fonts avoid excluded folders without changing asset hashes or local inputs',()=>{
  const asset={httpServerLocation:'/assets?export_path=./node_modules/@expo/vector-icons/Fonts',files:['C:/project/node_modules/font.ttf'],hash:'same-hash',name:'Ionicons'};
  const changed=relocate(asset);
  assert.equal(changed.httpServerLocation,'/assets?export_path=./vendor/@expo/vector-icons/Fonts');
  assert.equal(changed.hash,asset.hash);assert.deepEqual(changed.files,asset.files);
  assert.equal(asset.httpServerLocation,'/assets?export_path=./node_modules/@expo/vector-icons/Fonts');
});
test('application asset directories retain their paths',()=>{
  assert.equal(relocate({httpServerLocation:'/assets?export_path=./assets/images'}).httpServerLocation,'/assets?export_path=./assets/images');
});
