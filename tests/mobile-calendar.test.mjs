import test from 'node:test';
import assert from 'node:assert/strict';
import { calendarMonthDays, shiftCalendarMonth, calendarToday } from '../src/lib/mobile-calendar-model.ts';

test('calendar starts on Monday and renders only complete necessary weeks', () => {
 const february=calendarMonthDays('2027-02-15'); assert.equal(february.length,28); assert.equal(february[0].key,'2027-02-01');assert.equal(february.at(-1).key,'2027-02-28');
 const december=calendarMonthDays('2026-12-07');assert.equal(december[0].key,'2026-11-30');assert.equal(december.filter(d=>d.inMonth).length,31);assert.equal(december.length%7,0);
});
test('leap years and months spanning six weeks retain all days', () => {
 assert.equal(calendarMonthDays('2028-02-10').filter(d=>d.inMonth).length,29);assert.equal(calendarMonthDays('2026-03-01').length,42);assert.deepEqual(calendarMonthDays('2026-02-30'),[]);
});
test('changing month clamps the selected day and handles year boundaries', () => {
 assert.equal(shiftCalendarMonth('2027-01-31',1),'2027-02-28');assert.equal(shiftCalendarMonth('2028-01-31',1),'2028-02-29');assert.equal(shiftCalendarMonth('2026-12-15',1),'2027-01-15');assert.equal(shiftCalendarMonth('2027-01-15',-1),'2026-12-15');assert.equal(shiftCalendarMonth('1900-01-01',-1),'1900-01-01');
});
test('today follows clinic timezone rather than UTC midnight', () => {
 const instant=new Date('2026-12-07T01:00:00Z');assert.equal(calendarToday('America/Caracas',instant),'2026-12-06');assert.equal(calendarToday('Asia/Tokyo',instant),'2026-12-07');
});
