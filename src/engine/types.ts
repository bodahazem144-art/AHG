export type LanguageMode = 'ar' | 'en';

export type ScreenId =
  | 'splash'
  | 'welcome'
  | 'dashboard'
  | 'assistant'
  | 'commands'
  | 'apps'
  | 'contacts'
  | 'history'
  | 'favorites'
  | 'permissions'
  | 'security'
  | 'settings';

export type PermissionId =
  | 'microphone'
  | 'contacts'
  | 'camera'
  | 'notifications'
  | 'phone_call'
  | 'write_settings'
  | 'dnd_policy'
  | 'overlay_window'
  | 'accessibility';

export interface PermissionState {
  id: PermissionId;
  granted: boolean;
  requiredForCore: boolean;
  nameAr: string;
  nameEn: string;
  androidManifestName: string;
  rationaleAr: string;
  rationaleEn: string;
  systemLimitationAr: string;
  systemLimitationEn: string;
}

export type IntentType =
  | 'OPEN_CAMERA'
  | 'CAPTURE_PHOTO'
  | 'OPEN_GALLERY'
  | 'OPEN_CALCULATOR'
  | 'OPEN_CONTACTS'
  | 'OPEN_DIALER'
  | 'OPEN_WHATSAPP'
  | 'OPEN_YOUTUBE'
  | 'OPEN_SETTINGS'
  | 'OPEN_WIFI_SETTINGS'
  | 'OPEN_BLUETOOTH_SETTINGS'
  | 'OPEN_MOBILE_DATA_SETTINGS'
  | 'OPEN_HOTSPOT_SETTINGS'
  | 'OPEN_AIRPLANE_SETTINGS'
  | 'OPEN_BATTERY_SETTINGS'
  | 'OPEN_DISPLAY_SETTINGS'
  | 'OPEN_SECURITY_SETTINGS'
  | 'OPEN_APP_SETTINGS'
  | 'VOLUME_UP'
  | 'VOLUME_DOWN'
  | 'VOLUME_MUTE'
  | 'VOLUME_UNMUTE'
  | 'MEDIA_VOLUME_UP'
  | 'MEDIA_VOLUME_DOWN'
  | 'FLASHLIGHT_ON'
  | 'FLASHLIGHT_OFF'
  | 'BRIGHTNESS_UP'
  | 'BRIGHTNESS_DOWN'
  | 'BRIGHTNESS_LOW'
  | 'DND_ON'
  | 'DND_OFF'
  | 'OPEN_APP'
  | 'OPEN_RECENT_APPS'
  | 'GO_HOME'
  | 'OPEN_NOTIFICATIONS'
  | 'MEDIA_PLAY'
  | 'MEDIA_PAUSE'
  | 'MEDIA_NEXT'
  | 'MEDIA_PREVIOUS'
  | 'RECORD_AUDIO'
  | 'CALL_CONTACT'
  | 'COMPOSE_MESSAGE'
  | 'OPEN_CHAT'
  | 'QUERY_TIME'
  | 'QUERY_DATE'
  | 'QUERY_BATTERY'
  | 'QUERY_STORAGE'
  | 'QUERY_DEVICE_INFO'
  | 'CUSTOM_MACRO'
  | 'CONFIRM_YES'
  | 'CONFIRM_NO'
  | 'EMERGENCY_STOP'
  | 'UNKNOWN';

export interface InstalledApp {
  id: string;
  packageName: string;
  nameAr: string;
  nameEn: string;
  aliases: string[];
  category: string;
  isFavorite: boolean;
  lastUsedMinutesAgo: number;
  installed?: boolean;
}

export interface ContactItem {
  id: string;
  nameAr: string;
  nameEn: string;
  aliases: string[];
  phone: string;
  favorite: boolean;
}

export interface CustomMacroAction {
  intent: IntentType;
  labelAr: string;
  labelEn: string;
  target?: string;
}

export interface CustomCommand {
  id: string;
  triggerPhraseAr: string;
  triggerPhraseEn: string;
  actions: CustomMacroAction[];
  requiresConfirmation: boolean;
  createdAt: string;
}

export interface FavoriteCommand {
  id: string;
  phrase: string;
  labelAr: string;
  labelEn: string;
  usageCount: number;
}

export interface CommandLogEntry {
  id: string;
  timestamp: string;
  rawInput: string;
  normalizedInput: string;
  intents: IntentType[];
  status: 'executed' | 'blocked_permission' | 'awaiting_confirmation' | 'cancelled' | 'rejected_unknown' | 'error';
  responseAr: string;
  responseEn: string;
  usedOffline: boolean;
  androidApiTrace?: string[];
  wakeWordMatched?: string | null;
}

export interface SecurityAuditEntry {
  id: string;
  timestamp: string;
  severity: 'info' | 'warning' | 'blocked';
  eventAr: string;
  eventEn: string;
  detail: string;
}

export interface DeviceSandboxState {
  mediaVolume: number; // 0 - 100
  ringVolume: number; // 0 - 100
  alarmVolume: number; // 0 - 100
  notificationVolume: number; // 0 - 100
  muted: boolean;
  flashlightOn: boolean;
  brightness: number; // 0 - 100
  screenTimeoutSec: number;
  dndEnabled: boolean;
  mediaPlaying: boolean;
  currentTrack: string;
  cameraActive: boolean;
  audioRecording: boolean;
  lastPhotoTimestamp: string | null;
  activeApp: string | null;
  activeChatContact: string | null;
  batteryLevel: number;
  isCharging: boolean;
  storageAvailableGb: number;
  storageTotalGb: number;
  airplaneModeSimulated: boolean;
  lastOpenedSettingsPage: string | null;
  messageDraft: {
    recipient: string;
    body: string;
  } | null;
}

export interface PendingConfirmation {
  id: string;
  rawInput: string;
  intent: IntentType;
  targetName: string;
  targetPhone?: string;
  messageBody?: string;
  promptAr: string;
  promptEn: string;
  remainingQueue: ParsedCommand[];
}

export interface ParsedCommand {
  segment: string;
  intent: IntentType;
  target?: string;
  messageBody?: string;
  confidence: number;
  requiresConfirmation: boolean;
  requiredPermission?: PermissionId;
  customCommandId?: string;
}

export type VoicePersona = 'executive' | 'friendly' | 'concise';
export type SpeechDialect = 'ar-EG' | 'ar-SA' | 'en-US';

export interface AssistantSettings {
  language: LanguageMode;
  speechDialect: SpeechDialect;
  voicePersona: VoicePersona;
  speechRate: number;
  ttsEnabled: boolean;
  continuousListening: boolean;
  micKillSwitch: boolean;
  wakeWord: string;
  requireConfirmForCalls: boolean;
  requireConfirmForMessages: boolean;
  requireConfirmForDnd: boolean;
  offlineOnlyStrict: boolean;
  saveCommandHistory: boolean;
}

export interface AssistantContext {
  lastAppOpened: string | null;
  lastContactMentioned: string | null;
  pendingConfirmation: PendingConfirmation | null;
}
