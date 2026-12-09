import {
  detectUnsafeSecurityPattern,
  extractWakeWord,
  normalizeText,
  parseUtterance,
  redactSensitiveNumbers,
  sanitizeVoiceInput,
} from './nluEngine';
import {
  AssistantContext,
  AssistantSettings,
  CommandLogEntry,
  ContactItem,
  CustomCommand,
  DeviceSandboxState,
  InstalledApp,
  ParsedCommand,
  PermissionId,
  PermissionState,
  SecurityAuditEntry,
  VoicePersona,
} from './types';

function formatPersonaReply(text: string, persona: VoicePersona, lang: 'ar' | 'en'): string {
  if (!text) return text;
  if (persona === 'friendly') {
    return lang === 'ar' ? `تحت أمرك، ${text}` : `Sure thing — ${text}`;
  }
  if (persona === 'concise') {
    return lang === 'ar' ? text.replace(/^تم\s+/, '').trim() : text.replace(/^(Opened|Launched|Turned)\s+/i, '$1 ').trim();
  }
  return text;
}

export interface ExecutionOutcome {
  nextDeviceState: DeviceSandboxState;
  nextContext: AssistantContext;
  logEntry: CommandLogEntry;
  securityEvents: SecurityAuditEntry[];
  spokenResponseAr: string;
  spokenResponseEn: string;
  emergencyStopped: boolean;
}

