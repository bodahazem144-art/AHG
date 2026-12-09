import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Camera,
  Check,
  HardDrive,
  Lock,
  Music,
  RotateCcw,
  Send,
  Star,
  X,
} from 'lucide-react';
import { motion } from 'motion/react';
import { t } from '../engine/i18n';
import {
  AssistantContext,
  AssistantSettings,
  CommandLogEntry,
  DeviceSandboxState,
  FavoriteCommand,
  LanguageMode,
  SpeechDialect,
  VoicePersona,
} from '../engine/types';
import { Digital3DCard } from './Digital3DCard';
import { Digital3DIcon } from './Digital3DIcons';
import { triggerHapticPulse } from './DynamicIslandBar';

interface VoiceAssistantScreenProps {
  lang: LanguageMode;
  settings: AssistantSettings;
  deviceState: DeviceSandboxState;
  context: AssistantContext;
  favorites: FavoriteCommand[];
  lastLog: CommandLogEntry | null;
  micPermissionGranted: boolean;
  isListening: boolean;
  onListeningChange: (listening: boolean) => void;
  onExecuteCommand: (rawText: string, triggeredByMic?: boolean) => void;
  onUpdateSettings: (patch: Partial<AssistantSettings>) => void;
  onEmergencyStop: () => void;
  onToggleContinuous: () => void;
  onNavigateFavorites: () => void;
}

interface SpeechRecognitionAlternativeLike {
  transcript: string;
}

interface SpeechRecognitionResultLike {
  isFinal: boolean;
  0: SpeechRecognitionAlternativeLike;
}

interface SpeechRecognitionEventLike {
  results: ArrayLike<SpeechRecognitionResultLike>;
}

