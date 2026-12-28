import test from 'node:test';
import assert from 'node:assert/strict';
import { nativeThemeColor, nativeThemeStyle, resolveNativeTheme } from '../src/lib/native-theme-model.ts';

const luminance = hex => {
 const channels = hex.slice(1).match(/../g).map(n => parseInt(n,16)/255).map(c=>c<=.04045?c/12.92:((c+.055)/1.055)**2.4);
 return channels[0]*.2126+channels[1]*.7152+channels[2]*.0722;
};
const contrast = (a,b) => { const values=[luminance(a),luminance(b)].sort((a,b)=>b-a); return (values[0]+.05)/(values[1]+.05); };
test('explicit account choice overrides system and system choice tracks device',()=>{
 assert.equal(resolveNativeTheme('light','dark'),false);
 assert.equal(resolveNativeTheme('dark','light'),true);
 assert.equal(resolveNativeTheme('system','dark'),true);
 assert.equal(resolveNativeTheme('system','light'),false);
 assert.equal(resolveNativeTheme('system',null),false);
});
test('native theme preserves light objects and does not mutate saved styles',()=>{
 const original={backgroundColor:'#FFFFFF',color:'#18181B',borderColor:'#ECECF1',minHeight:48};
 assert.equal(nativeThemeStyle(original,false),original);
 const dark=nativeThemeStyle(original,true);
 assert.equal(original.backgroundColor,'#FFFFFF'); assert.equal(dark.minHeight,48);
 assert.ok(contrast(dark.color,dark.backgroundColor)>=4.5);
});
test('text, surfaces and secondary labels remain legible across main cards',()=>{
 for(const surface of ['#FFFFFF','#F8F9FC','#EEECFF']) for(const text of ['#18181B','#71717A','#6D5DFB']) {
  assert.ok(contrast(nativeThemeColor(text,true),nativeThemeColor(surface,true,'surface'))>=4.5,`${text} on ${surface}`);
 }
});
test('primary buttons retain white labels and violet fills; overlays and web CSS pass through',()=>{
 assert.equal(nativeThemeColor('#FFFFFF',true),'#FFFFFF');
 assert.equal(nativeThemeColor('#6D5DFB',true,'surface'),'#6D5DFB');
 assert.equal(nativeThemeColor('rgba(0,0,0,0.3)',true,'surface'),'rgba(0,0,0,0.3)');
 assert.equal(nativeThemeColor('var(--app-color)',true),'var(--app-color)');
});