function makeId(prefix: string): string {
  return `${prefix}_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
}

function hasPermission(permissions: PermissionState[], id?: PermissionId): boolean {
  if (!id) return true;
  const found = permissions.find((p) => p.id === id);
  return found ? found.granted : false;
}

function getPermissionName(permissions: PermissionState[], id: PermissionId, lang: 'ar' | 'en'): string {
  const found = permissions.find((p) => p.id === id);
  if (!found) return id;
  return lang === 'ar' ? found.nameAr : found.nameEn;
}

function checkInstalledApp(
  apps: InstalledApp[],
  targetName: string | undefined,
  fallbackPackage?: string,
): { found: boolean; app?: InstalledApp } {
  if (fallbackPackage) {
    const byPkg = apps.find((a) => a.packageName === fallbackPackage);
    if (byPkg) return { found: byPkg.installed !== false, app: byPkg };
  }
  if (!targetName) return { found: false };
  const norm = normalizeText(targetName);
  const byName = apps.find((a) => {
    const names = [a.nameAr, a.nameEn, ...a.aliases].map(normalizeText);
    return names.some((n) => n === norm || norm.includes(n) || n.includes(norm));
  });
  if (!byName) return { found: false };
  return { found: byName.installed !== false, app: byName };
}

function applySingleAction(
  cmd: ParsedCommand,
  state: DeviceSandboxState,
  context: AssistantContext,
  apps: InstalledApp[],
  contacts: ContactItem[],
  permissions: PermissionState[],
  now: Date,
): {
  state: DeviceSandboxState;
  context: AssistantContext;
  ar: string;
  en: string;
  apiTrace: string;
  failed?: boolean;
  blockedPermission?: PermissionId;
  securityNote?: SecurityAuditEntry;
} {
  if (cmd.requiredPermission && !hasPermission(permissions, cmd.requiredPermission)) {
    const pAr = getPermissionName(permissions, cmd.requiredPermission, 'ar');
    const pEn = getPermissionName(permissions, cmd.requiredPermission, 'en');
    return {
      state,
      context,
      failed: true,
      blockedPermission: cmd.requiredPermission,
      apiTrace: `PermissionCheck(${cmd.requiredPermission}) -> DENIED`,
      ar: `تعذر التنفيذ: صلاحية "${pAr}" مرفوضة. فعّلها من الإعدادات أو استخدم البديل المتاح.`,
      en: `Execution failed: "${pEn}" permission is denied.`,
      securityNote: {
        id: makeId('sec'),
        timestamp: now.toISOString(),
        severity: 'blocked',
        eventAr: `منع تنفيذ ${cmd.intent} لعدم توفر صلاحية ${pAr}`,
        eventEn: `Blocked ${cmd.intent} due to missing ${pEn} permission`,
        detail: cmd.segment,
      },
    };
  }

  const next = { ...state };
  const nextCtx = { ...context };

  switch (cmd.intent) {
    case 'OPEN_CAMERA':
      next.cameraActive = true;
      next.activeApp = 'الكاميرا';
      nextCtx.lastAppOpened = 'الكاميرا';
      return {
        state: next,
        context: nextCtx,
        apiTrace: 'Intent(MediaStore.INTENT_ACTION_STILL_IMAGE_CAMERA) -> PackageManager.resolveActivity -> startActivity',
        ar: 'تم فتح تطبيق الكاميرا المثبت عبر Android Intent الرسمي.',
        en: 'Opened installed Camera app via MediaStore.INTENT_ACTION_STILL_IMAGE_CAMERA.',
      };

    case 'CAPTURE_PHOTO':
      next.cameraActive = true;
      next.lastPhotoTimestamp = now.toLocaleTimeString('en-GB');
      return {
        state: next,
        context: nextCtx,
        apiTrace: 'CameraX(ImageCapture.takePicture -> MediaStore.Images.Media.EXTERNAL_CONTENT_URI)',
        ar: 'تم تشغيل CameraX لالتقاط الصورة وحفظها عبر واجهة الكاميرا الرسمية.',
        en: 'Triggered CameraX ImageCapture to capture and save photo.',
      };

    case 'OPEN_GALLERY': {
      const check = checkInstalledApp(apps, 'المعرض', 'com.android.gallery3d');
      if (!check.found) {
        return {
          state,
          context,
          failed: true,
          apiTrace: 'Intent.ACTION_VIEW(Images.Media.EXTERNAL_CONTENT_URI) -> No Gallery App',
          ar: 'تعذر فتح المعرض: لا يوجد تطبيق معرض صور مثبت حالياً.',
          en: 'Failed to open Gallery: no gallery app is installed.',
        };
      }
      next.activeApp = 'المعرض';
      nextCtx.lastAppOpened = 'المعرض';
      return {
        state: next,
        context: nextCtx,
        apiTrace: 'Intent(Intent.ACTION_VIEW, MediaStore.Images.Media.EXTERNAL_CONTENT_URI) -> startActivity',
        ar: 'تم فتح المعرض.',
        en: 'Opened Gallery via official MediaStore intent.',
      };
    }

    case 'OPEN_CALCULATOR': {
      const check = checkInstalledApp(apps, 'الحاسبة', 'com.google.android.calculator');
      if (!check.found) {
        return {
          state,
          context,
          failed: true,
          apiTrace: 'Intent.makeMainSelectorActivity(ACTION_MAIN, CATEGORY_APP_CALCULATOR) -> Not Installed',
          ar: 'تعذر فتح الحاسبة: تطبيق الحاسبة غير مثبت.',
          en: 'Calculator app is not installed.',
        };
      }
      next.activeApp = 'الحاسبة';
      nextCtx.lastAppOpened = 'الحاسبة';
      return {
        state: next,
        context: nextCtx,
        apiTrace: 'Intent.makeMainSelectorActivity(ACTION_MAIN, CATEGORY_APP_CALCULATOR) -> startActivity',
        ar: 'تم فتح الحاسبة.',
        en: 'Opened Calculator via CATEGORY_APP_CALCULATOR.',
      };
    }

    case 'OPEN_CONTACTS': {
      const check = checkInstalledApp(apps, 'جهات الاتصال', 'com.google.android.contacts');
      if (!check.found) {
        return {
          state,
          context,
          failed: true,
          apiTrace: 'Intent(ACTION_VIEW, ContactsContract.Contacts.CONTENT_URI) -> Not Found',
          ar: 'تعذر فتح تطبيق جهات الاتصال: التطبيق غير متاح.',
          en: 'Contacts app is not installed.',
        };
      }
      next.activeApp = 'جهات الاتصال';
      nextCtx.lastAppOpened = 'جهات الاتصال';
      return {
        state: next,
        context: nextCtx,
        apiTrace: 'Intent(Intent.ACTION_VIEW, ContactsContract.Contacts.CONTENT_URI) -> startActivity',
        ar: 'تم فتح جهات الاتصال.',
        en: 'Opened Contacts via ContactsContract intent.',
      };
    }

    case 'OPEN_DIALER': {
      next.activeApp = 'الهاتف';
      nextCtx.lastAppOpened = 'الهاتف';
      return {
        state: next,
        context: nextCtx,
        apiTrace: 'Intent(Intent.ACTION_DIAL) -> PackageManager.resolveActivity -> startActivity',
        ar: 'تم فتح تطبيق الهاتف.',
        en: 'Opened Phone dialer via Intent.ACTION_DIAL.',
      };
    }

    case 'OPEN_WHATSAPP': {
      const check = checkInstalledApp(apps, 'واتساب', 'com.whatsapp');
      if (!check.found) {
        return {
          state,
          context,
          failed: true,
          apiTrace: 'PackageManager.getLaunchIntentForPackage("com.whatsapp") -> null (Not Installed)',
          ar: 'تطبيق واتساب غير مثبت على هذا الهاتف.',
          en: 'WhatsApp (com.whatsapp) is not installed on this device.',
        };
      }
      next.activeApp = 'واتساب';
      nextCtx.lastAppOpened = 'واتساب';
      return {
        state: next,
        context: nextCtx,
        apiTrace: 'PackageManager.getLaunchIntentForPackage("com.whatsapp") -> startActivity',
        ar: 'تم فتح تطبيق واتساب.',
        en: 'Launched WhatsApp via PackageManager.',
      };
    }

    case 'OPEN_YOUTUBE': {
      const check = checkInstalledApp(apps, 'يوتيوب', 'com.google.android.youtube');
      if (!check.found) {
        return {
          state,
          context,
          failed: true,
          apiTrace: 'PackageManager.getLaunchIntentForPackage("com.google.android.youtube") -> null (Not Installed)',
          ar: 'تطبيق يوتيوب غير مثبت على هذا الهاتف.',
          en: 'YouTube (com.google.android.youtube) is not installed on this device.',
        };
      }
      next.activeApp = 'يوتيوب';
      nextCtx.lastAppOpened = 'يوتيوب';
      return {
        state: next,
        context: nextCtx,
        apiTrace: 'PackageManager.getLaunchIntentForPackage("com.google.android.youtube") -> startActivity',
        ar: 'تم فتح تطبيق يوتيوب.',
        en: 'Launched YouTube via PackageManager.',
      };
    }

    case 'FLASHLIGHT_ON':
      next.flashlightOn = true;
      return {
        state: next,
        context: nextCtx,
        apiTrace: 'CameraManager.setTorchMode(rearCameraId, true)',
        ar: 'تم تشغيل المصباح.',
        en: 'Flashlight turned on via CameraManager.',
      };

    case 'FLASHLIGHT_OFF':
      next.flashlightOn = false;
      return {
        state: next,
        context: nextCtx,
        apiTrace: 'CameraManager.setTorchMode(rearCameraId, false)',
        ar: 'تم إطفاء المصباح.',
        en: 'Flashlight turned off via CameraManager.',
      };

    case 'VOLUME_UP':
      next.muted = false;
      next.mediaVolume = Math.min(100, next.mediaVolume + 15);
      next.ringVolume = Math.min(100, next.ringVolume + 15);
      return {
        state: next,
        context: nextCtx,
        apiTrace: 'AudioManager.adjustStreamVolume(STREAM_MUSIC, ADJUST_RAISE, FLAG_SHOW_UI)',
        ar: `تم رفع مستوى الصوت إلى ${next.mediaVolume}%.`,
        en: `Volume raised to ${next.mediaVolume}% via AudioManager.`,
      };

    case 'VOLUME_DOWN':
      next.mediaVolume = Math.max(0, next.mediaVolume - 15);
      next.ringVolume = Math.max(0, next.ringVolume - 15);
      return {
        state: next,
        context: nextCtx,
        apiTrace: 'AudioManager.adjustStreamVolume(STREAM_MUSIC, ADJUST_LOWER, FLAG_SHOW_UI)',
        ar: `تم خفض مستوى الصوت إلى ${next.mediaVolume}%.`,
        en: `Volume lowered to ${next.mediaVolume}% via AudioManager.`,
      };

    case 'MEDIA_VOLUME_UP':
      next.muted = false;
      next.mediaVolume = Math.min(100, next.mediaVolume + 15);
      return {
        state: next,
        context: nextCtx,
        apiTrace: 'AudioManager.adjustStreamVolume(STREAM_MUSIC, ADJUST_RAISE)',
        ar: `تم رفع صوت الوسائط إلى ${next.mediaVolume}%.`,
        en: `Media volume increased to ${next.mediaVolume}%.`,
      };

    case 'MEDIA_VOLUME_DOWN':
      next.mediaVolume = Math.max(0, next.mediaVolume - 15);
      return {
        state: next,
        context: nextCtx,
        apiTrace: 'AudioManager.adjustStreamVolume(STREAM_MUSIC, ADJUST_LOWER)',
        ar: `تم خفض صوت الوسائط إلى ${next.mediaVolume}%.`,
        en: `Media volume decreased to ${next.mediaVolume}%.`,
      };

    case 'VOLUME_MUTE':
      next.muted = true;
      next.ringVolume = 0;
      next.notificationVolume = 0;
      return {
        state: next,
        context: nextCtx,
        apiTrace: 'AudioManager.adjustStreamVolume(STREAM_MUSIC, ADJUST_MUTE)',
        ar: 'تم كتم الصوت.',
        en: 'Audio muted via AudioManager.',
      };

    case 'VOLUME_UNMUTE':
      next.muted = false;
      next.ringVolume = Math.max(40, next.ringVolume);
      next.notificationVolume = Math.max(40, next.notificationVolume);
      return {
        state: next,
        context: nextCtx,
        apiTrace: 'AudioManager.adjustStreamVolume(STREAM_MUSIC, ADJUST_UNMUTE)',
        ar: 'تم إلغاء كتم الصوت.',
        en: 'Audio unmuted via AudioManager.',
      };

    case 'BRIGHTNESS_UP':
      next.brightness = Math.min(100, next.brightness + 20);
      return {
        state: next,
        context: nextCtx,
        apiTrace: 'Settings.System.putInt(SCREEN_BRIGHTNESS, +20%)',
        ar: `تم رفع السطوع إلى ${next.brightness}%.`,
        en: `Brightness raised to ${next.brightness}%.`,
      };

    case 'BRIGHTNESS_DOWN':
      next.brightness = Math.max(10, next.brightness - 20);
      return {
        state: next,
        context: nextCtx,
        apiTrace: 'Settings.System.putInt(SCREEN_BRIGHTNESS, -20%)',
        ar: `تم خفض السطوع إلى ${next.brightness}%.`,
        en: `Brightness lowered to ${next.brightness}%.`,
      };

    case 'BRIGHTNESS_LOW':
      next.brightness = 20;
      return {
        state: next,
        context: nextCtx,
        apiTrace: 'Settings.System.putInt(SCREEN_BRIGHTNESS, 20%)',
        ar: 'تم ضبط سطوع الشاشة على 20%.',
        en: 'Brightness set to 20%.',
      };

    case 'DND_ON':
      next.dndEnabled = true;
      return {
        state: next,
        context: nextCtx,
        apiTrace: 'NotificationManager.setInterruptionFilter(INTERRUPTION_FILTER_NONE)',
        ar: 'تم تفعيل وضع عدم الإزعاج.',
        en: 'Do Not Disturb enabled.',
      };

    case 'DND_OFF':
      next.dndEnabled = false;
      return {
        state: next,
        context: nextCtx,
        apiTrace: 'NotificationManager.setInterruptionFilter(INTERRUPTION_FILTER_ALL)',
        ar: 'تم إيقاف وضع عدم الإزعاج.',
        en: 'Do Not Disturb disabled.',
      };

    case 'OPEN_SETTINGS':
      next.lastOpenedSettingsPage = 'Settings.ACTION_SETTINGS';
      return {
        state: next,
        context: nextCtx,
        apiTrace: 'Intent(Settings.ACTION_SETTINGS) -> startActivity',
        ar: 'تم فتح إعدادات النظام.',
        en: 'Opened System Settings via Settings.ACTION_SETTINGS.',
      };

    case 'OPEN_WIFI_SETTINGS':
      next.lastOpenedSettingsPage = 'Settings.ACTION_WIFI_SETTINGS';
      return {
        state: next,
        context: nextCtx,
        apiTrace: 'Intent(Settings.ACTION_WIFI_SETTINGS) -> startActivity',
        ar: 'تم فتح إعدادات Wi-Fi الرسمية.',
        en: 'Opened official Wi-Fi settings panel.',
      };

    case 'OPEN_BLUETOOTH_SETTINGS':
      next.lastOpenedSettingsPage = 'Settings.ACTION_BLUETOOTH_SETTINGS';
      return {
        state: next,
        context: nextCtx,
        apiTrace: 'Intent(Settings.ACTION_BLUETOOTH_SETTINGS) -> startActivity',
        ar: 'تم فتح إعدادات البلوتوث الرسمية.',
        en: 'Opened official Bluetooth settings panel.',
      };

    case 'OPEN_MOBILE_DATA_SETTINGS':
      next.lastOpenedSettingsPage = 'Settings.ACTION_DATA_ROAMING_SETTINGS';
      return {
        state: next,
        context: nextCtx,
        apiTrace: 'Intent(Settings.ACTION_DATA_ROAMING_SETTINGS) -> startActivity',
        ar: 'تم فتح إعدادات بيانات الهاتف.',
        en: 'Opened Mobile Data settings.',
      };

    case 'OPEN_HOTSPOT_SETTINGS':
      next.lastOpenedSettingsPage = 'Settings.ACTION_WIRELESS_SETTINGS';
      return {
        state: next,
        context: nextCtx,
        apiTrace: 'Intent(Settings.ACTION_WIRELESS_SETTINGS) -> startActivity',
        ar: 'تم فتح إعدادات الشبكة ونقطة الاتصال.',
        en: 'Opened Hotspot / Wireless settings.',
      };

    case 'OPEN_AIRPLANE_SETTINGS':
      next.lastOpenedSettingsPage = 'Settings.ACTION_AIRPLANE_MODE_SETTINGS';
      return {
        state: next,
        context: nextCtx,
        apiTrace: 'Intent(Settings.ACTION_AIRPLANE_MODE_SETTINGS) -> startActivity',
        ar: 'تم فتح إعدادات وضع الطيران.',
        en: 'Opened Airplane Mode settings.',
      };

    case 'OPEN_BATTERY_SETTINGS':
      next.lastOpenedSettingsPage = 'Intent.ACTION_POWER_USAGE_SUMMARY';
      return {
        state: next,
        context: nextCtx,
        apiTrace: 'Intent(Intent.ACTION_POWER_USAGE_SUMMARY) -> startActivity',
        ar: 'تم فتح إعدادات البطارية.',
        en: 'Opened Battery settings.',
      };

    case 'OPEN_DISPLAY_SETTINGS':
      next.lastOpenedSettingsPage = 'Settings.ACTION_DISPLAY_SETTINGS';
      return {
        state: next,
        context: nextCtx,
        apiTrace: 'Intent(Settings.ACTION_DISPLAY_SETTINGS) -> startActivity',
        ar: 'تم فتح إعدادات الشاشة.',
        en: 'Opened Display settings.',
      };

    case 'OPEN_SECURITY_SETTINGS':
      next.lastOpenedSettingsPage = 'Settings.ACTION_SECURITY_SETTINGS';
      return {
        state: next,
        context: nextCtx,
        apiTrace: 'Intent(Settings.ACTION_SECURITY_SETTINGS) -> startActivity',
        ar: 'تم فتح إعدادات الأمان والخصوصية.',
        en: 'Opened Security settings.',
      };

    case 'OPEN_APP_SETTINGS':
      next.lastOpenedSettingsPage = 'Settings.ACTION_APPLICATION_SETTINGS';
      return {
        state: next,
        context: nextCtx,
        apiTrace: 'Intent(Settings.ACTION_APPLICATION_SETTINGS) -> startActivity',
        ar: 'تم فتح إعدادات التطبيقات.',
        en: 'Opened Application settings.',
      };

    case 'OPEN_APP': {
      const check = checkInstalledApp(apps, cmd.target);
      if (!check.found || !check.app) {
        return {
          state,
          context,
          failed: true,
          apiTrace: `PackageManager.queryIntentActivities("${cmd.target || ''}") -> Not Installed`,
          ar: `التطبيق "${cmd.target || 'المطلوب'}" غير مثبت على الهاتف.`,
          en: `Application "${cmd.target || 'requested'}" is not installed on this device.`,
        };
      }
      next.activeApp = check.app.nameAr;
      next.activeChatContact = null;
      nextCtx.lastAppOpened = check.app.nameAr;
      return {
        state: next,
        context: nextCtx,
        apiTrace: `PackageManager.getLaunchIntentForPackage("${check.app.packageName}") -> startActivity`,
        ar: `تم فتح ${check.app.nameAr}.`,
        en: `Launched ${check.app.nameEn} (${check.app.packageName}).`,
      };
    }

    case 'OPEN_CHAT': {
      if (!nextCtx.lastAppOpened || !nextCtx.lastAppOpened.includes('واتساب')) {
        return {
          state,
          context,
          failed: true,
          apiTrace: 'ContextCheck(lastAppOpened) -> Missing WhatsApp context',
          ar: 'يرجى تحديد التطبيق أولاً (مثل: افتح واتساب) قبل طلب فتح محادثة.',
          en: 'Please specify the app first (e.g., Open WhatsApp) before opening a chat.',
        };
      }
      if (!cmd.target) {
        return {
          state,
          context,
          failed: true,
          apiTrace: 'ContactLookup -> Missing target contact name',
          ar: 'لم يتم تحديد اسم جهة الاتصال بوضوح.',
          en: 'Contact name was not specified.',
        };
      }
      next.activeChatContact = cmd.target;
      nextCtx.lastContactMentioned = cmd.target;
      return {
        state: next,
        context: nextCtx,
        apiTrace: `Intent(ACTION_VIEW, "https://wa.me/...") -> WhatsApp`,
        ar: `تم فتح محادثة ${cmd.target} داخل واتساب.`,
        en: `Opened ${cmd.target}'s chat in WhatsApp.`,
      };
    }

    case 'GO_HOME':
      next.activeApp = null;
      next.cameraActive = false;
      next.activeChatContact = null;
      return {
        state: next,
        context: nextCtx,
        apiTrace: 'Intent(Intent.ACTION_MAIN).addCategory(Intent.CATEGORY_HOME) -> startActivity',
        ar: 'تم الانتقال إلى الشاشة الرئيسية.',
        en: 'Opened Home Screen via Intent.CATEGORY_HOME.',
      };

    case 'OPEN_RECENT_APPS':
      next.lastOpenedSettingsPage = 'GLOBAL_ACTION_RECENTS';
      return {
        state: next,
        context: nextCtx,
        apiTrace: 'AccessibilityService.performGlobalAction(GLOBAL_ACTION_RECENTS)',
        ar: 'تم عرض التطبيقات المستخدمة حديثاً.',
        en: 'Recent apps opened via AccessibilityService.',
      };

    case 'OPEN_NOTIFICATIONS':
      next.lastOpenedSettingsPage = 'GLOBAL_ACTION_NOTIFICATIONS';
      return {
        state: next,
        context: nextCtx,
        apiTrace: 'AccessibilityService.performGlobalAction(GLOBAL_ACTION_NOTIFICATIONS)',
        ar: 'تم فتح لوحة الإشعارات.',
        en: 'Notification shade opened via AccessibilityService.',
      };

    case 'MEDIA_PLAY':
      next.mediaPlaying = true;
      return {
        state: next,
        context: nextCtx,
        apiTrace: 'AudioManager.dispatchMediaKeyEvent(KEYCODE_MEDIA_PLAY)',
        ar: 'تم تشغيل الموسيقى.',
        en: 'Music playback started.',
      };

    case 'MEDIA_PAUSE':
      next.mediaPlaying = false;
      return {
        state: next,
        context: nextCtx,
        apiTrace: 'AudioManager.dispatchMediaKeyEvent(KEYCODE_MEDIA_PAUSE)',
        ar: 'تم إيقاف الموسيقى مؤقتاً.',
        en: 'Music playback paused.',
      };

    case 'MEDIA_NEXT':
      next.mediaPlaying = true;
      next.currentTrack = 'المقطع الصوتي التالي';
      return {
        state: next,
        context: nextCtx,
        apiTrace: 'AudioManager.dispatchMediaKeyEvent(KEYCODE_MEDIA_NEXT)',
        ar: 'تم الانتقال للمقطع التالي.',
        en: 'Skipped to next track.',
      };

    case 'MEDIA_PREVIOUS':
      next.mediaPlaying = true;
      next.currentTrack = 'المقطع الصوتي السابق';
      return {
        state: next,
        context: nextCtx,
        apiTrace: 'AudioManager.dispatchMediaKeyEvent(KEYCODE_MEDIA_PREVIOUS)',
        ar: 'تم الرجوع للمقطع السابق.',
        en: 'Returned to previous track.',
      };

    case 'RECORD_AUDIO':
      next.audioRecording = !next.audioRecording;
      return {
        state: next,
        context: nextCtx,
        apiTrace: 'MediaRecorder(AudioSource.MIC)',
        ar: next.audioRecording ? 'تم بدء تسجيل الصوت بموافقتك.' : 'تم إيقاف تسجيل الصوت.',
        en: next.audioRecording ? 'Audio recording started.' : 'Audio recording stopped.',
      };

    case 'CALL_CONTACT': {
      const contact = contacts.find((c) => c.nameAr === cmd.target);
      const display = contact ? `${contact.nameAr} (${contact.phone})` : cmd.target || 'غير محدد';
      next.activeApp = `واجهة الاتصال — ${display}`;
      return {
        state: next,
        context: nextCtx,
        apiTrace: `Intent(ACTION_DIAL / ACTION_CALL, "tel:${contact?.phone || ''}") -> startActivity`,
        ar: `تم فتح الاتصال بـ ${display} بعد تأكيدك.`,
        en: `Initiated call to ${contact ? contact.nameEn : display} after confirmation.`,
        securityNote: {
          id: makeId('sec'),
          timestamp: now.toISOString(),
          severity: 'info',
          eventAr: `تأكيد اتصال آمن بـ ${display}`,
          eventEn: `Confirmed safe call to ${display}`,
          detail: cmd.segment,
        },
      };
    }

    case 'COMPOSE_MESSAGE': {
      const contact = contacts.find((c) => c.nameAr === cmd.target);
      const recipient = contact ? contact.nameAr : cmd.target || 'مستلم غير محدد';
      const body = cmd.messageBody || 'مرحباً، تم تجهيز هذه الرسالة صوتياً للمراجعة.';
      next.activeApp = 'الرسائل';
      next.messageDraft = { recipient, body };
      return {
        state: next,
        context: nextCtx,
        apiTrace: `Intent(ACTION_SENDTO, "smsto:${contact?.phone || ''}") -> startActivity`,
        ar: `تم فتح تطبيق الرسائل مع تجهيز المسودة إلى ${recipient} للمراجعة.`,
        en: `Opened Messages draft to ${recipient} for manual review.`,
      };
    }

    case 'QUERY_TIME': {
      const timeStr = now.toLocaleTimeString('ar-EG', { hour: '2-digit', minute: '2-digit' });
      const timeEn = now.toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' });
      return {
        state: next,
        context: nextCtx,
        apiTrace: 'java.text.SimpleDateFormat("hh:mm a")',
        ar: `الساعة الآن ${timeStr}.`,
        en: `The time is ${timeEn}.`,
      };
    }

    case 'QUERY_DATE': {
      const dateStr = now.toLocaleDateString('ar-EG', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' });
      const dateEn = now.toLocaleDateString('en-US', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' });
      return {
        state: next,
        context: nextCtx,
        apiTrace: 'java.text.SimpleDateFormat("EEEE d MMMM yyyy")',
        ar: `تاريخ اليوم: ${dateStr}.`,
        en: `Today is ${dateEn}.`,
      };
    }

    case 'QUERY_BATTERY':
      return {
        state: next,
        context: nextCtx,
        apiTrace: 'BatteryManager(ACTION_BATTERY_CHANGED -> EXTRA_LEVEL / EXTRA_STATUS)',
        ar: `نسبة البطارية ${next.batteryLevel}% (${next.isCharging ? 'قيد الشحن' : 'غير متصل بالشاحن'}).`,
        en: `Battery is at ${next.batteryLevel}% (${next.isCharging ? 'charging' : 'discharging'}).`,
      };

    case 'QUERY_STORAGE':
      return {
        state: next,
        context: nextCtx,
        apiTrace: 'StatFs(Environment.getDataDirectory().path)',
        ar: `المساحة المتاحة ${next.storageAvailableGb} جيجابايت من أصل ${next.storageTotalGb} جيجابايت.`,
        en: `${next.storageAvailableGb} GB available out of ${next.storageTotalGb} GB.`,
      };

    case 'QUERY_DEVICE_INFO':
      return {
        state: next,
        context: nextCtx,
        apiTrace: 'android.os.Build + BatteryManager + StatFs',
        ar: `تشغيل محلي بدون إنترنت · البطارية ${next.batteryLevel}% · التخزين المتاح ${next.storageAvailableGb} جيجابايت.`,
        en: `Offline Local · Battery ${next.batteryLevel}% · Free Storage ${next.storageAvailableGb} GB.`,
      };

    default:
      return {
        state: next,
        context: nextCtx,
        failed: true,
        apiTrace: 'CommandParser -> UNKNOWN',
        ar: 'لم أتعرف على هذا الأمر بشكل موثوق.',
        en: 'Command was not reliably recognized.',
      };
  }
}