interface SpeechRecognitionLike {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  onresult: ((event: SpeechRecognitionEventLike) => void) | null;
  onerror: ((event: { error: string }) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
  abort: () => void;
}

const SAMPLE_PROMPTS_AR = [
  'يا AHG افتح الكاميرا',
  'افتح الإعدادات',
  'افتح المعرض',
  'افتح الحاسبة',
  'افتح واتساب',
  'افتح يوتيوب',
  'افتح الشاشة الرئيسية',
  'افتح إعدادات البلوتوث',
  'افتح إعدادات Wi-Fi',
  'اعرض نسبة البطارية',
  'افتح الكاميرا وشغل المصباح وارفع الصوت',
  'اتصل بأحمد',
];

const SAMPLE_PROMPTS_EN = [
  'Hey AHG open camera',
  'open settings',
  'open gallery',
  'open calculator',
  'open WhatsApp',
  'what is the battery level',
  'call Ahmed',
];

export const VoiceAssistantScreen: React.FC<VoiceAssistantScreenProps> = ({
  lang,
  settings,
  deviceState,
  context,
  favorites,
  lastLog,
  micPermissionGranted,
  isListening,
  onListeningChange,
  onExecuteCommand,
  onUpdateSettings,
  onEmergencyStop,
  onToggleContinuous,
  onNavigateFavorites,
}) => {
  const [textInput, setTextInput] = useState('');
  const [interimTranscript, setInterimTranscript] = useState('');
  const [micNotice, setMicNotice] = useState<string | null>(null);
  const [waveformBars, setWaveformBars] = useState<number[]>(() =>
    Array.from({ length: 24 }, (_, idx) => 18 + ((idx * 17) % 24)),
  );
  const [wavePhase, setWavePhase] = useState(0);

  const recognitionRef = useRef<SpeechRecognitionLike | null>(null);
  const animTimerRef = useRef<number | null>(null);

  const browserSpeechSupported = useMemo(() => {
    if (typeof window === 'undefined') return false;
    const w = window as unknown as Record<string, unknown>;
    return Boolean(w.SpeechRecognition || w.webkitSpeechRecognition);
  }, []);

  // Deterministic live Digital Sound Spectrum + Harmonic Waveform while listening
  useEffect(() => {
    if (!isListening || settings.micKillSwitch) {
      if (animTimerRef.current) {
        window.clearInterval(animTimerRef.current);
        animTimerRef.current = null;
      }
      setWaveformBars(Array.from({ length: 24 }, (_, idx) => 20 + ((idx * 13) % 22)));
      return;
    }

    let step = 0;
    animTimerRef.current = window.setInterval(() => {
      step += 1;
      setWavePhase(step * 0.42);
      setWaveformBars(
        Array.from({ length: 24 }, (_, i) => {
          const wave = Math.sin((step + i) * 0.48) * 34 + Math.cos((step * 0.7 + i) * 0.9) * 18;
          return Math.max(14, Math.min(96, Math.round(50 + wave)));
        }),
      );
    }, 110);

    return () => {
      if (animTimerRef.current) {
        window.clearInterval(animTimerRef.current);
        animTimerRef.current = null;
      }
    };
  }, [isListening, settings.micKillSwitch]);

  useEffect(() => {
    return () => {
      try {
        recognitionRef.current?.abort();
      } catch {
        // Ignore cleanup errors
      }
    };
  }, []);

  const stopListening = () => {
    try {
      recognitionRef.current?.stop();
    } catch {
      // Ignore stop errors
    }
    onListeningChange(false);
    setInterimTranscript('');
  };

  const handleToggleListening = () => {
    triggerHapticPulse(14);
    if (settings.micKillSwitch) {
      setMicNotice(
        t(
          lang,
          'مفتاح إيقاف الميكروفون مُفعّل حالياً؛ افتح قفل الميكروفون أولاً للسماح بالاستماع.',
          'Microphone Kill Switch is currently ON; unlock the microphone first.',
        ),
      );
      return;
    }

    if (!micPermissionGranted) {
      setMicNotice(
        t(
          lang,
          'تم حجب صلاحية الميكروفون من شاشة الصلاحيات. فعّل الصلاحية أولاً أو استخدم الإدخال النصي للاختبار.',
          'Microphone permission is denied in Permissions. Grant it first or use text input below.',
        ),
      );
      return;
    }

    if (isListening) {
      stopListening();
      return;
    }

    setMicNotice(null);

    if (!browserSpeechSupported) {
      setMicNotice(
        t(
          lang,
          'متصفح المعاينة الحالي لا يوفّر Web Speech API؛ تم تفعيل وضع الاستماع التفاعلي — اكتب أمرك أو اختر مثالاً أدناه لاختبار المحرك المحلي فوراً.',
          'Web Speech API is unavailable in this browser; enter a command or pick a preset below to test the local NLU engine.',
        ),
      );
      onListeningChange(true);
      return;
    }

    try {
      const w = window as unknown as Record<string, new () => SpeechRecognitionLike>;
      const SpeechCtor = w.SpeechRecognition || w.webkitSpeechRecognition;
      const recognition = new SpeechCtor();
      recognition.lang = settings.speechDialect || (lang === 'ar' ? 'ar-EG' : 'en-US');
      recognition.continuous = settings.continuousListening;
      recognition.interimResults = true;

      recognition.onresult = (event) => {
        const lastIndex = event.results.length - 1;
        const result = event.results[lastIndex];
        const transcript = result[0]?.transcript || '';
        if (result.isFinal) {
          setInterimTranscript('');
          setTextInput(transcript);
          onExecuteCommand(transcript, true);
          if (!settings.continuousListening) {
            onListeningChange(false);
          }
        } else {
          setInterimTranscript(transcript);
        }
      };

      recognition.onerror = (ev) => {
        setMicNotice(
          t(
            lang,
            `تعذر التقاط الصوت من المتصفح (${ev.error}). يمكنك كتابة الأمر مباشرة في الحقل أدناه.`,
            `Browser speech recognition error (${ev.error}). You can enter commands directly below.`,
          ),
        );
        onListeningChange(false);
      };

      recognition.onend = () => {
        if (!settings.continuousListening) {
          onListeningChange(false);
        }
      };

      recognitionRef.current = recognition;
      recognition.start();
      onListeningChange(true);
    } catch {
      setMicNotice(
        t(
          lang,
          'تعذر تشغيل ميكروفون المتصفح في هذا السياق. استخدم حقل الأوامر أو أمثلة الاختبار السريعة.',
          'Unable to start browser microphone here. Use the command input or quick test presets.',
        ),
      );
      onListeningChange(false);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = textInput.trim();
    if (!cleaned) return;
    triggerHapticPulse(10);
    onExecuteCommand(cleaned, false);
    setTextInput('');
  };

  const handleEmergency = () => {
    triggerHapticPulse([25, 40, 25]);
    stopListening();
    onEmergencyStop();
  };

  const handleRepeat = () => {
    if (lastLog?.rawInput) {
      triggerHapticPulse(10);
      onExecuteCommand(lastLog.rawInput, false);
    }
  };

  const statusText = settings.micKillSwitch
    ? t(lang, 'الميكروفون مقفل أمنياً (Kill Switch)', 'Microphone Locked (Kill Switch)')
    : context.pendingConfirmation
      ? t(lang, 'بانتظار تأكيدك الصريح', 'Awaiting Explicit Confirmation')
      : isListening
        ? t(lang, 'جاري الاستماع للأمر الصوتي...', 'Listening for Voice Command...')
        : t(lang, 'جاهز للاستماع (الضغط للتحدث)', 'Ready (Push-to-Talk)');

  const activeVolumeAvg = Math.round(
    (deviceState.mediaVolume + deviceState.ringVolume + deviceState.alarmVolume) / 3,
  );

  // Build SVG smooth harmonic wave polyline path
  const harmonicPath = useMemo(() => {
    const width = 320;
    const midY = 18;
    const amp = isListening && !settings.micKillSwitch ? 12 : 3;
    const pts: string[] = [];
    for (let x = 0; x <= width; x += 8) {
      const norm = x / width;
      const env = Math.sin(norm * Math.PI);
      const y = midY + Math.sin(norm * 14 + wavePhase) * amp * env;
      pts.push(`${x === 0 ? 'M' : 'L'}${x},${y.toFixed(1)}`);
    }
    return pts.join(' ');
  }, [isListening, settings.micKillSwitch, wavePhase]);

  return (
    <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
      {/* Main 3D Digital Glass Voice Stage */}
      <Digital3DCard intensity={2.4} className="xl:col-span-7 rounded-3xl liquid-glass p-5 sm:p-8 space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-white/[0.08] pb-4">
          <div className="space-y-1">
            <h2 className="text-xl font-bold text-white">
              {t(lang, 'المساعد الرقمي الذكي', 'Digital Glass Voice Assistant')}
            </h2>
            <p className="text-xs text-[#A9A5BD]">
              {statusText} · {t(lang, 'محلي دون إنترنت', 'Local Offline Engine')}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => {
                triggerHapticPulse(12);
                const nextKill = !settings.micKillSwitch;
                if (nextKill) stopListening();
                onUpdateSettings({
                  micKillSwitch: nextKill,
                  continuousListening: nextKill ? false : settings.continuousListening,
                });
              }}
              aria-pressed={settings.micKillSwitch}
              data-testid="mic-kill-switch-btn"
              className={`min-h-[42px] px-3.5 py-2 rounded-xl text-xs font-semibold border transition-colors flex items-center gap-1.5 cursor-pointer whitespace-nowrap ${
                settings.micKillSwitch
                  ? 'bg-red-950/75 border-red-400/55 text-red-100'
                  : 'bg-[#161526]/80 border-white/12 text-[#D6D3E5] hover:border-[#A855F7]/50'
              }`}
            >
              <Lock className="w-3.5 h-3.5" aria-hidden="true" />
              <span>
                {settings.micKillSwitch
                  ? t(lang, 'الميكروفون: مقفل', 'Mic: Locked')
                  : t(lang, 'قفل الميكروفون', 'Mic Lock')}
              </span>
            </button>

            <button
              type="button"
              disabled={settings.micKillSwitch}
              onClick={() => {
                triggerHapticPulse(10);
                onToggleContinuous();
              }}
              aria-pressed={settings.continuousListening && !settings.micKillSwitch}
              className={`min-h-[42px] px-3.5 py-2 rounded-xl text-xs font-medium border transition-colors cursor-pointer whitespace-nowrap disabled:opacity-40 ${
                settings.continuousListening && !settings.micKillSwitch
                  ? 'bg-[#7C3AED]/25 border-[#A855F7] text-white'
                  : 'bg-[#161526]/80 border-white/12 text-[#A9A5BD] hover:text-white'
              }`}
            >
              {settings.continuousListening && !settings.micKillSwitch
                ? t(lang, 'كلمة التنبيه: مُفعّل', 'Wake Loop: ON')
                : t(lang, 'الضغط للتحدث', 'Push-to-Talk')}
            </button>

            <button
              type="button"
              onClick={handleEmergency}
              className="min-h-[42px] px-4 py-2 rounded-xl bg-red-950/75 border border-red-500/45 text-red-100 text-xs font-semibold hover:bg-red-900/80 transition-colors flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
            >
              <Digital3DIcon kind="emergency" size={18} />
              <span>{t(lang, 'إيقاف طوارئ', 'Emergency Stop')}</span>
            </button>
          </div>
        </div>

        {/* Continuous Listening Foreground Notice */}
        {settings.continuousListening && !settings.micKillSwitch && (
          <div className="px-4 py-3 rounded-2xl bg-[#7C3AED]/15 border border-[#A855F7]/40 flex items-center justify-between gap-3 text-xs text-[#E4E1F0]">
            <span>
              {t(
                lang,
                `تنبيه الاستماع المستمر: كلمة التنبيه "${settings.wakeWord}" نشطة. لا يتم تسجيل أو حفظ أي صوت سراً.`,
                `Foreground Mic Notice: Wake word "${settings.wakeWord}" active. Zero covert audio storage.`,
              )}
            </span>
            <button
              type="button"
              onClick={onToggleContinuous}
              className="shrink-0 underline text-[#E5C158] cursor-pointer"
            >
              {t(lang, 'إيقاف', 'Stop')}
            </button>
          </div>
        )}

        {/* 3D Voice Orb + Real-Time Waveform & Digital Sound Spectrum */}
        <div className="py-3 flex flex-col items-center space-y-6">
          <div className="relative flex items-center justify-center">
            {/* Ambient Neon Purple Energy Field */}
            <div
              aria-hidden="true"
              className={`absolute w-52 h-52 rounded-full blur-2xl transition-opacity duration-500 ${
                settings.micKillSwitch
                  ? 'bg-red-600/20 opacity-60'
                  : isListening
                    ? 'bg-[#8B5CF6]/45 opacity-100'
                    : 'bg-[#7C3AED]/20 opacity-70'
              }`}
            />

            {/* Rotating Conic Halo Ring */}
            <div
              aria-hidden="true"
              className={`absolute w-44 h-44 rounded-full p-[2px] ${
                isListening && !settings.micKillSwitch ? 'orb-halo-spin-fast' : 'orb-halo-spin'
              }`}
              style={{
                background: settings.micKillSwitch
                  ? 'conic-gradient(from 0deg, rgba(239,68,68,0.65), transparent 55%, rgba(239,68,68,0.35))'
                  : 'conic-gradient(from 0deg, #A855F7, #D4AF37, #4C1D95, transparent 60%, #A855F7)',
              }}
            >
              <div className="w-full h-full rounded-full bg-[#06060B]" />
            </div>

            {/* Tactile 3D Interactive Sphere */}
            <motion.button
              type="button"
              whileTap={{ scale: 0.93 }}
              animate={{
                scale: settings.micKillSwitch ? 0.96 : isListening ? 1.05 : 1,
              }}
              transition={{ type: 'spring', stiffness: 320, damping: 20 }}
              onClick={handleToggleListening}
              aria-label={isListening ? t(lang, 'إيقاف الاستماع', 'Stop listening') : t(lang, 'بدء الاستماع الصوتي', 'Start voice listening')}
              className="relative z-10 w-36 h-36 rounded-full flex flex-col items-center justify-center gap-1.5 border border-white/25 cursor-pointer shadow-[inset_0_8px_20px_rgba(255,255,255,0.22),0_0_45px_rgba(124,58,237,0.45)]"
              style={{
                background: settings.micKillSwitch
                  ? 'radial-gradient(circle at 35% 28%, #3B1219, #15090D 68%, #070508)'
                  : isListening
                    ? 'radial-gradient(circle at 35% 28%, #C084FC, #7C3AED 45%, #1E1142 82%, #080612)'
                    : 'radial-gradient(circle at 35% 28%, #4C2B87, #1A1630 58%, #090811)',
              }}
            >
              {settings.micKillSwitch ? (
                <Digital3DIcon kind="security" active size={42} />
              ) : (
                <Digital3DIcon kind="assistant" active={isListening} size={46} />
              )}
              <span className="text-[11px] font-semibold text-white/95">
                {settings.micKillSwitch
                  ? t(lang, 'مقفل', 'Locked')
                  : isListening
                    ? t(lang, 'استماع مباشر', 'Listening')
                    : t(lang, 'تحدث الآن', 'Tap Orb')}
              </span>
            </motion.button>
          </div>

          {/* Dual Real-Time Harmonic Waveform + Digital Sound Spectrum */}
          <div className="w-full max-w-lg space-y-2.5" aria-label={t(lang, 'موجات الصوت والطيف الرقمي', 'Voice waveform and digital sound spectrum')}>
            <div className="rounded-2xl liquid-glass-subtle p-3 space-y-2">
              <svg viewBox="0 0 320 36" className="w-full h-8 overflow-visible" aria-hidden="true">
                <defs>
                  <linearGradient id="ahgWaveGrad" x1="0" x2="1" y1="0" y2="0">
                    <stop offset="0%" stopColor="#7C3AED" />
                    <stop offset="50%" stopColor="#A855F7" />
                    <stop offset="100%" stopColor="#D4AF37" />
                  </linearGradient>
                </defs>
                <path
                  d={harmonicPath}
                  fill="none"
                  stroke="url(#ahgWaveGrad)"
                  strokeWidth="2.4"
                  strokeLinecap="round"
                />
              </svg>

              <div className="h-11 flex items-end justify-center gap-1 px-2">
                {waveformBars.map((height, idx) => (
                  <div
                    key={idx}
                    className={`w-1.5 rounded-full transition-all duration-100 ${
                      isListening && !settings.micKillSwitch
                        ? 'bg-gradient-to-t from-[#7C3AED] via-[#A855F7] to-[#D4AF37]'
                        : 'bg-[#2E2A45]'
                    }`}
                    style={{ height: `${Math.max(18, Math.min(100, height))}%` }}
                  />
                ))}
              </div>
            </div>

            <div className="flex items-center justify-between text-[11px] text-[#9E98B8] tabular-nums px-1">
              <span>{t(lang, 'طيف الصوت الرقمي والموجة الحية', 'Digital Sound Spectrum & Waveform')}</span>
              <span>
                {t(lang, `متوسط الصوت: ${activeVolumeAvg}%`, `Avg Volume: ${activeVolumeAvg}%`)}
              </span>
            </div>
          </div>
        </div>

        {/* Voice Persona & Dialect Quick Controls */}
        <div className="p-3.5 rounded-2xl liquid-glass-subtle flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="text-[11px] text-[#9E98B8] me-1">{t(lang, 'الشخصية:', 'Persona:')}</span>
            {(
              [
                { id: 'executive', ar: 'رسمية', en: 'Executive' },
                { id: 'friendly', ar: 'مصرية ودودة', en: 'Friendly' },
                { id: 'concise', ar: 'تقنية سريعة', en: 'Concise' },
              ] as { id: VoicePersona; ar: string; en: string }[]
            ).map((p) => (
              <button
                key={p.id}
                type="button"
                onClick={() => {
                  triggerHapticPulse(8);
                  onUpdateSettings({ voicePersona: p.id });
                }}
                className={`min-h-[34px] px-2.5 py-1 rounded-lg text-[11px] font-medium transition-colors cursor-pointer ${
                  settings.voicePersona === p.id
                    ? 'bg-[#7C3AED] text-white'
                    : 'bg-[#171625] text-[#A9A5BD] hover:text-white'
                }`}
              >
                {t(lang, p.ar, p.en)}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-2 text-[11px] text-[#A9A5BD]">
            <label htmlFor="quick-rate-slider" className="whitespace-nowrap">
              {t(lang, `السرعة ${settings.speechRate.toFixed(2)}x`, `Rate ${settings.speechRate.toFixed(2)}x`)}
            </label>
            <input
              id="quick-rate-slider"
              type="range"
              min="0.75"
              max="1.5"
              step="0.05"
              value={settings.speechRate}
              onChange={(e) => onUpdateSettings({ speechRate: Number(e.target.value) })}
              className="w-20 accent-[#A855F7] cursor-pointer"
            />
            <select
              aria-label={t(lang, 'لهجة النطق', 'Speech dialect')}
              value={settings.speechDialect}
              onChange={(e) => onUpdateSettings({ speechDialect: e.target.value as SpeechDialect })}
              className="min-h-[32px] px-2 rounded-lg bg-[#171625] border border-white/10 text-[11px] text-white"
            >
              <option value="ar-EG">مصري (ar-EG)</option>
              <option value="ar-SA">فصحى (ar-SA)</option>
              <option value="en-US">English (en-US)</option>
            </select>
          </div>
        </div>

        {micNotice && (
          <div className="p-3.5 rounded-2xl bg-amber-950/40 border border-amber-500/35 text-xs text-amber-200 leading-relaxed">
            {micNotice}
          </div>
        )}

        {/* Explicit Confirmation Security Gate */}
        {context.pendingConfirmation && (
          <motion.div
            initial={{ opacity: 0, scale: 0.97 }}
            animate={{ opacity: 1, scale: 1 }}
            role="alert"
            className="p-5 rounded-2xl bg-[#1D162B]/90 border border-[#D4AF37]/55 space-y-3"
          >
            <div className="space-y-1">
              <p className="text-xs font-semibold text-[#E5C158]">
                {t(lang, 'مراجعة أمنية قبل التنفيذ', 'Security Confirmation Required')}
              </p>
              <p className="text-base font-semibold text-white">
                {t(lang, context.pendingConfirmation.promptAr, context.pendingConfirmation.promptEn)}
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={() => {
                  triggerHapticPulse(12);
                  onExecuteCommand(lang === 'ar' ? 'نعم' : 'yes', false);
                }}
                className="min-h-[44px] px-5 py-2 rounded-xl bg-emerald-700 hover:bg-emerald-600 text-white text-sm font-medium flex items-center gap-1.5 cursor-pointer"
              >
                <Check className="w-4 h-4" aria-hidden="true" />
                <span>{t(lang, 'تأكيد (نعم)', 'Confirm (Yes)')}</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  triggerHapticPulse(12);
                  onExecuteCommand(lang === 'ar' ? 'لا' : 'no', false);
                }}
                className="min-h-[44px] px-5 py-2 rounded-xl bg-[#2A223A] hover:bg-red-900/60 border border-white/15 text-white text-sm font-medium flex items-center gap-1.5 cursor-pointer"
              >
                <X className="w-4 h-4" aria-hidden="true" />
                <span>{t(lang, 'إلغاء (لا)', 'Cancel (No)')}</span>
              </button>
            </div>
          </motion.div>
        )}

        {/* Direct Voice / Text Command Input */}
        <form onSubmit={handleSubmit} className="space-y-2">
          <label htmlFor="voice-command-input" className="block text-xs font-medium text-[#A9A5BD]">
            {t(
              lang,
              'أدخل أمراً صوتياً أو نصياً (يدعم الفصحى، المصرية، والإنجليزية والأوامر المتتابعة)',
              'Enter voice or text command (MSA, Egyptian Arabic, English & multi-step)',
            )}
          </label>
          <div className="flex items-stretch gap-2 w-full min-w-0">
            <input
              id="voice-command-input"
              type="text"
              maxLength={240}
              value={interimTranscript || textInput}
              onChange={(e) => setTextInput(e.target.value)}
              placeholder={t(
                lang,
                'مثال: افتح الكاميرا وشغل المصباح وارفع الصوت',
                'e.g., open camera and turn on flashlight',
              )}
              className="flex-1 min-w-0 min-h-[48px] px-3.5 sm:px-4 py-2.5 rounded-2xl bg-[#090910]/90 border border-white/15 text-sm text-white placeholder-[#6A6680] focus:outline-none focus:border-[#A855F7]"
            />
            <button
              type="submit"
              aria-label={t(lang, 'تنفيذ الأمر', 'Execute command')}
              className="shrink-0 min-h-[48px] px-4 sm:px-5 rounded-2xl bg-gradient-to-r from-[#7C3AED] to-[#9333EA] text-white text-sm font-semibold hover:opacity-95 transition-opacity flex items-center gap-1.5 cursor-pointer whitespace-nowrap shadow-[0_6px_20px_rgba(124,58,237,0.35)]"
            >
              <Send className="w-4 h-4" aria-hidden="true" />
              <span>{t(lang, 'تنفيذ', 'Run')}</span>
            </button>
          </div>
        </form>

        {/* Recognized Text, Active Intent & Execution Result */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="p-4 rounded-2xl liquid-glass-subtle space-y-1.5">
            <p className="text-xs text-[#8E89A6]">
              {t(lang, 'النص المُتعرّف عليه والنية المستخرجة', 'Recognized Utterance & Extracted Intent')}
            </p>
            <p className="text-sm font-medium text-white break-words">
              {lastLog ? lastLog.rawInput : t(lang, 'لا يوجد أمر منفذ بعد', 'No command executed yet')}
            </p>
            {lastLog && (
              <p className="text-xs font-mono text-[#D4AF37]">
                {lastLog.wakeWordMatched ? `[Wake: ${lastLog.wakeWordMatched}] ` : ''}
                {lastLog.intents.join(' → ')}
              </p>
            )}
          </div>

          <div className="p-4 rounded-2xl liquid-glass-subtle space-y-1.5">
            <p className="text-xs text-[#8E89A6]">
              {t(lang, 'نتيجة التنفيذ واستدعاء Android الرسمي', 'Execution Result & Official Android API')}
            </p>
            <p className="text-sm font-medium text-[#E9E7F2] leading-relaxed" data-testid="assistant-reply">
              {lastLog
                ? t(lang, lastLog.responseAr, lastLog.responseEn)
                : t(lang, 'قل أو اكتب: "يا AHG افتح الكاميرا" للتنفيذ الفوري.', 'Say or type: "Hey AHG open camera".')}
            </p>
            {lastLog?.androidApiTrace && lastLog.androidApiTrace.length > 0 && (
              <p className="text-[11px] font-mono text-[#9E97B8] break-all" dir="ltr" data-testid="android-api-trace">
                {lastLog.androidApiTrace.join(' | ')}
              </p>
            )}
          </div>
        </div>

        {/* Action Bar */}
        <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              disabled={!lastLog}
              onClick={handleRepeat}
              className="min-h-[44px] px-4 py-2 rounded-xl bg-[#161526] border border-white/10 text-xs font-medium text-white disabled:opacity-40 hover:border-[#D4AF37]/40 flex items-center gap-1.5 cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
              <span>{t(lang, 'تكرار الأمر', 'Repeat Last')}</span>
            </button>

            <button
              type="button"
              onClick={onNavigateFavorites}
              className="min-h-[44px] px-4 py-2 rounded-xl bg-[#161526] border border-white/10 text-xs font-medium text-[#E5C158] hover:border-[#D4AF37]/40 flex items-center gap-1.5 cursor-pointer"
            >
              <Star className="w-3.5 h-3.5" aria-hidden="true" />
              <span>{t(lang, 'الأوامر المفضلة', 'Favorite Commands')}</span>
            </button>
          </div>
        </div>

        {/* Quick Dialect & Multi-Command Presets */}
        <div className="space-y-2 border-t border-white/[0.08] pt-4">
          <p className="text-xs text-[#8E89A6]">
            {t(lang, 'تجربة سريعة بصياغات متنوعة (فصحى · مصري · أوامر متتابعة):', 'Quick Test Phrases (MSA · Egyptian · Multi-step):')}
          </p>
          <div className="flex flex-wrap gap-2">
            {(lang === 'ar' ? SAMPLE_PROMPTS_AR : SAMPLE_PROMPTS_EN).map((phrase) => (
              <button
                key={phrase}
                type="button"
                onClick={() => {
                  triggerHapticPulse(8);
                  onExecuteCommand(phrase, false);
                }}
                className="min-h-[40px] px-3 py-1.5 rounded-xl bg-[#161522]/85 border border-white/[0.09] text-xs text-[#D6D3E5] hover:border-[#A855F7] hover:text-white transition-colors cursor-pointer"
              >
                {phrase}
              </button>
            ))}
          </div>
        </div>
      </Digital3DCard>

      {/* Live 3D Liquid Glass Android Trace & Device State Panel */}
      <Digital3DCard intensity={2.4} className="xl:col-span-5 rounded-3xl liquid-glass p-6 space-y-5">
        <div className="border-b border-white/[0.08] pb-3 space-y-1">
          <h3 className="text-base font-bold text-white">
            {t(lang, 'تتبع تنفيذ أوامر Android الفعلي', 'Android Real-Time Intent & Hardware State')}
          </h3>
          <p className="text-xs text-[#8E89A6]">
            {t(
              lang,
              'في تطبيق Android المثبت تُنفّذ هذه الأوامر مباشرة عبر PackageManager وCameraManager وAudioManager وAndroid Intents الحقيقية.',
              'On native Android, these intents execute directly via PackageManager, CameraManager, AudioManager, and official Intents.',
            )}
          </p>
        </div>

        <div className="grid grid-cols-2 gap-3 tabular-nums">
          <div className="p-3.5 rounded-2xl liquid-glass-subtle space-y-1">
            <div className="flex items-center justify-between text-xs text-[#8E89A6]">
              <span>{t(lang, 'صوت الوسائط', 'Media Volume')}</span>
              <Digital3DIcon kind="volume" active={!deviceState.muted} size={22} />
            </div>
            <p className="text-lg font-bold text-white" data-testid="device-volume">
              {deviceState.muted ? t(lang, 'صامت', 'Muted') : `${deviceState.mediaVolume}%`}
            </p>
          </div>

          <div className="p-3.5 rounded-2xl liquid-glass-subtle space-y-1">
            <div className="flex items-center justify-between text-xs text-[#8E89A6]">
              <span>{t(lang, 'المصباح الخلفي', 'Flashlight')}</span>
              <Digital3DIcon kind="torch" active={deviceState.flashlightOn} size={22} />
            </div>
            <p className="text-lg font-bold text-white" data-testid="device-flashlight">
              {deviceState.flashlightOn ? t(lang, 'مُضاء', 'ON') : t(lang, 'مُطفأ', 'OFF')}
            </p>
          </div>

          <div className="p-3.5 rounded-2xl liquid-glass-subtle space-y-1">
            <div className="flex items-center justify-between text-xs text-[#8E89A6]">
              <span>{t(lang, 'سطوع الشاشة', 'Brightness')}</span>
              <Digital3DIcon kind="brightness" active={deviceState.brightness > 50} size={22} />
            </div>
            <p className="text-lg font-bold text-white" data-testid="device-brightness">
              {deviceState.brightness}%
            </p>
          </div>

          <div className="p-3.5 rounded-2xl liquid-glass-subtle space-y-1">
            <div className="flex items-center justify-between text-xs text-[#8E89A6]">
              <span>{t(lang, 'عدم الإزعاج', 'Do Not Disturb')}</span>
              <Digital3DIcon kind="dnd" active={deviceState.dndEnabled} size={22} />
            </div>
            <p className="text-lg font-bold text-white" data-testid="device-dnd">
              {deviceState.dndEnabled ? t(lang, 'مُفعّل', 'Active') : t(lang, 'متوقف', 'Off')}
            </p>
          </div>
        </div>

        <div className="space-y-2.5 text-xs">
          <div className="p-3.5 rounded-2xl liquid-glass-subtle flex items-center justify-between gap-2">
            <span className="text-[#8E89A6] flex items-center gap-2">
              <Camera className="w-4 h-4 text-[#A9A5BD]" aria-hidden="true" />
              <span>{t(lang, 'الكاميرا والتطبيق النشط', 'Camera & Active App')}</span>
            </span>
            <span className="font-semibold text-white" data-testid="device-active-app">
              {deviceState.activeApp || (deviceState.cameraActive ? t(lang, 'الكاميرا نشطة', 'Camera Active') : t(lang, 'الشاشة الرئيسية', 'Home Screen'))}
            </span>
          </div>

          {deviceState.activeChatContact && (
            <div className="p-3.5 rounded-2xl bg-[#7C3AED]/15 border border-[#A855F7]/30 flex items-center justify-between gap-2">
              <span className="text-[#D6D3E5]">{t(lang, 'المحادثة المفتوحة حالياً', 'Active Chat Context')}</span>
              <span className="font-semibold text-white">{deviceState.activeChatContact}</span>
            </div>
          )}

          <div className="p-3.5 rounded-2xl liquid-glass-subtle flex items-center justify-between gap-2">
            <span className="text-[#8E89A6] flex items-center gap-2">
              <Music className="w-4 h-4 text-[#A9A5BD]" aria-hidden="true" />
              <span>{t(lang, 'مشغل الوسائط', 'Media Player')}</span>
            </span>
            <span className="font-medium text-white truncate max-w-[180px]">
              {deviceState.mediaPlaying ? deviceState.currentTrack : t(lang, 'متوقف مؤقتاً', 'Paused')}
            </span>
          </div>

          {deviceState.messageDraft && (
            <div className="p-3.5 rounded-2xl bg-[#181726]/90 border border-[#D4AF37]/30 space-y-1">
              <p className="font-semibold text-[#E5C158]">
                {t(lang, `مسودة رسالة إلى: ${deviceState.messageDraft.recipient}`, `Draft to: ${deviceState.messageDraft.recipient}`)}
              </p>
              <p className="text-[#E4E1F0]">{deviceState.messageDraft.body}</p>
            </div>
          )}

          {deviceState.lastOpenedSettingsPage && (
            <div className="p-3.5 rounded-2xl liquid-glass-subtle flex items-center justify-between gap-2">
              <span className="text-[#8E89A6]">{t(lang, 'آخر شاشة إعدادات', 'Last Settings Intent')}</span>
              <span className="font-medium text-[#E5C158]">{deviceState.lastOpenedSettingsPage}</span>
            </div>
          )}

          <div className="pt-2 flex items-center justify-between text-[#8E89A6] tabular-nums border-t border-white/[0.08]">
            <span className="flex items-center gap-1.5">
              <Digital3DIcon kind="battery" active size={20} />
              <span>{deviceState.batteryLevel}%</span>
            </span>
            <span className="flex items-center gap-1.5">
              <HardDrive className="w-4 h-4 text-[#A9A5BD]" aria-hidden="true" />
              <span>
                {deviceState.storageAvailableGb} / {deviceState.storageTotalGb} GB
              </span>
            </span>
          </div>
        </div>

        <div className="space-y-2 border-t border-white/[0.08] pt-4">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-[#A9A5BD]">
              {t(lang, 'اختصارات الأوامر المفضلة', 'Quick Favorite Triggers')}
            </span>
            <button
              type="button"
              onClick={onNavigateFavorites}
              className="text-xs text-[#E5C158] hover:underline cursor-pointer"
            >
              {t(lang, 'عرض الكل', 'View All')}
            </button>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            {favorites.slice(0, 4).map((fav) => (
              <button
                key={fav.id}
                type="button"
                onClick={() => {
                  triggerHapticPulse(8);
                  onExecuteCommand(fav.phrase, false);
                }}
                className="min-h-[44px] px-3 py-2 rounded-xl bg-[#161522]/85 border border-white/[0.08] text-start hover:border-[#D4AF37]/40 transition-colors cursor-pointer"
              >
                <p className="text-xs font-medium text-white truncate">
                  {t(lang, fav.labelAr, fav.labelEn)}
                </p>
                <p className="text-[11px] text-[#8E89A6] truncate">{fav.phrase}</p>
              </button>
            ))}
          </div>
        </div>
      </Digital3DCard>
    </div>
  );
};
