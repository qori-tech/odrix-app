import assert from 'node:assert/strict';
import test from 'node:test';
import { DEFAULT_NOTIFICATION_SETTINGS, validateNotificationSettings } from '../src/components/notification-settings.ts';
import { notificationPreferences, notificationPayload, notificationsError } from '../src/lib/clinic-notifications-model.ts';
const base = () => notificationPreferences(DEFAULT_NOTIFICATION_SETTINGS);

test('defaults are valid and clones do not share nested references', () => {
  const clone = base();
  assert.equal(validateNotificationSettings(clone), null);
  clone.channels.email = false;
  assert.equal(DEFAULT_NOTIFICATION_SETTINGS.channels.email, true);
});
test('rejects missing, extra and wrongly typed groups and keys', () => {
  for (const value of [null, [], {}, { ...base(), extra: true }, { ...base(), channels: { ...base().channels, unknown: true } }, { ...base(), channels: { email: true, whatsapp: true } }, { ...base(), internal: { ...base().internal, nueva: 'true' } }, { ...base(), confirmations: [] }]) assert.ok(validateNotificationSettings(value));
});
test('reminder and confirmation times remain bounded string enums', () => {
  for (const reminderTime of ['3', '0', '500', 24]) assert.ok(validateNotificationSettings({ ...base(), reminderTime }));
  for (const deadline of ['3', '0', '500', 24]) assert.ok(validateNotificationSettings({ ...base(), deadline }));
});
test('cannot confirm before sending the reminder or without a channel', () => {
  assert.ok(validateNotificationSettings({ ...base(), reminderTime: '4', deadline: '6' }));
  assert.ok(validateNotificationSettings({ ...base(), channels: { email: false, whatsapp: false, staff: true } }));
  assert.ok(validateNotificationSettings({ ...base(), channels: { email: true, whatsapp: false, staff: false } }));
});
test('confirmation rules may be disabled without preventing short reminders', () => {
  const value = base(); value.reminderTime = '1'; value.channels = { email: false, whatsapp: false, staff: false }; value.confirmations.pedir = false;
  assert.equal(validateNotificationSettings(value), null);
});
test('payload scopes writes to one clinic and carries the revision without identities', () => {
  const value = base(), payload = notificationPayload('clinic-a', value, 4);
  assert.deepEqual(Object.keys(payload).sort(), ['p_clinic_id', 'p_expected_revision', 'p_preferences']);
  assert.equal(payload.p_clinic_id, 'clinic-a'); assert.equal(payload.p_expected_revision, 4);
  value.internal.paciente = true; assert.equal(payload.p_preferences.internal.paciente, false);
});
test('invalid preferences never produce a mutation payload', () => {
  assert.throws(() => notificationPayload('clinic-a', { ...base(), deadline: '500' }, 0));
});
test('safe errors identify conflicts, permissions and the missing migration', () => {
  assert.match(notificationsError({ code: '40001' }), /otra pestaña/);
  assert.match(notificationsError({ code: '42501' }), /permiso/);
  assert.match(notificationsError({ code: 'PGRST202' }), /019/);
  assert.doesNotMatch(notificationsError({ message: 'private SQL table and patient details' }), /private|SQL|patient/);
});