function shouldConfirm(cmd: ParsedCommand, settings: AssistantSettings): boolean {
  if (cmd.intent === 'CALL_CONTACT') return settings.requireConfirmForCalls;
  if (cmd.intent === 'COMPOSE_MESSAGE') return settings.requireConfirmForMessages;
  if (cmd.intent === 'DND_ON') return settings.requireConfirmForDnd;
  return cmd.requiresConfirmation;
}

function buildConfirmationPrompt(cmd: ParsedCommand): { ar: string; en: string } {
  switch (cmd.intent) {
    case 'CALL_CONTACT':
      return {
        ar: cmd.target ? `هل تريد الاتصال بـ ${cmd.target}؟` : 'لم يتم تحديد اسم جهة الاتصال. هل تريد فتح شاشة الاتصال؟',
        en: cmd.target ? `Do you want to call ${cmd.target}?` : 'Contact not specified. Open the dialer?',
      };
    case 'COMPOSE_MESSAGE':
      return {
        ar: `هل تريد تجهيز رسالة إلى ${cmd.target || 'المستلم'} ومراجعتها قبل الإرسال؟`,
        en: `Do you want to prepare a message draft to ${cmd.target || 'the recipient'} for review?`,
      };
    case 'DND_ON':
      return {
        ar: 'هل تريد تفعيل وضع عدم الإزعاج وكتم الإشعارات؟',
        en: 'Do you want to enable Do Not Disturb mode?',
      };
    case 'CUSTOM_MACRO':
      return {
        ar: `هل تريد تنفيذ الأمر المخصص "${cmd.target}"؟`,
        en: `Do you want to run custom macro "${cmd.target}"?`,
      };
    default:
      return {
        ar: 'هذا الإجراء حساس، هل تؤكد التنفيذ؟',
        en: 'This action is sensitive. Confirm execution?',
      };
  }
}

