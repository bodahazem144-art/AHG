import {
  DEFAULT_APPS,
  DEFAULT_CONTACTS,
  DEFAULT_CUSTOM_COMMANDS,
  DEFAULT_DEVICE_STATE,
  DEFAULT_FAVORITES,
  DEFAULT_PERMISSIONS,
  DEFAULT_SETTINGS,
} from './defaultData';
import {
  AssistantSettings,
  CommandLogEntry,
  ContactItem,
  CustomCommand,
  DeviceSandboxState,
  FavoriteCommand,
  InstalledApp,
  PermissionState,
  SecurityAuditEntry,
} from './types';

const STORAGE_KEY = 'ahg_voice_control_state_v1';

export interface PersistedAppState {
  onboardingComplete: boolean;
  apps: InstalledApp[];
  contacts: ContactItem[];
  customCommands: CustomCommand[];
  favorites: FavoriteCommand[];
  permissions: PermissionState[];
  history: CommandLogEntry[];
  securityLog: SecurityAuditEntry[];
  deviceState: DeviceSandboxState;
  settings: AssistantSettings;
}

export function createInitialPersistedState(): PersistedAppState {
  return {
    onboardingComplete: false,
    apps: DEFAULT_APPS,
    contacts: DEFAULT_CONTACTS,
    customCommands: DEFAULT_CUSTOM_COMMANDS,
    favorites: DEFAULT_FAVORITES,
    permissions: DEFAULT_PERMISSIONS,
    history: [],
    securityLog: [
      {
        id: 'sec_init',
        timestamp: new Date().toISOString(),
        severity: 'info',
        eventAr: 'بدء تشغيل المحرك المحلي بدون اتصال خارجي',
        eventEn: 'Local offline engine initialized without external telemetry',
        detail: 'Offline-first mode active',
      },
    ],
    deviceState: DEFAULT_DEVICE_STATE,
    settings: DEFAULT_SETTINGS,
  };
}

export function loadPersistedState(): PersistedAppState {
  const fallback = createInitialPersistedState();
  if (typeof window === 'undefined' || !window.localStorage) return fallback;
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return fallback;
    const parsed = JSON.parse(raw) as Partial<PersistedAppState>;
    return {
      ...fallback,
      ...parsed,
      settings: { ...fallback.settings, ...(parsed.settings || {}) },
      deviceState: { ...fallback.deviceState, ...(parsed.deviceState || {}) },
      permissions: Array.isArray(parsed.permissions) && parsed.permissions.length > 0 ? parsed.permissions : fallback.permissions,
      apps: Array.isArray(parsed.apps) && parsed.apps.length > 0 ? parsed.apps : fallback.apps,
      contacts: Array.isArray(parsed.contacts) && parsed.contacts.length > 0 ? parsed.contacts : fallback.contacts,
      customCommands: Array.isArray(parsed.customCommands) ? parsed.customCommands : fallback.customCommands,
      favorites: Array.isArray(parsed.favorites) ? parsed.favorites : fallback.favorites,
      history: Array.isArray(parsed.history) ? parsed.history : fallback.history,
      securityLog: Array.isArray(parsed.securityLog) ? parsed.securityLog : fallback.securityLog,
    };
  } catch {
    return fallback;
  }
}

export function savePersistedState(state: PersistedAppState): void {
  if (typeof window === 'undefined' || !window.localStorage) return;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Ignore storage quota errors gracefully
  }
}

export function exportSettingsBundle(state: PersistedAppState): string {
  return JSON.stringify(
    {
      schema: 'ahg.voicecontrol.backup.v1',
      exportedAt: new Date().toISOString(),
      settings: state.settings,
      customCommands: state.customCommands,
      favorites: state.favorites,
      apps: state.apps,
    },
    null,
    2,
  );
}

const MAX_IMPORT_BYTES = 65536;

function stripDangerousKeys<T>(value: T): T {
  if (Array.isArray(value)) {
    return value.map((v) => stripDangerousKeys(v)) as T;
  }
  if (value && typeof value === 'object') {
    const clean: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
      if (k === '__proto__' || k === 'constructor' || k === 'prototype') continue;
      clean[k] = stripDangerousKeys(v);
    }
    return clean as T;
  }
  return value;
}

