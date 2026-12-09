import React, { useRef, useState } from 'react';
import { Download, RefreshCw, Trash2, Upload } from 'lucide-react';
import { t } from '../engine/i18n';
import { exportSettingsBundle, PersistedAppState } from '../engine/storage';
import { AssistantSettings, LanguageMode, SpeechDialect, VoicePersona } from '../engine/types';

interface SettingsScreenProps {
  lang: LanguageMode;
  settings: AssistantSettings;
  fullState: PersistedAppState;
  onUpdateSettings: (patch: Partial<AssistantSettings>) => void;
  onImportJson: (jsonText: string) => { ok: boolean; error?: string };
  onClearHistory: () => void;
  onWipeAllData: () => void;
}

export const SettingsScreen: React.FC<SettingsScreenProps> = ({
  lang,
  settings,
  fullState,
  onUpdateSettings,
  onImportJson,
  onClearHistory,
  onWipeAllData,
}) => {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);
  const [confirmWipe, setConfirmWipe] = useState(false);

  const handleExport = () => {
    const bundle = exportSettingsBundle(fullState);
    const blob = new Blob([bundle], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `ahg-voice-control-backup-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
    setFeedback({
      type: 'ok',
      text: t(lang, 'تم تصدير الإعدادات والأوامر المخصصة محلياً.', 'Settings and custom macros exported.'),
    });
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const text = await file.text();
    const res = onImportJson(text);
    if (res.ok) {
      setFeedback({
        type: 'ok',
        text: t(lang, 'تم استيراد الإعدادات بنجاح.', 'Settings imported successfully.'),
      });
    } else {
      setFeedback({
        type: 'err',
        text: res.error || t(lang, 'فشل استيراد الملف.', 'Failed to import JSON file.'),
      });
    }
    e.target.value = '';
  };

  return (
    <div className="space-y-6">
      <div className="border-b border-white/[0.08] pb-4 space-y-1">
        <h2 className="text-xl font-bold text-white">
          {t(lang, 'إعدادات التطبيق', 'Application Settings')}
        </h2>
        <p className="text-xs text-[#A9A5BD]">
          {t(
            lang,
            'تخصيص اللغة، النطق الصوتي، تأكيدات الأمان، والنسخ الاحتياطي المحلي (بدون سحابة).',
            'Configure language, speech output, safety confirmations, and local JSON backup.',
          )}
        </p>
      </div>

      {feedback && (
        <div
          className={`p-3.5 rounded-xl border text-xs ${
            feedback.type === 'ok'
              ? 'bg-emerald-950/50 border-emerald-500/40 text-emerald-200'
              : 'bg-red-950/50 border-red-500/40 text-red-200'
          }`}
        >
          {feedback.text}
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="p-6 rounded-3xl liquid-glass space-y-4">
          <h3 className="text-base font-bold text-white">
            {t(lang, 'اللغة والشخصية الصوتية والتشغيل', 'Language, Voice Persona & Operation')}
          </h3>

          <div className="flex items-center justify-between gap-4 py-2 border-b border-white/[0.06]">
            <div>
              <p className="text-sm font-medium text-white">
                {t(lang, 'لغة الواجهة والاتجاه (RTL/LTR)', 'Interface Language (RTL/LTR)')}
              </p>
              <p className="text-xs text-[#8E89A6]">
                {t(lang, 'خط النظام الأصلي تلقائياً بدون خطوط خارجية', 'Native OS system font automatically')}
              </p>
            </div>
            <div className="flex items-center gap-1 p-1 rounded-lg bg-[#09090F] border border-white/10">
              <button
                type="button"
                onClick={() => onUpdateSettings({ language: 'ar' })}
                className={`min-h-[36px] px-3 rounded-md text-xs font-medium cursor-pointer ${
                  settings.language === 'ar' ? 'bg-[#7C3AED] text-white' : 'text-[#A9A5BD]'
                }`}
              >
                العربية
              </button>
              <button
                type="button"
                onClick={() => onUpdateSettings({ language: 'en' })}
                className={`min-h-[36px] px-3 rounded-md text-xs font-medium cursor-pointer ${
                  settings.language === 'en' ? 'bg-[#7C3AED] text-white' : 'text-[#A9A5BD]'
                }`}
              >
                English
              </button>
            </div>
          </div>

          <div className="space-y-2 py-2 border-b border-white/[0.06]">
            <p className="text-sm font-medium text-white">
              {t(lang, 'الشخصية الصوتية للمساعد', 'Assistant Voice Persona')}
            </p>
            <div className="flex flex-wrap gap-2">
              {(
                [
                  { id: 'executive', ar: 'رسمية واضحة', en: 'Executive Calm' },
                  { id: 'friendly', ar: 'مصرية ودودة', en: 'Friendly Egyptian' },
                  { id: 'concise', ar: 'تقنية مختصرة', en: 'Tech Concise' },
                ] as { id: VoicePersona; ar: string; en: string }[]
              ).map((p) => (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => onUpdateSettings({ voicePersona: p.id })}
                  className={`min-h-[36px] px-3 rounded-xl text-xs font-medium border cursor-pointer ${
                    settings.voicePersona === p.id
                      ? 'bg-[#7C3AED]/30 border-[#A855F7] text-white'
                      : 'bg-[#09090F] border-white/10 text-[#A9A5BD]'
                  }`}
                >
                  {t(lang, p.ar, p.en)}
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 py-2 border-b border-white/[0.06]">
            <div className="space-y-1.5">
              <label htmlFor="settings-dialect" className="block text-xs text-[#A9A5BD]">
                {t(lang, 'لهجة التعرف والنطق', 'Speech Dialect')}
              </label>
              <select
                id="settings-dialect"
                value={settings.speechDialect}
                onChange={(e) => onUpdateSettings({ speechDialect: e.target.value as SpeechDialect })}
                className="w-full min-h-[40px] px-3 rounded-xl bg-[#09090F] border border-white/12 text-xs text-white"
              >
                <option value="ar-EG">العربية (المصرية) · ar-EG</option>
                <option value="ar-SA">العربية الفصحى · ar-SA</option>
                <option value="en-US">English · en-US</option>
              </select>
            </div>
            <div className="space-y-1.5">
              <label htmlFor="settings-rate" className="block text-xs text-[#A9A5BD]">
                {t(lang, `سرعة الكلام: ${settings.speechRate.toFixed(2)}x`, `Speech Rate: ${settings.speechRate.toFixed(2)}x`)}
              </label>
              <input
                id="settings-rate"
                type="range"
                min="0.75"
                max="1.5"
                step="0.05"
                value={settings.speechRate}
                onChange={(e) => onUpdateSettings({ speechRate: Number(e.target.value) })}
                className="w-full accent-[#A855F7] mt-2 cursor-pointer"
              />
            </div>
          </div>

          <label className="flex items-center justify-between gap-4 py-2 border-b border-white/[0.06] cursor-pointer">
            <div>
              <p className="text-sm font-medium text-white">
                {t(lang, 'الرد الصوتي (Text-to-Speech)', 'Spoken Voice Feedback (TTS)')}
              </p>
              <p className="text-xs text-[#8E89A6]">
                {t(lang, 'قراءة نتيجة تنفيذ الأمر صوتياً', 'Speak command results aloud')}
              </p>
            </div>
            <input
              type="checkbox"
              checked={settings.ttsEnabled}
              onChange={(e) => onUpdateSettings({ ttsEnabled: e.target.checked })}
              className="w-5 h-5 accent-[#7C3AED]"
            />
          </label>

          <label className="flex items-center justify-between gap-4 py-2 border-b border-white/[0.06] cursor-pointer">
            <div>
              <p className="text-sm font-medium text-red-300">
                {t(lang, 'مفتاح إيقاف الميكروفون (Kill Switch)', 'Microphone Kill Switch')}
              </p>
              <p className="text-xs text-[#8E89A6]">
                {t(lang, 'يقفل الاستماع الفوري والخلفي تماماً', 'Locks foreground and background mic listening')}
              </p>
            </div>
            <input
              type="checkbox"
              checked={settings.micKillSwitch}
              onChange={(e) =>
                onUpdateSettings({
                  micKillSwitch: e.target.checked,
                  continuousListening: e.target.checked ? false : settings.continuousListening,
                })
              }
              className="w-5 h-5 accent-red-500"
            />
          </label>

          <label className="flex items-center justify-between gap-4 py-2 border-b border-white/[0.06] cursor-pointer">
            <div>
              <p className="text-sm font-medium text-white">
                {t(lang, 'الاستماع المستمر الاختياري', 'Optional Continuous Listening')}
              </p>
              <p className="text-xs text-[#8E89A6]">
                {t(lang, 'لا يبدأ تلقائياً عند إعادة تشغيل الهاتف', 'Never auto-starts on device reboot')}
              </p>
            </div>
            <input
              type="checkbox"
              disabled={settings.micKillSwitch}
              checked={settings.continuousListening && !settings.micKillSwitch}
              onChange={(e) => onUpdateSettings({ continuousListening: e.target.checked })}
              className="w-5 h-5 accent-[#7C3AED]"
            />
          </label>

          <div className="space-y-1.5 pt-1">
            <label htmlFor="wake-word-input" className="block text-xs text-[#A9A5BD]">
              {t(lang, 'كلمة التنبيه المخصصة', 'Custom Wake Word')}
            </label>
            <input
              id="wake-word-input"
              type="text"
              maxLength={40}
              value={settings.wakeWord}
              onChange={(e) => onUpdateSettings({ wakeWord: e.target.value })}
              className="w-full min-h-[44px] px-3.5 py-2 rounded-xl bg-[#09090F] border border-white/12 text-sm text-white"
            />
          </div>
        </div>

        <div className="p-6 rounded-3xl liquid-glass space-y-4">
          <h3 className="text-base font-bold text-white">
            {t(lang, 'بوابات الأمان والنسخ الاحتياطي المحلي', 'Safety Gates & Local Data Management')}
          </h3>

          <label className="flex items-center justify-between gap-4 py-2 border-b border-white/[0.06] cursor-pointer">
            <span className="text-sm text-white">
              {t(lang, 'تأكيد صريح قبل إجراء المكالمات', 'Confirm before initiating phone calls')}
            </span>
            <input
              type="checkbox"
              checked={settings.requireConfirmForCalls}
              onChange={(e) => onUpdateSettings({ requireConfirmForCalls: e.target.checked })}
              className="w-5 h-5 accent-[#7C3AED]"
            />
          </label>

          <label className="flex items-center justify-between gap-4 py-2 border-b border-white/[0.06] cursor-pointer">
            <span className="text-sm text-white">
              {t(lang, 'مراجعة الرسائل قبل فتح الإرسال', 'Confirm before preparing SMS drafts')}
            </span>
            <input
              type="checkbox"
              checked={settings.requireConfirmForMessages}
              onChange={(e) => onUpdateSettings({ requireConfirmForMessages: e.target.checked })}
              className="w-5 h-5 accent-[#7C3AED]"
            />
          </label>

          <label className="flex items-center justify-between gap-4 py-2 border-b border-white/[0.06] cursor-pointer">
            <span className="text-sm text-white">
              {t(lang, 'تأكيد قبل تفعيل وضع عدم الإزعاج', 'Confirm before enabling Do Not Disturb')}
            </span>
            <input
              type="checkbox"
              checked={settings.requireConfirmForDnd}
              onChange={(e) => onUpdateSettings({ requireConfirmForDnd: e.target.checked })}
              className="w-5 h-5 accent-[#7C3AED]"
            />
          </label>

          <div className="flex flex-wrap gap-3 pt-2">
            <button
              type="button"
              onClick={handleExport}
              className="min-h-[44px] px-4 py-2 rounded-xl bg-[#181726] border border-white/10 text-xs font-medium text-white hover:border-[#D4AF37]/40 flex items-center gap-2 cursor-pointer"
            >
              <Download className="w-4 h-4 text-[#D4AF37]" aria-hidden="true" />
              <span>{t(lang, 'تصدير الإعدادات (JSON)', 'Export Settings')}</span>
            </button>

            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="min-h-[44px] px-4 py-2 rounded-xl bg-[#181726] border border-white/10 text-xs font-medium text-white hover:border-[#7C3AED] flex items-center gap-2 cursor-pointer"
            >
              <Upload className="w-4 h-4 text-[#7C3AED]" aria-hidden="true" />
              <span>{t(lang, 'استيراد الإعدادات', 'Import Settings')}</span>
            </button>
            <input
              ref={fileInputRef}
              type="file"
              accept="application/json"
              onChange={handleFileChange}
              className="hidden"
            />
          </div>

          <div className="pt-3 border-t border-white/[0.06] flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={() => {
                onClearHistory();
                setFeedback({
                  type: 'ok',
                  text: t(lang, 'تم حذف سجل العمليات.', 'Command history cleared.'),
                });
              }}
              className="min-h-[42px] px-4 py-2 rounded-xl bg-[#1A1624] border border-white/10 text-xs text-[#E4E1F0] hover:border-red-500/40 flex items-center gap-1.5 cursor-pointer"
            >
              <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" />
              <span>{t(lang, 'حذف سجل الأوامر', 'Clear History')}</span>
            </button>

            {!confirmWipe ? (
              <button
                type="button"
                onClick={() => setConfirmWipe(true)}
                className="min-h-[42px] px-4 py-2 rounded-xl bg-red-950/60 border border-red-500/35 text-xs font-medium text-red-200 flex items-center gap-1.5 cursor-pointer"
              >
                <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                <span>{t(lang, 'حذف جميع البيانات المحلية', 'Delete All Local Data')}</span>
              </button>
            ) : (
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    onWipeAllData();
                    setConfirmWipe(false);
                    setFeedback({
                      type: 'ok',
                      text: t(lang, 'تمت إعادة ضبط جميع البيانات المحلية.', 'All local data reset to defaults.'),
                    });
                  }}
                  className="min-h-[42px] px-4 py-2 rounded-xl bg-red-700 text-white text-xs font-semibold cursor-pointer"
                >
                  {t(lang, 'تأكيد المسح الكامل', 'Confirm Wipe')}
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmWipe(false)}
                  className="min-h-[42px] px-3 py-2 rounded-xl bg-[#181726] text-xs text-[#A9A5BD] cursor-pointer"
                >
                  {t(lang, 'إلغاء', 'Cancel')}
                </button>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