export function executeVoiceCommand(
  rawInput: string,
  deviceState: DeviceSandboxState,
  context: AssistantContext,
  apps: InstalledApp[],
  contacts: ContactItem[],
  customCommands: CustomCommand[],
  permissions: PermissionState[],
  settings: AssistantSettings,
  now: Date = new Date(),
  triggeredByMicrophone = false,
): ExecutionOutcome {
  const securityEvents: SecurityAuditEntry[] = [];

  if (settings.micKillSwitch && triggeredByMicrophone) {
    const ar = 'مفتاح إيقاف الميكروفون مُفعّل؛ تم حظر الالتقاط الصوتي الفوري.';
    const en = 'Microphone Kill Switch is active; voice capture was blocked.';
    securityEvents.push({
      id: makeId('sec'),
      timestamp: now.toISOString(),
      severity: 'blocked',
      eventAr: 'حظر استماع صوتي بسبب تفعيل مفتاح إيقاف الميكروفون',
      eventEn: 'Blocked microphone execution while Mic Kill Switch is ON',
      detail: 'micKillSwitch=true',
    });
    return {
      nextDeviceState: deviceState,
      nextContext: context,
      logEntry: {
        id: makeId('log'),
        timestamp: now.toISOString(),
        rawInput: '[محجوب بمفتاح الميكروفون]',
        normalizedInput: '',
        intents: ['UNKNOWN'],
        status: 'blocked_permission',
        responseAr: ar,
        responseEn: en,
        usedOffline: true,
      },
      securityEvents,
      spokenResponseAr: ar,
      spokenResponseEn: en,
      emergencyStopped: false,
    };
  }

  const unsafeMatch = detectUnsafeSecurityPattern(rawInput);
  if (unsafeMatch) {
    const safeSample = redactSensitiveNumbers(sanitizeVoiceInput(rawInput));
    const ar = 'تم حظر الأمر أمنياً لاحتوائه على طلب غير آمن أو محاولة تسجيل مخفي/تجاوز حماية.';
    const en = 'Command blocked by Digital Security Guard (unsafe/covert/bypass pattern detected).';
    securityEvents.push({
      id: makeId('sec'),
      timestamp: now.toISOString(),
      severity: 'blocked',
      eventAr: `حظر أمر يحتوي نمطاً غير آمن (${unsafeMatch})`,
      eventEn: `Blocked unsafe command pattern (${unsafeMatch})`,
      detail: safeSample,
    });
    return {
      nextDeviceState: deviceState,
      nextContext: context,
      logEntry: {
        id: makeId('log'),
        timestamp: now.toISOString(),
        rawInput: safeSample,
        normalizedInput: '',
        intents: ['UNKNOWN'],
        status: 'rejected_unknown',
        responseAr: ar,
        responseEn: en,
        usedOffline: true,
      },
      securityEvents,
      spokenResponseAr: ar,
      spokenResponseEn: en,
      emergencyStopped: false,
    };
  }

  const cleanInput = sanitizeVoiceInput(rawInput);
  const { wakeWordMatched, strippedText } = extractWakeWord(cleanInput, settings.wakeWord);
  const normalized = normalizeText(strippedText);

  if (!normalized) {
    const ar = wakeWordMatched
      ? `تم سماع كلمة التنبيه "${wakeWordMatched}". قل أمرك مباشرة مثل: افتح الكاميرا.`
      : 'لم يتم استقبال نص صوتي واضح.';
    const en = wakeWordMatched
      ? `Wake word "${wakeWordMatched}" detected. Speak your command directly, e.g., open camera.`
      : 'No clear voice input received.';
    return {
      nextDeviceState: deviceState,
      nextContext: context,
      logEntry: {
        id: makeId('log'),
        timestamp: now.toISOString(),
        rawInput: redactSensitiveNumbers(cleanInput),
        normalizedInput: '',
        intents: ['UNKNOWN'],
        status: 'rejected_unknown',
        responseAr: ar,
        responseEn: en,
        usedOffline: true,
        wakeWordMatched,
      },
      securityEvents,
      spokenResponseAr: ar,
      spokenResponseEn: en,
      emergencyStopped: false,
    };
  }

  // Handle pending confirmation
  if (context.pendingConfirmation) {
    const firstParsed = parseUtterance(rawInput, apps, contacts, customCommands, context, settings.wakeWord)[0];
    if (firstParsed?.intent === 'CONFIRM_NO') {
      securityEvents.push({
        id: makeId('sec'),
        timestamp: now.toISOString(),
        severity: 'info',
        eventAr: `تم إلغاء الإجراء الحساس بناءً على رفض المستخدم (${context.pendingConfirmation.intent})`,
        eventEn: `Cancelled sensitive action by user (${context.pendingConfirmation.intent})`,
        detail: rawInput,
      });
      return {
        nextDeviceState: deviceState,
        nextContext: { ...context, pendingConfirmation: null },
        logEntry: {
          id: makeId('log'),
          timestamp: now.toISOString(),
          rawInput,
          normalizedInput: normalized,
          intents: ['CONFIRM_NO'],
          status: 'cancelled',
          responseAr: 'تم إلغاء العملية.',
          responseEn: 'Operation cancelled.',
          usedOffline: true,
          wakeWordMatched,
        },
        securityEvents,
        spokenResponseAr: 'تم إلغاء العملية.',
        spokenResponseEn: 'Operation cancelled.',
        emergencyStopped: false,
      };
    }

    if (firstParsed?.intent === 'CONFIRM_YES') {
      const pending = context.pendingConfirmation;
      const confirmedCmd: ParsedCommand = {
        segment: pending.rawInput,
        intent: pending.intent,
        target: pending.targetName,
        messageBody: pending.messageBody,
        confidence: 1,
        requiresConfirmation: false,
        requiredPermission:
          pending.intent === 'CALL_CONTACT' || pending.intent === 'COMPOSE_MESSAGE'
            ? 'contacts'
            : pending.intent === 'DND_ON'
              ? 'dnd_policy'
              : undefined,
      };
      const clearedContext: AssistantContext = { ...context, pendingConfirmation: null };
      const res = applySingleAction(confirmedCmd, deviceState, clearedContext, apps, contacts, permissions, now);
      if (res.securityNote) securityEvents.push(res.securityNote);

      return {
        nextDeviceState: res.state,
        nextContext: res.context,
        logEntry: {
          id: makeId('log'),
          timestamp: now.toISOString(),
          rawInput,
          normalizedInput: normalized,
          intents: [pending.intent],
          status: res.blockedPermission ? 'blocked_permission' : res.failed ? 'error' : 'executed',
          responseAr: res.ar,
          responseEn: res.en,
          usedOffline: true,
          androidApiTrace: [res.apiTrace],
          wakeWordMatched,
        },
        securityEvents,
        spokenResponseAr: res.ar,
        spokenResponseEn: res.en,
        emergencyStopped: false,
      };
    }
  }

  const parsedQueue = parseUtterance(
    rawInput,
    apps,
    contacts,
    customCommands,
    { ...context, pendingConfirmation: null },
    settings.wakeWord,
  );

  const expandedQueue: ParsedCommand[] = [];
  for (const item of parsedQueue) {
    if (item.intent === 'CUSTOM_MACRO' && item.customCommandId) {
      const macro = customCommands.find((m) => m.id === item.customCommandId);
      if (macro) {
        for (const act of macro.actions) {
          expandedQueue.push({
            segment: `${macro.triggerPhraseAr}: ${act.labelAr}`,
            intent: act.intent,
            target: act.target,
            confidence: item.confidence,
            requiresConfirmation: macro.requiresConfirmation && (act.intent === 'DND_ON' || act.intent === 'CALL_CONTACT'),
            requiredPermission:
              act.intent === 'DND_ON'
                ? 'dnd_policy'
                : act.intent === 'BRIGHTNESS_LOW' || act.intent === 'BRIGHTNESS_DOWN' || act.intent === 'BRIGHTNESS_UP'
                  ? 'write_settings'
                  : undefined,
          });
        }
      }
    } else {
      expandedQueue.push(item);
    }
  }

  if (expandedQueue.some((c) => c.intent === 'EMERGENCY_STOP')) {
    securityEvents.push({
      id: makeId('sec'),
      timestamp: now.toISOString(),
      severity: 'warning',
      eventAr: 'تفعيل زر إيقاف الطوارئ الصوتي وإيقاف جميع العمليات',
      eventEn: 'Voice Emergency Stop triggered; halted listening and cleared pending actions',
      detail: rawInput,
    });
    return {
      nextDeviceState: { ...deviceState, audioRecording: false },
      nextContext: { ...context, pendingConfirmation: null },
      logEntry: {
        id: makeId('log'),
        timestamp: now.toISOString(),
        rawInput,
        normalizedInput: normalized,
        intents: ['EMERGENCY_STOP'],
        status: 'executed',
        responseAr: 'تم إيقاف الطوارئ وإغلاق الاستماع وإلغاء أي أوامر معلقة.',
        responseEn: 'Emergency stop activated: listening halted and pending actions cleared.',
        usedOffline: true,
        wakeWordMatched,
      },
      securityEvents,
      spokenResponseAr: 'تم إيقاف الطوارئ وإغلاق الاستماع وإلغاء أي أوامر معلقة.',
      spokenResponseEn: 'Emergency stop activated: listening halted and pending actions cleared.',
      emergencyStopped: true,
    };
  }

  if (expandedQueue.length === 0 || expandedQueue.every((c) => c.intent === 'UNKNOWN')) {
    securityEvents.push({
      id: makeId('sec'),
      timestamp: now.toISOString(),
      severity: 'warning',
      eventAr: 'تم رفض أمر غير معروف لمنع التنفيذ الخاطئ',
      eventEn: 'Rejected unknown command to prevent unintended action',
      detail: rawInput,
    });
    const ar = 'عذراً، لم أفهم هذا الأمر بوضوح. جرب: "يا AHG افتح الكاميرا" أو "افتح الإعدادات".';
    const en = 'Sorry, command not recognized. Try "Hey AHG open camera" or "open settings".';
    return {
      nextDeviceState: deviceState,
      nextContext: context,
      logEntry: {
        id: makeId('log'),
        timestamp: now.toISOString(),
        rawInput,
        normalizedInput: normalized,
        intents: ['UNKNOWN'],
        status: 'rejected_unknown',
        responseAr: ar,
        responseEn: en,
        usedOffline: true,
        wakeWordMatched,
      },
      securityEvents,
      spokenResponseAr: ar,
      spokenResponseEn: en,
      emergencyStopped: false,
    };
  }

  let runningState = deviceState;
  let runningContext: AssistantContext = { ...context, pendingConfirmation: null };
  const responsesAr: string[] = [];
  const responsesEn: string[] = [];
  const apiTraces: string[] = [];
  let blockedAny = false;
  let failedAny = false;

  for (let i = 0; i < expandedQueue.length; i++) {
    const cmd = expandedQueue[i];
    if (cmd.intent === 'UNKNOWN') continue;

    if (shouldConfirm(cmd, settings)) {
      if (cmd.requiredPermission && !hasPermission(permissions, cmd.requiredPermission)) {
        const pAr = getPermissionName(permissions, cmd.requiredPermission, 'ar');
        const pEn = getPermissionName(permissions, cmd.requiredPermission, 'en');
        responsesAr.push(`تعذر تنفيذ "${cmd.segment}" لأن صلاحية "${pAr}" مرفوضة.`);
        responsesEn.push(`Blocked "${cmd.segment}" because "${pEn}" permission is denied.`);
        blockedAny = true;
        continue;
      }

      const prompt = buildConfirmationPrompt(cmd);
      runningContext.pendingConfirmation = {
        id: makeId('confirm'),
        rawInput: cmd.segment,
        intent: cmd.intent,
        targetName: cmd.target || '',
        messageBody: cmd.messageBody,
        promptAr: prompt.ar,
        promptEn: prompt.en,
        remainingQueue: expandedQueue.slice(i + 1),
      };

      const prefixAr = responsesAr.length > 0 ? `${responsesAr.join(' ')} ` : '';
      const prefixEn = responsesEn.length > 0 ? `${responsesEn.join(' ')} ` : '';

      return {
        nextDeviceState: runningState,
        nextContext: runningContext,
        logEntry: {
          id: makeId('log'),
          timestamp: now.toISOString(),
          rawInput,
          normalizedInput: normalized,
          intents: expandedQueue.map((c) => c.intent),
          status: 'awaiting_confirmation',
          responseAr: `${prefixAr}${prompt.ar}`,
          responseEn: `${prefixEn}${prompt.en}`,
          usedOffline: true,
          androidApiTrace: apiTraces,
          wakeWordMatched,
        },
        securityEvents,
        spokenResponseAr: `${prefixAr}${prompt.ar}`,
        spokenResponseEn: `${prefixEn}${prompt.en}`,
        emergencyStopped: false,
      };
    }

    const res = applySingleAction(cmd, runningState, runningContext, apps, contacts, permissions, now);
    runningState = res.state;
    runningContext = res.context;
    if (res.blockedPermission) blockedAny = true;
    if (res.failed) failedAny = true;
    if (res.securityNote) securityEvents.push(res.securityNote);
    responsesAr.push(res.ar);
    responsesEn.push(res.en);
    apiTraces.push(res.apiTrace);
  }

  const finalAr = formatPersonaReply(responsesAr.join(' '), settings.voicePersona, 'ar');
  const finalEn = formatPersonaReply(responsesEn.join(' '), settings.voicePersona, 'en');

  return {
    nextDeviceState: runningState,
    nextContext: runningContext,
    logEntry: {
      id: makeId('log'),
      timestamp: now.toISOString(),
      rawInput: redactSensitiveNumbers(cleanInput),
      normalizedInput: normalized,
      intents: expandedQueue.map((c) => c.intent),
      status: blockedAny ? 'blocked_permission' : failedAny ? 'error' : 'executed',
      responseAr: redactSensitiveNumbers(finalAr),
      responseEn: redactSensitiveNumbers(finalEn),
      usedOffline: true,
      androidApiTrace: apiTraces,
      wakeWordMatched,
    },
    securityEvents,
    spokenResponseAr: finalAr,
    spokenResponseEn: finalEn,
    emergencyStopped: false,
  };
}
