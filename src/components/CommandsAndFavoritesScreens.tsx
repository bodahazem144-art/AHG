import React, { useState } from 'react';
import { Play, Plus, Star, Trash2 } from 'lucide-react';
import { t } from '../engine/i18n';
import {
  CustomCommand,
  CustomMacroAction,
  FavoriteCommand,
  IntentType,
  LanguageMode,
} from '../engine/types';

interface CommandsScreenProps {
  lang: LanguageMode;
  customCommands: CustomCommand[];
  onCreateMacro: (macro: CustomCommand) => void;
  onDeleteMacro: (id: string) => void;
  onExecutePhrase: (phrase: string) => void;
}

const MACRO_ACTION_OPTIONS: { intent: IntentType; labelAr: string; labelEn: string }[] = [
  { intent: 'BRIGHTNESS_LOW', labelAr: 'خفض سطوع الشاشة إلى 20%', labelEn: 'Lower brightness to 20%' },
  { intent: 'MEDIA_VOLUME_DOWN', labelAr: 'خفض صوت الوسائط', labelEn: 'Lower media volume' },
  { intent: 'VOLUME_UP', labelAr: 'رفع مستوى الصوت', labelEn: 'Increase volume' },
  { intent: 'VOLUME_MUTE', labelAr: 'كتم الصوت (صامت)', labelEn: 'Mute sound' },
  { intent: 'DND_ON', labelAr: 'تفعيل عدم الإزعاج (يتطلب تأكيداً)', labelEn: 'Enable Do Not Disturb (confirm)' },
  { intent: 'FLASHLIGHT_ON', labelAr: 'تشغيل المصباح', labelEn: 'Turn flashlight on' },
  { intent: 'FLASHLIGHT_OFF', labelAr: 'إطفاء المصباح', labelEn: 'Turn flashlight off' },
  { intent: 'OPEN_BLUETOOTH_SETTINGS', labelAr: 'فتح إعدادات البلوتوث', labelEn: 'Open Bluetooth settings' },
  { intent: 'OPEN_WIFI_SETTINGS', labelAr: 'فتح إعدادات Wi-Fi', labelEn: 'Open Wi-Fi settings' },
  { intent: 'OPEN_CAMERA', labelAr: 'فتح الكاميرا', labelEn: 'Open Camera' },
];

const BUILTIN_CATEGORIES: {
  titleAr: string;
  titleEn: string;
  examplesAr: string[];
  examplesEn: string[];
}[] = [
  {
    titleAr: 'الصوت والوسائط',
    titleEn: 'Audio & Media',
    examplesAr: ['ارفع الصوت', 'وطّي الصوت شوية', 'اجعل الصوت صامتاً', 'شغل الموسيقى', 'أوقف الموسيقى'],
    examplesEn: ['volume up', 'lower volume', 'mute audio', 'play music', 'pause music'],
  },
  {
    titleAr: 'الإضاءة والشاشة والكاميرا',
    titleEn: 'Torch, Display & Camera',
    examplesAr: ['شغل المصباح', 'شغل الكشاف', 'أطفئ المصباح', 'افتح الكاميرا', 'التقط صورة'],
    examplesEn: ['turn on flashlight', 'turn off flashlight', 'open camera', 'take a photo'],
  },
  {
    titleAr: 'الاتصالات والإعدادات الرسمية',
    titleEn: 'Connectivity & Settings',
    examplesAr: ['شغل البلوتوث', 'افتح إعدادات الواي فاي', 'افتح الإعدادات', 'فعّل وضع عدم الإزعاج'],
    examplesEn: ['open bluetooth settings', 'open wifi settings', 'open settings', 'enable do not disturb'],
  },
  {
    titleAr: 'المكالمات والرسائل والنظام',
    titleEn: 'Calls, Messaging & System',
    examplesAr: ['اتصل بأحمد', 'أرسل رسالة إلى سارة', 'كم الساعة؟', 'ما نسبة البطارية؟', 'ارجع إلى الشاشة الرئيسية'],
    examplesEn: ['call Ahmed', 'send message to Sara', 'what time is it', 'battery level', 'go home'],
  },
];

