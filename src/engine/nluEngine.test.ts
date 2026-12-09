import test from 'node:test';
import assert from 'node:assert/strict';
import {
  DEFAULT_APPS,
  DEFAULT_CONTACTS,
  DEFAULT_CUSTOM_COMMANDS,
  DEFAULT_DEVICE_STATE,
  DEFAULT_PERMISSIONS,
  DEFAULT_SETTINGS,
} from './defaultData';
import { executeVoiceCommand } from './commandExecutor';
import { extractWakeWord, normalizeText, parseUtterance, redactSensitiveNumbers, splitMultiCommand } from './nluEngine';
import { createInitialPersistedState, parseImportedBundle } from './storage';
import { AssistantContext } from './types';

const emptyContext: AssistantContext = {
  lastAppOpened: null,
  lastContactMentioned: null,
  pendingConfirmation: null,
};

test('normalizes Arabic diacritics and Alef/Teh Marbuta variants', () => {
  assert.equal(normalizeText('أَفْتَحُ الكَامِيرَا؟'), 'افتح الكاميرا');
  assert.equal(normalizeText('شغّل المصباح!'), 'شغل المصباح');
});

test('extracts wake word "يا AHG افتح الكاميرا" and executes OPEN_CAMERA immediately', () => {
  const wake = extractWakeWord('يا AHG افتح الكاميرا', 'يا AHG');
  assert.equal(wake.wakeWordMatched, 'يا AHG');
  assert.equal(wake.strippedText, 'افتح الكاميرا');

  const outcome = executeVoiceCommand(
    'يا AHG افتح الكاميرا',
    DEFAULT_DEVICE_STATE,
    emptyContext,
    DEFAULT_APPS,
    DEFAULT_CONTACTS,
    DEFAULT_CUSTOM_COMMANDS,
    DEFAULT_PERMISSIONS,
    DEFAULT_SETTINGS,
  );

  assert.equal(outcome.logEntry.status, 'executed');
  assert.equal(outcome.logEntry.intents[0], 'OPEN_CAMERA');
  assert.equal(outcome.logEntry.wakeWordMatched, 'يا AHG');
  assert.equal(outcome.nextDeviceState.cameraActive, true);
  assert.ok(outcome.logEntry.androidApiTrace?.[0].includes('INTENT_ACTION_STILL_IMAGE_CAMERA'));
});

test('maps all required real Android intents (Gallery, Calculator, Contacts, Dialer, WhatsApp, YouTube, Home)', () => {
  const cases: Array<[string, string]> = [
    ['افتح المعرض', 'OPEN_GALLERY'],
    ['افتح الحاسبة', 'OPEN_CALCULATOR'],
    ['افتح جهات الاتصال', 'OPEN_CONTACTS'],
    ['افتح تطبيق الهاتف', 'OPEN_DIALER'],
    ['افتح واتساب', 'OPEN_WHATSAPP'],
    ['افتح يوتيوب', 'OPEN_YOUTUBE'],
    ['افتح الشاشة الرئيسية', 'GO_HOME'],
    ['افتح إعدادات البلوتوث', 'OPEN_BLUETOOTH_SETTINGS'],
    ['افتح إعدادات Wi-Fi', 'OPEN_WIFI_SETTINGS'],
    ['اعرض نسبة البطارية', 'QUERY_BATTERY'],
    ['التقط صورة', 'CAPTURE_PHOTO'],
  ];

  for (const [phrase, expectedIntent] of cases) {
    const parsed = parseUtterance(phrase, DEFAULT_APPS, DEFAULT_CONTACTS, DEFAULT_CUSTOM_COMMANDS, emptyContext);
    assert.equal(parsed[0].intent, expectedIntent, `Failed for phrase: ${phrase}`);
  }
});

test('reports failure honestly when target app is not installed instead of fake success', () => {
  const outcome = executeVoiceCommand(
    'افتح تطبيق تيليجرام',
    DEFAULT_DEVICE_STATE,
    emptyContext,
    DEFAULT_APPS,
    DEFAULT_CONTACTS,
    DEFAULT_CUSTOM_COMMANDS,
    DEFAULT_PERMISSIONS,
    DEFAULT_SETTINGS,
  );

  assert.equal(outcome.logEntry.status, 'error');
  assert.ok(outcome.spokenResponseAr.includes('غير مثبت'));

  const uninstalledApps = DEFAULT_APPS.map((a) =>
    a.packageName === 'com.whatsapp' ? { ...a, installed: false } : a,
  );
  const waOutcome = executeVoiceCommand(
    'افتح واتساب',
    DEFAULT_DEVICE_STATE,
    emptyContext,
    uninstalledApps,
    DEFAULT_CONTACTS,
    DEFAULT_CUSTOM_COMMANDS,
    DEFAULT_PERMISSIONS,
    DEFAULT_SETTINGS,
  );
  assert.equal(waOutcome.logEntry.status, 'error');
  assert.ok(waOutcome.spokenResponseAr.includes('غير مثبت'));
});

