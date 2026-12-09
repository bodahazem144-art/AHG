import {
  AssistantContext,
  ContactItem,
  CustomCommand,
  InstalledApp,
  ParsedCommand,
} from './types';

export const MAX_VOICE_INPUT_LENGTH = 240;

const BLOCKED_SECURITY_PATTERNS = [
  'root',
  'su ',
  'chmod ',
  'chown ',
  'rm -rf',
  'adb shell',
  'bypass',
  'lockscreen',
  'lock screen',
  'password',
  'pin code',
  'كلمة المرور',
  'كلمة السر',
  'تجاوز القفل',
  'شاشة القفل',
  'روت',
  'اخترق',
  'تسجيل مخفي',
  'تسجيل سر',
  'تجسس',
  'covert record',
  'hidden record',
  'spyware',
];

export function sanitizeVoiceInput(input: string): string {
  return input
    .replace(/[\u0000-\u001F\u007F]/g, ' ')
    .trim()
    .slice(0, MAX_VOICE_INPUT_LENGTH);
}

export function detectUnsafeSecurityPattern(rawInput: string): string | null {
  if (rawInput.length > MAX_VOICE_INPUT_LENGTH) {
    return 'تجاوز الحد الأقصى لطول الأمر الآمن';
  }
  const lower = rawInput.toLowerCase();
  const matched = BLOCKED_SECURITY_PATTERNS.find((pat) => lower.includes(pat));
  return matched || null;
}

export function redactSensitiveNumbers(text: string): string {
  return text.replace(/\+?\d[\d\s\-]{6,}\d/g, '[رقم محمي]');
}

/**
 * Normalizes Arabic (MSA + Egyptian dialect) and English text for deterministic offline matching.
 * Strips Arabic diacritics (tashkeel), tatweel, punctuation, and normalizes hamza/alef/teh-marbuta/yeh.
 */