export function parseImportedBundle(
  jsonText: string,
  current: PersistedAppState,
): { ok: true; next: PersistedAppState } | { ok: false; error: string } {
  if (!jsonText || jsonText.length > MAX_IMPORT_BYTES) {
    return { ok: false, error: 'حجم ملف الاستيراد يتجاوز الحد الآمن (64 كيلوبايت).' };
  }
  if (/"(__proto__|constructor|prototype)"\s*:/.test(jsonText)) {
    return { ok: false, error: 'تم رفض الملف لاحتوائه على مفاتيح كائنية غير آمنة.' };
  }
  try {
    const parsedRaw = JSON.parse(jsonText);
    const parsed = stripDangerousKeys(parsedRaw) as Record<string, unknown>;
    if (!parsed || parsed.schema !== 'ahg.voicecontrol.backup.v1') {
      return { ok: false, error: 'صيغة الملف غير مدعومة أو لا تطابق نسخة AHG VOICE CONTROL.' };
    }

    const rawSettings =
      parsed.settings && typeof parsed.settings === 'object'
        ? (parsed.settings as Partial<AssistantSettings>)
        : {};
    const validLanguage = rawSettings.language === 'en' || rawSettings.language === 'ar'
      ? rawSettings.language
      : current.settings.language;
    const validPersona =
      rawSettings.voicePersona === 'executive' ||
      rawSettings.voicePersona === 'friendly' ||
      rawSettings.voicePersona === 'concise'
        ? rawSettings.voicePersona
        : current.settings.voicePersona;
    const validDialect =
      rawSettings.speechDialect === 'ar-EG' ||
      rawSettings.speechDialect === 'ar-SA' ||
      rawSettings.speechDialect === 'en-US'
        ? rawSettings.speechDialect
        : current.settings.speechDialect;
    const validRate =
      typeof rawSettings.speechRate === 'number' && Number.isFinite(rawSettings.speechRate)
        ? Math.min(1.5, Math.max(0.75, rawSettings.speechRate))
        : current.settings.speechRate;

    const safeWakeWord =
      typeof rawSettings.wakeWord === 'string' && rawSettings.wakeWord.trim().length > 0
        ? rawSettings.wakeWord.trim().slice(0, 40)
        : current.settings.wakeWord;

    const validMacros = Array.isArray(parsed.customCommands)
      ? (parsed.customCommands as CustomCommand[]).filter(
          (m) => m && typeof m.id === 'string' && typeof m.triggerPhraseAr === 'string' && Array.isArray(m.actions),
        )
      : current.customCommands;

    const validFavorites = Array.isArray(parsed.favorites)
      ? (parsed.favorites as FavoriteCommand[]).filter(
          (f) => f && typeof f.id === 'string' && typeof f.phrase === 'string',
        )
      : current.favorites;

    const validApps = Array.isArray(parsed.apps)
      ? (parsed.apps as InstalledApp[]).filter(
          (a) => a && typeof a.id === 'string' && typeof a.packageName === 'string' && typeof a.nameAr === 'string',
        )
      : current.apps;

    return {
      ok: true,
      next: {
        ...current,
        settings: {
          ...current.settings,
          language: validLanguage,
          voicePersona: validPersona,
          speechDialect: validDialect,
          speechRate: validRate,
          wakeWord: safeWakeWord,
          ttsEnabled: typeof rawSettings.ttsEnabled === 'boolean' ? rawSettings.ttsEnabled : current.settings.ttsEnabled,
          requireConfirmForCalls:
            typeof rawSettings.requireConfirmForCalls === 'boolean'
              ? rawSettings.requireConfirmForCalls
              : current.settings.requireConfirmForCalls,
          requireConfirmForMessages:
            typeof rawSettings.requireConfirmForMessages === 'boolean'
              ? rawSettings.requireConfirmForMessages
              : current.settings.requireConfirmForMessages,
          requireConfirmForDnd:
            typeof rawSettings.requireConfirmForDnd === 'boolean'
              ? rawSettings.requireConfirmForDnd
              : current.settings.requireConfirmForDnd,
        },
        customCommands: validMacros,
        favorites: validFavorites,
        apps: validApps,
      },
    };
  } catch {
    return { ok: false, error: 'تعذر قراءة ملف JSON.' };
  }
}