export const CommandsScreen: React.FC<CommandsScreenProps> = ({
  lang,
  customCommands,
  onCreateMacro,
  onDeleteMacro,
  onExecutePhrase,
}) => {
  const [triggerAr, setTriggerAr] = useState('');
  const [triggerEn, setTriggerEn] = useState('');
  const [selectedIntents, setSelectedIntents] = useState<IntentType[]>([
    'BRIGHTNESS_LOW',
    'MEDIA_VOLUME_DOWN',
  ]);
  const [requiresConfirmation, setRequiresConfirmation] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const toggleAction = (intent: IntentType) => {
    setSelectedIntents((prev) =>
      prev.includes(intent) ? prev.filter((item) => item !== intent) : [...prev, intent],
    );
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!triggerAr.trim()) {
      setErrorMsg(t(lang, 'يرجى كتابة العبارة الصوتية للأمر المخصص.', 'Please enter a trigger phrase.'));
      return;
    }
    if (selectedIntents.length === 0) {
      setErrorMsg(t(lang, 'اختر إجراءً واحداً على الأقل.', 'Select at least one action.'));
      return;
    }
    setErrorMsg(null);
    const actions: CustomMacroAction[] = selectedIntents.map((intent) => {
      const opt = MACRO_ACTION_OPTIONS.find((o) => o.intent === intent)!;
      return { intent: opt.intent, labelAr: opt.labelAr, labelEn: opt.labelEn };
    });
    onCreateMacro({
      id: `macro_${Date.now()}`,
      triggerPhraseAr: triggerAr.trim(),
      triggerPhraseEn: triggerEn.trim() || triggerAr.trim(),
      actions,
      requiresConfirmation,
      createdAt: new Date().toISOString(),
    });
    setTriggerAr('');
    setTriggerEn('');
  };

  return (
    <div className="space-y-6">
      <div className="border-b border-white/[0.08] pb-4 space-y-1">
        <h2 className="text-xl font-bold text-white">
          {t(lang, 'شاشة الأوامر والأوامر المخصصة', 'Voice Commands & Custom Macro Builder')}
        </h2>
        <p className="text-xs text-[#A9A5BD]">
          {t(
            lang,
            'أنشئ أوامر صوتية مركبة بعدة إجراءات متتابعة مع فرض التأكيد على الإجراءات الحساسة.',
            'Create multi-action custom voice routines with mandatory confirmation for sensitive actions.',
          )}
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Macro Builder Form */}
        <form
          onSubmit={handleSubmit}
          className="lg:col-span-5 p-6 rounded-2xl bg-[#11111A] border border-white/[0.08] space-y-4"
        >
          <h3 className="text-base font-bold text-white">
            {t(lang, 'إنشاء أمر مخصص جديد', 'Create Custom Command')}
          </h3>

          <div className="space-y-1.5">
            <label htmlFor="macro-trigger-ar" className="block text-xs text-[#A9A5BD]">
              {t(lang, 'العبارة الصوتية (عربي)', 'Voice Trigger Phrase (Arabic)')}
            </label>
            <input
              id="macro-trigger-ar"
              type="text"
              value={triggerAr}
              onChange={(e) => setTriggerAr(e.target.value)}
              placeholder={t(lang, 'مثال: وضع الدراسة', 'e.g., Study Mode')}
              className="w-full min-h-[44px] px-3.5 py-2 rounded-xl bg-[#09090F] border border-white/12 text-sm text-white placeholder-[#6A6680] focus:outline-none focus:border-[#7C3AED]"
            />
          </div>

          <div className="space-y-1.5">
            <label htmlFor="macro-trigger-en" className="block text-xs text-[#A9A5BD]">
              {t(lang, 'العبارة الصوتية (إنجليزي - اختياري)', 'Voice Trigger Phrase (English - optional)')}
            </label>
            <input
              id="macro-trigger-en"
              type="text"
              value={triggerEn}
              onChange={(e) => setTriggerEn(e.target.value)}
              placeholder="e.g., study mode"
              className="w-full min-h-[44px] px-3.5 py-2 rounded-xl bg-[#09090F] border border-white/12 text-sm text-white placeholder-[#6A6680] focus:outline-none focus:border-[#7C3AED]"
            />
          </div>

          <div className="space-y-2">
            <p className="text-xs font-medium text-[#A9A5BD]">
              {t(lang, 'اختر الإجراءات المتتابعة:', 'Select Sequential Actions:')}
            </p>
            <div className="grid grid-cols-1 gap-1.5 max-h-56 overflow-y-auto pr-1">
              {MACRO_ACTION_OPTIONS.map((opt) => {
                const checked = selectedIntents.includes(opt.intent);
                return (
                  <label
                    key={opt.intent}
                    className={`min-h-[42px] px-3 py-2 rounded-lg border text-xs flex items-center gap-2.5 cursor-pointer transition-colors ${
                      checked
                        ? 'bg-[#7C3AED]/20 border-[#7C3AED]/60 text-white'
                        : 'bg-[#0B0B12] border-white/[0.06] text-[#A9A5BD]'
                    }`}
                  >
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={() => toggleAction(opt.intent)}
                      className="accent-[#7C3AED]"
                    />
                    <span>{t(lang, opt.labelAr, opt.labelEn)}</span>
                  </label>
                );
              })}
            </div>
          </div>

          <label className="flex items-center gap-2.5 text-xs text-[#D6D3E5] cursor-pointer">
            <input
              type="checkbox"
              checked={requiresConfirmation}
              onChange={(e) => setRequiresConfirmation(e.target.checked)}
              className="accent-[#D4AF37]"
            />
            <span>
              {t(lang, 'طلب تأكيد قبل تنفيذ الإجراءات الحساسة', 'Require confirmation for sensitive actions')}
            </span>
          </label>

          {errorMsg && <p className="text-xs text-red-400">{errorMsg}</p>}

          <button
            type="submit"
            className="w-full min-h-[46px] px-5 py-2.5 rounded-xl bg-gradient-to-r from-[#7C3AED] to-[#5B21B6] text-white text-sm font-semibold flex items-center justify-center gap-2 cursor-pointer"
          >
            <Plus className="w-4 h-4" aria-hidden="true" />
            <span>{t(lang, 'حفظ الأمر المخصص', 'Save Custom Command')}</span>
          </button>
        </form>

        {/* Saved Custom Macros & Built-in Library */}
        <div className="lg:col-span-7 space-y-6">
          <div className="p-6 rounded-2xl bg-[#11111A] border border-white/[0.08] space-y-4">
            <h3 className="text-base font-bold text-white">
              {t(lang, 'الأوامر المخصصة المحفوظة محلياً', 'Locally Saved Custom Commands')}
            </h3>
            {customCommands.length === 0 ? (
              <p className="text-xs text-[#8E89A6]">
                {t(lang, 'لا توجد أوامر مخصصة بعد.', 'No custom commands saved yet.')}
              </p>
            ) : (
              <div className="space-y-3">
                {customCommands.map((cmd) => (
                  <div
                    key={cmd.id}
                    className="p-4 rounded-xl bg-[#0B0B12] border border-white/[0.06] flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                  >
                    <div className="space-y-1">
                      <p className="text-sm font-semibold text-white">
                        {t(lang, cmd.triggerPhraseAr, cmd.triggerPhraseEn)}
                      </p>
                      <p className="text-xs text-[#8E89A6]">
                        {cmd.actions.map((a) => t(lang, a.labelAr, a.labelEn)).join(' · ')}
                      </p>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() => onExecutePhrase(lang === 'ar' ? cmd.triggerPhraseAr : cmd.triggerPhraseEn)}
                        className="min-h-[40px] px-3.5 py-1.5 rounded-lg bg-[#7C3AED]/20 border border-[#7C3AED]/40 text-xs font-medium text-white flex items-center gap-1 cursor-pointer"
                      >
                        <Play className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>{t(lang, 'تنفيذ', 'Run')}</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => onDeleteMacro(cmd.id)}
                        aria-label={t(lang, `حذف ${cmd.triggerPhraseAr}`, `Delete ${cmd.triggerPhraseEn}`)}
                        className="min-h-[40px] min-w-[40px] rounded-lg bg-[#1A1624] border border-white/10 text-red-300 hover:bg-red-950/60 flex items-center justify-center cursor-pointer"
                      >
                        <Trash2 className="w-4 h-4" aria-hidden="true" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="p-6 rounded-2xl bg-[#11111A] border border-white/[0.08] space-y-4">
            <h3 className="text-base font-bold text-white">
              {t(lang, 'أمثلة الأوامر المدمجة (اضغط للتجربة)', 'Built-in Command Library (Click to Test)')}
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {BUILTIN_CATEGORIES.map((cat) => (
                <div key={cat.titleEn} className="p-4 rounded-xl bg-[#0B0B12] border border-white/[0.06] space-y-2.5">
                  <h4 className="text-xs font-semibold text-[#E5C158]">
                    {t(lang, cat.titleAr, cat.titleEn)}
                  </h4>
                  <div className="flex flex-wrap gap-1.5">
                    {(lang === 'ar' ? cat.examplesAr : cat.examplesEn).map((ex) => (
                      <button
                        key={ex}
                        type="button"
                        onClick={() => onExecutePhrase(ex)}
                        className="min-h-[36px] px-2.5 py-1 rounded-lg bg-[#161522] border border-white/[0.07] text-xs text-[#D6D3E5] hover:border-[#7C3AED] hover:text-white cursor-pointer"
                      >
                        {ex}
                      </button>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

interface FavoritesScreenProps {
  lang: LanguageMode;
  favorites: FavoriteCommand[];
  onAddFavorite: (phrase: string, labelAr: string) => void;
  onRemoveFavorite: (id: string) => void;
  onRunFavorite: (phrase: string) => void;
}

export const FavoritesScreen: React.FC<FavoritesScreenProps> = ({
  lang,
  favorites,
  onAddFavorite,
  onRemoveFavorite,
  onRunFavorite,
}) => {
  const [phrase, setPhrase] = useState('');
  const [label, setLabel] = useState('');

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!phrase.trim()) return;
    onAddFavorite(phrase.trim(), label.trim() || phrase.trim());
    setPhrase('');
    setLabel('');
  };

  return (
    <div className="space-y-6">
      <div className="border-b border-white/[0.08] pb-4 space-y-1">
        <h2 className="text-xl font-bold text-white">
          {t(lang, 'الأوامر المفضلة', 'Favorite Voice Commands')}
        </h2>
        <p className="text-xs text-[#A9A5BD]">
          {t(
            lang,
            'وصول سريع لأكثر أوامرك اليومية استخداماً والمحفوظة محلياً.',
            'Quick access to your most frequently used local voice commands.',
          )}
        </p>
      </div>

      <form
        onSubmit={handleSubmit}
        className="p-5 rounded-2xl bg-[#11111A] border border-white/[0.08] grid grid-cols-1 md:grid-cols-12 gap-3 items-end"
      >
        <div className="md:col-span-5 space-y-1">
          <label htmlFor="fav-phrase" className="block text-xs text-[#A9A5BD]">
            {t(lang, 'نص الأمر الصوتي', 'Command Phrase')}
          </label>
          <input
            id="fav-phrase"
            type="text"
            value={phrase}
            onChange={(e) => setPhrase(e.target.value)}
            placeholder={t(lang, 'مثال: افتح يوتيوب وارفع الصوت', 'e.g., open YouTube and volume up')}
            className="w-full min-h-[44px] px-3.5 py-2 rounded-xl bg-[#09090F] border border-white/12 text-sm text-white placeholder-[#6A6680]"
          />
        </div>
        <div className="md:col-span-5 space-y-1">
          <label htmlFor="fav-label" className="block text-xs text-[#A9A5BD]">
            {t(lang, 'الوصف المختصر', 'Short Label')}
          </label>
          <input
            id="fav-label"
            type="text"
            value={label}
            onChange={(e) => setLabel(e.target.value)}
            placeholder={t(lang, 'مثال: تشغيل يوتيوب سريعاً', 'e.g., Quick YouTube launch')}
            className="w-full min-h-[44px] px-3.5 py-2 rounded-xl bg-[#09090F] border border-white/12 text-sm text-white placeholder-[#6A6680]"
          />
        </div>
        <div className="md:col-span-2">
          <button
            type="submit"
            className="w-full min-h-[44px] px-4 py-2 rounded-xl bg-gradient-to-r from-[#7C3AED] to-[#5B21B6] text-white text-sm font-semibold cursor-pointer"
          >
            {t(lang, 'إضافة', 'Add')}
          </button>
        </div>
      </form>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {favorites.map((fav) => (
          <div
            key={fav.id}
            className="p-5 rounded-2xl bg-[#11111A] border border-white/[0.08] flex items-center justify-between gap-4"
          >
            <div className="space-y-1 min-w-0">
              <div className="flex items-center gap-2">
                <Star className="w-4 h-4 text-[#D4AF37] shrink-0" aria-hidden="true" />
                <p className="text-sm font-semibold text-white truncate">
                  {t(lang, fav.labelAr, fav.labelEn)}
                </p>
              </div>
              <p className="text-xs text-[#A9A5BD] truncate">{fav.phrase}</p>
              <p className="text-[11px] text-[#76728E] tabular-nums">
                {t(lang, `مرات التشغيل: ${fav.usageCount}`, `Runs: ${fav.usageCount}`)}
              </p>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => onRunFavorite(fav.phrase)}
                className="min-h-[44px] px-4 py-2 rounded-lg bg-[#7C3AED]/20 border border-[#7C3AED]/40 text-xs font-medium text-white hover:bg-[#7C3AED]/35 cursor-pointer"
              >
                {t(lang, 'تشغيل', 'Run')}
              </button>
              <button
                type="button"
                onClick={() => onRemoveFavorite(fav.id)}
                aria-label={t(lang, `حذف ${fav.labelAr}`, `Remove ${fav.labelEn}`)}
                className="min-h-[44px] min-w-[44px] rounded-lg bg-[#1A1624] border border-white/10 text-red-300 hover:bg-red-950/60 flex items-center justify-center cursor-pointer"
              >
                <Trash2 className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};