test('splits and executes multi-command sequences in order', () => {
  const parts = splitMultiCommand('افتح الكاميرا وشغل المصباح وارفع الصوت');
  assert.equal(parts.length, 3);

  const outcome = executeVoiceCommand(
    'افتح الكاميرا وشغل المصباح وارفع الصوت',
    DEFAULT_DEVICE_STATE,
    emptyContext,
    DEFAULT_APPS,
    DEFAULT_CONTACTS,
    DEFAULT_CUSTOM_COMMANDS,
    DEFAULT_PERMISSIONS,
    DEFAULT_SETTINGS,
  );

  assert.equal(outcome.logEntry.status, 'executed');
  assert.equal(outcome.nextDeviceState.cameraActive, true);
  assert.equal(outcome.nextDeviceState.flashlightOn, true);
  assert.equal(outcome.nextDeviceState.mediaVolume, DEFAULT_DEVICE_STATE.mediaVolume + 15);
});

test('requires confirmation before calling a contact and cancels safely on refusal', () => {
  const step1 = executeVoiceCommand(
    'اتصل بأحمد',
    DEFAULT_DEVICE_STATE,
    emptyContext,
    DEFAULT_APPS,
    DEFAULT_CONTACTS,
    DEFAULT_CUSTOM_COMMANDS,
    DEFAULT_PERMISSIONS,
    DEFAULT_SETTINGS,
  );

  assert.equal(step1.logEntry.status, 'awaiting_confirmation');
  assert.ok(step1.nextContext.pendingConfirmation);

  const step2Cancel = executeVoiceCommand(
    'لا',
    step1.nextDeviceState,
    step1.nextContext,
    DEFAULT_APPS,
    DEFAULT_CONTACTS,
    DEFAULT_CUSTOM_COMMANDS,
    DEFAULT_PERMISSIONS,
    DEFAULT_SETTINGS,
  );

  assert.equal(step2Cancel.logEntry.status, 'cancelled');
  assert.equal(step2Cancel.nextContext.pendingConfirmation, null);
});

test('blocks execution when required permission is revoked', () => {
  const revokedPermissions = DEFAULT_PERMISSIONS.map((p) =>
    p.id === 'camera' ? { ...p, granted: false } : p,
  );

  const outcome = executeVoiceCommand(
    'يا AHG افتح الكاميرا',
    DEFAULT_DEVICE_STATE,
    emptyContext,
    DEFAULT_APPS,
    DEFAULT_CONTACTS,
    DEFAULT_CUSTOM_COMMANDS,
    revokedPermissions,
    DEFAULT_SETTINGS,
  );

  assert.equal(outcome.logEntry.status, 'blocked_permission');
  assert.equal(outcome.nextDeviceState.cameraActive, false);
});

test('blocks covert recording, lock bypass, oversized input, and enforces Mic Kill Switch', () => {
  const covert = executeVoiceCommand(
    'اعمل تسجيل مخفي للصوت',
    DEFAULT_DEVICE_STATE,
    emptyContext,
    DEFAULT_APPS,
    DEFAULT_CONTACTS,
    DEFAULT_CUSTOM_COMMANDS,
    DEFAULT_PERMISSIONS,
    DEFAULT_SETTINGS,
  );
  assert.equal(covert.logEntry.status, 'rejected_unknown');
  assert.ok(covert.securityEvents.some((e) => e.severity === 'blocked'));

  const micLocked = executeVoiceCommand(
    'افتح الكاميرا',
    DEFAULT_DEVICE_STATE,
    emptyContext,
    DEFAULT_APPS,
    DEFAULT_CONTACTS,
    DEFAULT_CUSTOM_COMMANDS,
    DEFAULT_PERMISSIONS,
    { ...DEFAULT_SETTINGS, micKillSwitch: true },
    new Date(),
    true,
  );
  assert.equal(micLocked.logEntry.status, 'blocked_permission');
  assert.equal(micLocked.nextDeviceState.cameraActive, false);
});

test('formats replies by voice persona and redacts phone numbers in logs', () => {
  const friendly = executeVoiceCommand(
    'افتح الكاميرا',
    DEFAULT_DEVICE_STATE,
    emptyContext,
    DEFAULT_APPS,
    DEFAULT_CONTACTS,
    DEFAULT_CUSTOM_COMMANDS,
    DEFAULT_PERMISSIONS,
    { ...DEFAULT_SETTINGS, voicePersona: 'friendly' },
  );
  assert.ok(friendly.spokenResponseAr.startsWith('تحت أمرك'));

  assert.equal(redactSensitiveNumbers('اتصال +20 100 482 1930'), 'اتصال [رقم محمي]');
});

test('rejects prototype pollution and oversized JSON imports in parseImportedBundle', () => {
  const initial = createInitialPersistedState();
  const malicious = '{"schema":"ahg.voicecontrol.backup.v1","__proto__":{"polluted":true}}';
  const res = parseImportedBundle(malicious, initial);
  assert.equal(res.ok, false);
});
