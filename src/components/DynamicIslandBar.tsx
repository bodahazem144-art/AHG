import React from 'react';
import { Lock, Mic, ShieldAlert, Sparkles } from 'lucide-react';
import { motion } from 'motion/react';
import { t } from '../engine/i18n';
import { AssistantSettings, LanguageMode } from '../engine/types';

interface DynamicIslandBarProps {
  lang: LanguageMode;
  settings: AssistantSettings;
  isListening: boolean;
  awaitingConfirmation: boolean;
  lastIntentLabel: string | null;
}

export function triggerHapticPulse(pattern: number | number[] = 12): void {
  if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
    try {
      navigator.vibrate(pattern);
    } catch {
      // Ignore on desktop browsers without vibration motor
    }
  }
}

export const DynamicIslandBar: React.FC<DynamicIslandBarProps> = ({
  lang,
  settings,
  isListening,
  awaitingConfirmation,
  lastIntentLabel,
}) => {
  const personaLabel =
    settings.voicePersona === 'friendly'
      ? t(lang, 'ودودة', 'Friendly')
      : settings.voicePersona === 'concise'
        ? t(lang, 'مختصرة', 'Concise')
        : t(lang, 'رسمية', 'Executive');

  const isExpanded = isListening || awaitingConfirmation || settings.micKillSwitch;

  return (
    <div className="flex justify-center px-3 pt-2.5 pb-1">
      <motion.div
        layout
        transition={{ type: 'spring', stiffness: 360, damping: 28 }}
        className={`max-w-full rounded-full bg-[#07070E]/95 backdrop-blur-2xl border px-4 py-2 flex items-center justify-between gap-3 shadow-[0_10px_30px_rgba(124,58,237,0.18)] ${
          settings.micKillSwitch
            ? 'border-red-500/45'
            : isListening
              ? 'border-emerald-400/50'
              : awaitingConfirmation
                ? 'border-[#D4AF37]/60'
                : 'border-white/15'
        } ${isExpanded ? 'min-w-[280px] sm:min-w-[360px]' : 'min-w-[230px] sm:min-w-[290px]'}`}
        data-testid="dynamic-island-status"
      >
        <div className="flex items-center gap-2 min-w-0">
          {settings.micKillSwitch ? (
            <span className="w-2.5 h-2.5 rounded-full bg-red-500 shrink-0" aria-hidden="true" />
          ) : isListening ? (
            <span className="w-2.5 h-2.5 rounded-full bg-emerald-400 animate-pulse shrink-0" aria-hidden="true" />
          ) : awaitingConfirmation ? (
            <ShieldAlert className="w-3.5 h-3.5 text-[#D4AF37] shrink-0" aria-hidden="true" />
          ) : (
            <span className="w-2.5 h-2.5 rounded-full bg-[#A855F7] shrink-0" aria-hidden="true" />
          )}

          <span className="text-xs font-semibold text-white truncate">
            {settings.micKillSwitch
              ? t(lang, 'الميكروفون مقفل أمنياً', 'Mic Kill Switch ON')
              : isListening
                ? t(lang, 'استماع محلي مباشر', 'Live Offline Listening')
                : awaitingConfirmation
                  ? t(lang, 'بانتظار التأكيد الأمني', 'Confirm Action')
                  : t(lang, `AHG · ${settings.wakeWord}`, `AHG · ${settings.wakeWord}`)}
          </span>
        </div>

        <div className="flex items-center gap-2 shrink-0 text-[11px] text-[#C8C3DE]">
          <span className="hidden sm:inline-flex items-center gap-1 text-[#A855F7]">
            <Sparkles className="w-3 h-3" aria-hidden="true" />
            {personaLabel} · {settings.speechRate.toFixed(2)}x
          </span>
          {settings.micKillSwitch ? (
            <Lock className="w-3.5 h-3.5 text-red-400" aria-hidden="true" />
          ) : isListening ? (
            <Mic className="w-3.5 h-3.5 text-emerald-400" aria-hidden="true" />
          ) : lastIntentLabel ? (
            <span className="font-mono text-[10px] text-[#D4AF37] max-w-[110px] truncate" dir="ltr">
              {lastIntentLabel}
            </span>
          ) : (
            <span className="text-[10px] text-[#D4AF37]">{t(lang, 'محلي', 'Offline')}</span>
          )}
        </div>
      </motion.div>
    </div>
  );
};