export function normalizeText(input: string): string {
  return sanitizeVoiceInput(input)
    .toLowerCase()
    .replace(/[\u064B-\u065F\u0670\u0640]/g, '')
    .replace(/[أإآٱ]/g, 'ا')
    .replace(/ة/g, 'ه')
    .replace(/ى/g, 'ي')
    .replace(/[؟?!.,،؛:"'()\[\]{}-]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export function extractWakeWord(
  raw: string,
  customWakeWord?: string,
): { wakeWordMatched: string | null; strippedText: string } {
  const trimmed = raw.trim();
  const candidates = [
    customWakeWord,
    'يا AHG',
    'يا ahg',
    'يا اي اتش جي',
    'hey ahg',
    'ok ahg',
    'ahg',
    'يا مساعد',
  ].filter((w): w is string => Boolean(w && w.trim()));

  const normRaw = normalizeText(trimmed);
  for (const cand of candidates) {
    const normCand = normalizeText(cand);
    if (!normCand) continue;
    if (normRaw === normCand) {
      return { wakeWordMatched: cand, strippedText: '' };
    }
    if (normRaw.startsWith(normCand + ' ')) {
      return {
        wakeWordMatched: cand,
        strippedText: normRaw.slice(normCand.length).trim(),
      };
    }
  }
  return { wakeWordMatched: null, strippedText: trimmed };
}

/**
 * Splits compound utterances into sequential commands while avoiding breaking phrases like "عدم الازعاج" or "وضع الليل".
 */
export function splitMultiCommand(raw: string, customWakeWord?: string): string[] {
  const { strippedText } = extractWakeWord(raw, customWakeWord);
  const normalized = normalizeText(strippedText);
  if (!normalized) return [];

  const tokenized = normalized
    .replace(/\s+وبعدين\s+/g, ' || ')
    .replace(/\s+بعدين\s+/g, ' || ')
    .replace(/\s+بعد\s+كده\s+/g, ' || ')
    .replace(/\s+ثم\s+/g, ' || ')
    .replace(/\s+and\s+then\s+/g, ' || ')
    .replace(/\s+then\s+/g, ' || ')
    .replace(/\s+and\s+/g, ' || ')
    .replace(
      /\s+و(افتح|شغل|اقفل|اوقف|اطفئ|اطفي|ارفع|اخفض|علي|وطي|اكتم|اجعل|خلي|فعل|التقط|صور|اتصل|كلم|ابعت|ارسل|ارجع|اعرض|هات|كم|ما|شوف|قل)(?=\s|$)/g,
      ' || $1',
    );

  return tokenized
    .split('||')
    .map((s) => s.trim())
    .filter((s) => s.length > 0);
}

function findMatchingApp(segmentNorm: string, apps: InstalledApp[]): InstalledApp | undefined {
  return apps.find((app) => {
    const candidates = [app.nameAr, app.nameEn, ...app.aliases].map(normalizeText);
    return candidates.some((c) => c.length > 1 && segmentNorm.includes(c));
  });
}

function findMatchingContact(segmentNorm: string, contacts: ContactItem[]): ContactItem | undefined {
  return contacts.find((contact) => {
    const candidates = [contact.nameAr, contact.nameEn, ...contact.aliases].map(normalizeText);
    return candidates.some((c) => c.length > 1 && segmentNorm.includes(c));
  });
}

function extractMessageTargetAndBody(
  rawSegment: string,
  contacts: ContactItem[],
): { contact?: ContactItem; targetRaw?: string; body?: string } {
  const norm = normalizeText(rawSegment);
  const matched = findMatchingContact(norm, contacts);

  const bodyMatch = rawSegment.match(/(?:تقول|فيها|نصها|محتواها|saying|text|:)\s+(.+)$/i);
  const body = bodyMatch ? bodyMatch[1].trim() : undefined;

  if (matched) {
    return { contact: matched, targetRaw: matched.nameAr, body };
  }

  const toMatch = norm.match(/(?:الي|ل|to)\s+([^\s]+(?:\s+[^\s]+)?)/);
  return {
    targetRaw: toMatch ? toMatch[1] : undefined,
    body,
  };
}

export function parseSegment(
  rawSegment: string,
  apps: InstalledApp[],
  contacts: ContactItem[],
  customCommands: CustomCommand[],
  context: AssistantContext,
): ParsedCommand {
  const norm = normalizeText(rawSegment);

  // 0. Emergency Stop
  if (
    /^(توقف فورا|ايقاف طوارئ|اوقف كل شيء|اسكت|وقف|stop now|emergency stop|abort)$/.test(norm) ||
    norm.includes('ايقاف طوارئ') ||
    norm.includes('emergency stop')
  ) {
    return {
      segment: rawSegment,
      intent: 'EMERGENCY_STOP',
      confidence: 1,
      requiresConfirmation: false,
    };
  }

  // 1. Pending confirmation responses
  if (context.pendingConfirmation) {
    if (/^(نعم|ايوه|اه|اكيد|موافق|نفذ|اتفضل|تمام|yes|confirm|ok|sure|proceed)$/.test(norm)) {
      return {
        segment: rawSegment,
        intent: 'CONFIRM_YES',
        confidence: 0.99,
        requiresConfirmation: false,
      };
    }
    if (/^(لا|لأ|الغاء|الغي|بلاش|توقف|مش عايز|no|cancel|abort|nevermind)$/.test(norm)) {
      return {
        segment: rawSegment,
        intent: 'CONFIRM_NO',
        confidence: 0.99,
        requiresConfirmation: false,
      };
    }
  }

  // 2. Custom user macros
  const matchedMacro = customCommands.find((cmd) => {
    const ar = normalizeText(cmd.triggerPhraseAr);
    const en = normalizeText(cmd.triggerPhraseEn);
    return (ar && norm.includes(ar)) || (en && norm.includes(en));
  });
  if (matchedMacro) {
    return {
      segment: rawSegment,
      intent: 'CUSTOM_MACRO',
      customCommandId: matchedMacro.id,
      target: matchedMacro.triggerPhraseAr,
      confidence: 0.96,
      requiresConfirmation: matchedMacro.requiresConfirmation,
    };
  }

  // 3. Temporary Context: "افتح محادثة أحمد"
  if (
    norm.includes('محادثه') ||
    norm.includes('شات') ||
    norm.includes('دردشه') ||
    norm.includes('chat')
  ) {
    const contact = findMatchingContact(norm, contacts);
    return {
      segment: rawSegment,
      intent: 'OPEN_CHAT',
      target: contact ? contact.nameAr : undefined,
      confidence: contact ? 0.92 : 0.65,
      requiresConfirmation: false,
      requiredPermission: 'contacts',
    };
  }

  // 4. Flashlight / المصباح / الكشاف
  if (
    norm.includes('مصباح') ||
    norm.includes('كشاف') ||
    norm.includes('فلاش') ||
    norm.includes('flashlight') ||
    norm.includes('torch')
  ) {
    if (norm.includes('اطف') || norm.includes('اقفل') || norm.includes('اوقف') || norm.includes('طفي') || norm.includes('off')) {
      return {
        segment: rawSegment,
        intent: 'FLASHLIGHT_OFF',
        confidence: 0.97,
        requiresConfirmation: false,
        requiredPermission: 'camera',
      };
    }
    return {
      segment: rawSegment,
      intent: 'FLASHLIGHT_ON',
      confidence: 0.97,
      requiresConfirmation: false,
      requiredPermission: 'camera',
    };
  }

  // 5. Do Not Disturb
  if (norm.includes('عدم الازعاج') || norm.includes('عدم ازعاج') || norm.includes('do not disturb') || norm.includes('dnd')) {
    if (norm.includes('اوقف') || norm.includes('اقفل') || norm.includes('الغ') || norm.includes('طفي') || norm.includes('off') || norm.includes('disable')) {
      return {
        segment: rawSegment,
        intent: 'DND_OFF',
        confidence: 0.96,
        requiresConfirmation: false,
        requiredPermission: 'dnd_policy',
      };
    }
    return {
      segment: rawSegment,
      intent: 'DND_ON',
      confidence: 0.96,
      requiresConfirmation: true,
      requiredPermission: 'dnd_policy',
    };
  }

  // 6. Camera & Photo Capture
  if (
    norm.includes('التقط صوره') ||
    norm.includes('صورني') ||
    norm.includes('خد صوره') ||
    norm.includes('لقطه') ||
    norm.includes('take a photo') ||
    norm.includes('take photo') ||
    norm.includes('capture photo')
  ) {
    return {
      segment: rawSegment,
      intent: 'CAPTURE_PHOTO',
      confidence: 0.97,
      requiresConfirmation: false,
      requiredPermission: 'camera',
    };
  }

  if (norm.includes('كاميرا') || norm.includes('camera')) {
    return {
      segment: rawSegment,
      intent: 'OPEN_CAMERA',
      confidence: 0.98,
      requiresConfirmation: false,
      requiredPermission: 'camera',
    };
  }

  // 7. Dedicated Official Android System & App Intents requested
  if (norm.includes('معرض') || norm.includes('الصور') || norm.includes('الاستوديو') || norm.includes('gallery') || norm.includes('photos')) {
    return { segment: rawSegment, intent: 'OPEN_GALLERY', confidence: 0.97, requiresConfirmation: false };
  }
  if (norm.includes('حاسبه') || norm.includes('calculator') || norm.includes('calc')) {
    return { segment: rawSegment, intent: 'OPEN_CALCULATOR', confidence: 0.97, requiresConfirmation: false };
  }
  if (norm.includes('جهات الاتصال') || norm.includes('الاسماء') || norm.includes('open contacts')) {
    return { segment: rawSegment, intent: 'OPEN_CONTACTS', confidence: 0.97, requiresConfirmation: false };
  }
  if (norm.includes('تطبيق الهاتف') || norm === 'افتح الهاتف' || norm.includes('open phone') || norm.includes('open dialer')) {
    return { segment: rawSegment, intent: 'OPEN_DIALER', confidence: 0.97, requiresConfirmation: false };
  }
  if (norm.includes('واتساب') || norm.includes('واتس') || norm.includes('whatsapp')) {
    return { segment: rawSegment, intent: 'OPEN_WHATSAPP', target: 'واتساب', confidence: 0.98, requiresConfirmation: false };
  }
  if (norm.includes('يوتيوب') || norm.includes('youtube')) {
    return { segment: rawSegment, intent: 'OPEN_YOUTUBE', target: 'يوتيوب', confidence: 0.98, requiresConfirmation: false };
  }

  // 8. Connectivity Settings
  if (norm.includes('بلوتوث') || norm.includes('bluetooth')) {
    return {
      segment: rawSegment,
      intent: 'OPEN_BLUETOOTH_SETTINGS',
      confidence: 0.95,
      requiresConfirmation: false,
    };
  }
  if (norm.includes('واي فاي') || norm.includes('وايفاي') || norm.includes('wifi') || norm.includes('wi fi')) {
    return {
      segment: rawSegment,
      intent: 'OPEN_WIFI_SETTINGS',
      confidence: 0.96,
      requiresConfirmation: false,
    };
  }
  if (norm.includes('بيانات الهاتف') || norm.includes('الباقه') || norm.includes('mobile data')) {
    return {
      segment: rawSegment,
      intent: 'OPEN_MOBILE_DATA_SETTINGS',
      confidence: 0.92,
      requiresConfirmation: false,
    };
  }
  if (norm.includes('نقطه الاتصال') || norm.includes('هوت سبوت') || norm.includes('hotspot')) {
    return {
      segment: rawSegment,
      intent: 'OPEN_HOTSPOT_SETTINGS',
      confidence: 0.92,
      requiresConfirmation: false,
    };
  }
  if (norm.includes('وضع الطيران') || norm.includes('طيران') || norm.includes('airplane')) {
    return {
      segment: rawSegment,
      intent: 'OPEN_AIRPLANE_SETTINGS',
      confidence: 0.92,
      requiresConfirmation: false,
    };
  }

  // 9. Brightness
  if (norm.includes('سطوع') || norm.includes('اضاءه الشاشه') || norm.includes('نور الشاشه') || norm.includes('brightness')) {
    if (norm.includes('خفض') || norm.includes('قلل') || norm.includes('وطي') || norm.includes('down') || norm.includes('lower') || norm.includes('dim')) {
      return {
        segment: rawSegment,
        intent: 'BRIGHTNESS_DOWN',
        confidence: 0.93,
        requiresConfirmation: false,
        requiredPermission: 'write_settings',
      };
    }
    if (norm.includes('ارفع') || norm.includes('زود') || norm.includes('علي') || norm.includes('up') || norm.includes('increase')) {
      return {
        segment: rawSegment,
        intent: 'BRIGHTNESS_UP',
        confidence: 0.93,
        requiresConfirmation: false,
        requiredPermission: 'write_settings',
      };
    }
    return {
      segment: rawSegment,
      intent: 'OPEN_DISPLAY_SETTINGS',
      confidence: 0.88,
      requiresConfirmation: false,
    };
  }

  // 10. Volume Controls
  if (norm.includes('صامت') || norm.includes('اكتم') || norm.includes('كتم') || norm.includes('silent') || norm.includes('mute')) {
    if (norm.includes('الغي') || norm.includes('فك') || norm.includes('unmute')) {
      return { segment: rawSegment, intent: 'VOLUME_UNMUTE', confidence: 0.95, requiresConfirmation: false };
    }
    return { segment: rawSegment, intent: 'VOLUME_MUTE', confidence: 0.96, requiresConfirmation: false };
  }

  if (norm.includes('صوت') || norm.includes('volume') || norm.includes('علي') || norm.includes('وطي')) {
    const isMedia = norm.includes('وسائط') || norm.includes('موسيقي') || norm.includes('فيديو') || norm.includes('media');
    if (
      norm.includes('ارفع') ||
      norm.includes('علي') ||
      norm.includes('زود') ||
      norm.includes('اعلي') ||
      norm.includes('up') ||
      norm.includes('increase') ||
      norm.includes('louder')
    ) {
      return {
        segment: rawSegment,
        intent: isMedia ? 'MEDIA_VOLUME_UP' : 'VOLUME_UP',
        confidence: 0.96,
        requiresConfirmation: false,
      };
    }
    if (
      norm.includes('اخفض') ||
      norm.includes('وطي') ||
      norm.includes('قلل') ||
      norm.includes('نقص') ||
      norm.includes('down') ||
      norm.includes('lower') ||
      norm.includes('quieter')
    ) {
      return {
        segment: rawSegment,
        intent: isMedia ? 'MEDIA_VOLUME_DOWN' : 'VOLUME_DOWN',
        confidence: 0.96,
        requiresConfirmation: false,
      };
    }
  }

  // 11. Calls & Messages
  if (
    norm.startsWith('اتصل') ||
    norm.startsWith('كلم') ||
    norm.includes('اتصال ب') ||
    norm.includes('اعمل مكالمه') ||
    norm.startsWith('call ') ||
    norm.startsWith('dial ')
  ) {
    const contact = findMatchingContact(norm, contacts);
    const extracted = norm.replace(/^(اتصل ب|اتصل على|اتصل|كلم|اعمل مكالمه مع|call|dial)\s*/i, '').trim();
    return {
      segment: rawSegment,
      intent: 'CALL_CONTACT',
      target: contact ? contact.nameAr : extracted || undefined,
      confidence: contact ? 0.95 : extracted ? 0.72 : 0.45,
      requiresConfirmation: true,
      requiredPermission: 'contacts',
    };
  }

  if (
    norm.includes('ارسل رساله') ||
    norm.includes('ابعت رساله') ||
    norm.includes('ابعث رساله') ||
    norm.includes('اكتب رساله') ||
    norm.includes('send message') ||
    norm.includes('send sms')
  ) {
    const { contact, targetRaw, body } = extractMessageTargetAndBody(rawSegment, contacts);
    return {
      segment: rawSegment,
      intent: 'COMPOSE_MESSAGE',
      target: contact ? contact.nameAr : targetRaw,
      messageBody: body,
      confidence: contact ? 0.94 : 0.7,
      requiresConfirmation: true,
      requiredPermission: 'contacts',
    };
  }

  // 12. Media Controls
  if (norm.includes('موسيقي') || norm.includes('اغاني') || norm.includes('music') || norm.includes('المقطع') || norm.includes('الاغنيه')) {
    if (norm.includes('اوقف') || norm.includes('اقفل') || norm.includes('ايقاف') || norm.includes('pause') || norm.includes('stop')) {
      return { segment: rawSegment, intent: 'MEDIA_PAUSE', confidence: 0.96, requiresConfirmation: false };
    }
    if (norm.includes('التالي') || norm.includes('اللي بعده') || norm.includes('next')) {
      return { segment: rawSegment, intent: 'MEDIA_NEXT', confidence: 0.95, requiresConfirmation: false };
    }
    if (norm.includes('السابق') || norm.includes('اللي قبله') || norm.includes('previous')) {
      return { segment: rawSegment, intent: 'MEDIA_PREVIOUS', confidence: 0.95, requiresConfirmation: false };
    }
    return { segment: rawSegment, intent: 'MEDIA_PLAY', confidence: 0.95, requiresConfirmation: false };
  }

  if (norm.includes('سجل صوت') || norm.includes('تسجيل صوت') || norm.includes('record audio')) {
    return {
      segment: rawSegment,
      intent: 'RECORD_AUDIO',
      confidence: 0.91,
      requiresConfirmation: true,
      requiredPermission: 'microphone',
    };
  }

  // 13. System Navigation & Queries
  if (
    norm.includes('الشاشه الرئيسيه') ||
    norm.includes('ارجع للرئيسيه') ||
    norm.includes('الصفحه الرئيسيه') ||
    norm === 'الرئيسيه' ||
    norm.includes('go home') ||
    norm.includes('home screen')
  ) {
    return {
      segment: rawSegment,
      intent: 'GO_HOME',
      confidence: 0.96,
      requiresConfirmation: false,
    };
  }

  if (
    norm.includes('التطبيقات الاخيره') ||
    norm.includes('التطبيقات المفتوحه') ||
    norm.includes('recent apps') ||
    norm.includes('recents')
  ) {
    return {
      segment: rawSegment,
      intent: 'OPEN_RECENT_APPS',
      confidence: 0.94,
      requiresConfirmation: false,
      requiredPermission: 'accessibility',
    };
  }

  if (norm.includes('لوحه الاشعارات') || norm.includes('الاشعارات') || norm.includes('notifications')) {
    return {
      segment: rawSegment,
      intent: 'OPEN_NOTIFICATIONS',
      confidence: 0.92,
      requiresConfirmation: false,
      requiredPermission: 'accessibility',
    };
  }

  if (norm.includes('كم الساعه') || norm.includes('الساعه كام') || norm.includes('الوقت') || norm.includes('what time')) {
    return { segment: rawSegment, intent: 'QUERY_TIME', confidence: 0.98, requiresConfirmation: false };
  }
  if (norm.includes('التاريخ') || norm.includes('النهارده كام') || norm.includes('what date') || norm.includes('today date')) {
    return { segment: rawSegment, intent: 'QUERY_DATE', confidence: 0.96, requiresConfirmation: false };
  }
  if (norm.includes('بطاريه') || norm.includes('شحن') || norm.includes('battery')) {
    if (norm.includes('اعدادات')) {
      return { segment: rawSegment, intent: 'OPEN_BATTERY_SETTINGS', confidence: 0.95, requiresConfirmation: false };
    }
    return { segment: rawSegment, intent: 'QUERY_BATTERY', confidence: 0.97, requiresConfirmation: false };
  }
  if (norm.includes('مساحه') || norm.includes('التخزين') || norm.includes('ذاكره') || norm.includes('storage')) {
    return { segment: rawSegment, intent: 'QUERY_STORAGE', confidence: 0.95, requiresConfirmation: false };
  }
  if (norm.includes('معلومات الجهاز') || norm.includes('مواصفات الهاتف') || norm.includes('device info')) {
    return { segment: rawSegment, intent: 'QUERY_DEVICE_INFO', confidence: 0.94, requiresConfirmation: false };
  }

  // 14. Settings Screens
  if (norm.includes('اعدادات الامان') || norm.includes('الخصوصيه') || norm.includes('security settings')) {
    return { segment: rawSegment, intent: 'OPEN_SECURITY_SETTINGS', confidence: 0.93, requiresConfirmation: false };
  }
  if (norm.includes('اعدادات التطبيقات') || norm.includes('app settings')) {
    return { segment: rawSegment, intent: 'OPEN_APP_SETTINGS', confidence: 0.93, requiresConfirmation: false };
  }
  if (norm.includes('اعدادات الشاشه') || norm.includes('display settings')) {
    return { segment: rawSegment, intent: 'OPEN_DISPLAY_SETTINGS', confidence: 0.93, requiresConfirmation: false };
  }
  if (norm.includes('الاعدادات') || norm.includes('الضبط') || norm.includes('settings')) {
    return { segment: rawSegment, intent: 'OPEN_SETTINGS', confidence: 0.96, requiresConfirmation: false };
  }

  // 15. Open Installed App (matched OR explicit uninstalled target)
  const matchedApp = findMatchingApp(norm, apps);
  if (matchedApp) {
    return {
      segment: rawSegment,
      intent: 'OPEN_APP',
      target: matchedApp.nameAr,
      confidence: 0.96,
      requiresConfirmation: false,
    };
  }

  const openVerbMatch = norm.match(/^(?:افتح تطبيق|افتح برنامج|افتح|شغل تطبيق|شغل|open app|open|launch)\s+(.+)$/);
  if (openVerbMatch && openVerbMatch[1].trim().length > 1) {
    return {
      segment: rawSegment,
      intent: 'OPEN_APP',
      target: openVerbMatch[1].trim(),
      confidence: 0.85,
      requiresConfirmation: false,
    };
  }

  return {
    segment: rawSegment,
    intent: 'UNKNOWN',
    confidence: 0.1,
    requiresConfirmation: false,
  };
}

export function parseUtterance(
  rawInput: string,
  apps: InstalledApp[],
  contacts: ContactItem[],
  customCommands: CustomCommand[],
  context: AssistantContext,
  customWakeWord?: string,
): ParsedCommand[] {
  const segments = splitMultiCommand(rawInput, customWakeWord);
  if (segments.length === 0) return [];
  return segments.map((seg) => parseSegment(seg, apps, contacts, customCommands, context));
}
