import test from 'node:test';import assert from 'node:assert/strict';
import { darkColor } from '../src/lib/theme-palette.ts';
const luminance = color => {
  const channels=[1,3,5].map(index=>parseInt(color.slice(index,index+2),16)/255).map(c=>c<=.04045?c/12.92:((c+.055)/1.055)**2.4);
  return channels[0]*.2126+channels[1]*.7152+channels[2]*.0722;
};
const contrast=(a,b)=>(Math.max(luminance(a),luminance(b))+.05)/(Math.min(luminance(a),luminance(b))+.05);
test('dark page, columns, cards and status fills remain distinct',()=>{
 const surfaces=['#F8F9FC','#F0F0F6','#FFFFFF','#FFF7E6','#EEECFF','#EDF8F0','#FFF1F2'].map(c=>darkColor(c,'surface'));
 assert.equal(new Set(surfaces).size,surfaces.length);
});
test('body, secondary and small meta text retain at least 4.5 contrast on neutral surfaces',()=>{
 for(const surface of ['#F8F9FC','#F0F0F6','#FFFFFF'])for(const ink of ['#18181B','#52525B','#71717A','#92929F','#A1A1AA'])assert.ok(contrast(darkColor(ink,'text'),darkColor(surface,'surface'))>=4.5,`${ink} on ${surface}`);
});
test('status and accent text remain readable on their tinted fills',()=>{
 for(const [ink,surface]of[['#B45309','#FFF7E6'],['#6D5DFB','#EEECFF'],['#15803D','#EDF8F0'],['#BE123C','#FFF1F2']])assert.ok(contrast(darkColor(ink,'text'),darkColor(surface,'surface'))>=4.5,`${ink} on ${surface}`);
});
test('primary controls retain brand fill and readable white labels',()=>{
 assert.equal(darkColor('#6D5DFB','surface'),'#6D5DFB');assert.ok(contrast(darkColor('#FFFFFF','text'),darkColor('#6D5DFB','surface'))>=4.5);
});
test('non hex colors and neutral white text are preserved',()=>{
 for(const color of ['transparent','rgba(0,0,0,.2)','var(--brand)'])assert.equal(darkColor(color,'surface'),color);
 assert.equal(darkColor('#FFFFFF','text'),'#FFFFFF');
});
