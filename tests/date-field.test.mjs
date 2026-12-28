import test from 'node:test';
import assert from 'node:assert/strict';
import {calendarCells,calendarDate,calendarDateAllowed,displayCalendarDate,parseCalendarDate} from '../src/lib/date-field-model.ts';
test('the calendar handles leap years and rejects impossible days',()=>{
  assert.equal(calendarCells(2024,1).filter(Boolean).length,29);
  assert.equal(calendarCells(2025,1).filter(Boolean).length,28);
  assert.equal(parseCalendarDate('2025-02-29'),null);
  assert.equal(parseCalendarDate('2024-13-01'),null);
  assert.deepEqual(parseCalendarDate('2004-03-12'),{year:2004,month:2,day:12});
});
test('weeks begin on Monday and month padding never produces selectable overflow dates',()=>{
  assert.equal(calendarCells(2026,10)[0],null);
  assert.equal(calendarCells(2026,10)[6],1);
  assert.equal(calendarCells(2026,10).length%7,0);
  assert.equal(calendarCells(2026,5)[0],1);
});
test('selection respects inclusive date bounds while display never shifts timezones',()=>{
  assert.equal(calendarDateAllowed('2026-12-13',undefined,'2026-12-13'),true);
  assert.equal(calendarDateAllowed('2026-12-14',undefined,'2026-12-13'),false);
  assert.equal(calendarDateAllowed('2026-12-12','2026-12-13'),false);
  assert.equal(calendarDateAllowed('bad-date'),false);
  assert.equal(calendarDate(2004,2,12),'2004-03-12');
  assert.equal(displayCalendarDate('2004-03-12'),'12/03/2004');
});
