import React from 'react';
import { ArrowLeft, ArrowRight, Mic, ShieldCheck, Smartphone, WifiOff } from 'lucide-react';
import { LanguageMode } from '../engine/types';
import { t } from '../engine/i18n';

interface SplashScreenProps {
  lang: LanguageMode;
  onContinue: () => void;
  onSkipToAssistant: () => void;
}

export const SplashScreen: React.FC<SplashScreenProps> = ({
  lang,
  onContinue,
  onSkipToAssistant,
}) => {
  return (
    <div className="min-h-screen bg-[#08080C] text-[#F5F4F8] flex flex-col items-center justify-center px-6 py-12 relative overflow-hidden">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_50%_35%,rgba(124,58,237,0.18),transparent_60%)]"
      />
      <div className="relative z-10 max-w-xl w-full text-center space-y-8">
        <div className="mx-auto w-24 h-24 rounded-full bg-[#141320] border border-[#D4AF37]/40 flex items-center justify-center shadow-[0_0_60px_rgba(124,58,237,0.22)]">
          <Mic className="w-10 h-10 text-[#D4AF37]" aria-hidden="true" />
        </div>

        <div className="space-y-3">
          <p className="text-xs tracking-widest text-[#D4AF37] font-medium">
            {t(lang, 'النسخة الاحترافية المتكاملة', 'ULTIMATE EDITION')}
          </p>
          <h1 className="text-3xl sm:text-5xl font-bold tracking-tight text-white">
            AHG VOICE CONTROL
          </h1>
          <p className="text-base sm:text-lg text-[#A9A5BD] leading-relaxed">
            {t(
              lang,
              'مساعد صوتي شخصي يعمل محلياً دون إنترنت للتحكم الآمن في وظائف الهاتف باللغة العربية الفصحى واللهجة المصرية والإنجليزية.',
              'Offline-first personal voice control assistant for Android supporting Modern Standard Arabic, Egyptian Arabic, and English.',
            )}
          </p>
        </div>

        <div className="flex flex-col sm:flex-row items-center justify-center gap-4 pt-2">
          <button
            type="button"
            onClick={onContinue}
            className="w-full sm:w-auto min-h-[48px] px-8 py-3 rounded-xl bg-gradient-to-r from-[#7C3AED] to-[#5B21B6] text-white font-semibold hover:opacity-95 transition-opacity flex items-center justify-center gap-2 cursor-pointer"
          >
            <span>{t(lang, 'ابدأ التجهيز', 'Continue Setup')}</span>
            {lang === 'ar' ? (
              <ArrowLeft className="w-4 h-4" aria-hidden="true" />
            ) : (
              <ArrowRight className="w-4 h-4" aria-hidden="true" />
            )}
          </button>
          <button
            type="button"
            onClick={onSkipToAssistant}
            className="w-full sm:w-auto min-h-[48px] px-6 py-3 rounded-xl bg-[#141320] border border-white/10 text-[#E4E1F0] font-medium hover:border-[#D4AF37]/40 transition-colors cursor-pointer"
          >
            {t(lang, 'الدخول للمساعد مباشرة', 'Open Assistant')}
          </button>
        </div>

        <p className="text-xs text-[#76728E]">
          {t(
            lang,
            'تشغيل محلي بالكامل · بدون حسابات · بدون إرسال تسجيلات صوتية لخوادم خارجية',
            '100% Local Processing · No Accounts · Zero Audio Uploaded',
          )}
        </p>
      </div>
    </div>
  );
};

interface WelcomeScreenProps {
  lang: LanguageMode;
  onStartAssistant: () => void;
  onReviewPermissions: () => void;
  onToggleLanguage: () => void;
}

export const WelcomeScreen: React.FC<WelcomeScreenProps> = ({
  lang,
  onStartAssistant,
  onReviewPermissions,
  onToggleLanguage,
}) => {
  const pillars = [
    {
      icon: WifiOff,
      titleAr: 'عمل محلي دون إنترنت 100%',
      titleEn: '100% Offline-First Core',
      descAr:
        'يعتمد على Android On-Device SpeechRecognizer عند توفر حزمة اللغة العربية المحلية، مع محرك تحليل أوامر محلي داخل الجهاز دون خوادم.',
      descEn:
        'Uses Android On-Device SpeechRecognizer when the offline pack is installed, paired with an entirely local command parser.',
    },
    {
      icon: ShieldCheck,
      titleAr: 'أمان وتأكيد صريح للإجراءات الحساسة',
      titleEn: 'Explicit Confirmation Gate',
      descAr:
        'لا تُجرى مكالمات ولا تُرسل رسائل بصمت. كل إجراء حساس يتطلب موافقتك الواضحة مع زر إيقاف طوارئ فوري.',
      descEn:
        'No silent SMS or unconfirmed calls. Every sensitive action requires your explicit approval and supports instant Emergency Stop.',
    },
    {
      icon: Smartphone,
      titleAr: 'التزام كامل بسياسات Android الرسمية',
      titleEn: 'Official Android SDK Compliance',
      descAr:
        'يوضح التطبيق قيود النظام بشفافية (مثل فتح شاشة إعدادات Wi-Fi/Bluetooth الرسمية بدلاً من تجاوز حماية النظام).',
      descEn:
        'Transparently respects Android OS restrictions (opening official Wi-Fi/Bluetooth panels instead of bypassing OS boundaries).',
    },
  ];

  return (
    <div className="min-h-screen bg-[#08080C] text-[#F5F4F8] flex flex-col justify-center px-6 py-12">
      <div className="max-w-4xl mx-auto w-full space-y-8">
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-white/[0.08] pb-6">
          <div className="space-y-1">
            <p className="text-xs text-[#D4AF37] font-medium">
              AHG VOICE CONTROL · {t(lang, 'شاشة الترحيب', 'Welcome')}
            </p>
            <h1 className="text-2xl sm:text-3xl font-bold text-white">
              {t(lang, 'مرحباً بك في نظام التحكم الصوتي الآمن', 'Welcome to Safe Voice Control')}
            </h1>
          </div>
          <button
            type="button"
            onClick={onToggleLanguage}
            className="min-h-[44px] px-4 py-2 rounded-lg bg-[#141320] border border-white/10 text-sm text-[#E4E1F0] hover:border-[#D4AF37]/40 transition-colors cursor-pointer"
          >
            {lang === 'ar' ? 'English Interface' : 'الواجهة العربية'}
          </button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {pillars.map((item) => {
            const Icon = item.icon;
            return (
              <div
                key={item.titleEn}
                className="p-6 rounded-2xl bg-[#11111A] border border-white/[0.08] space-y-3"
              >
                <div className="w-10 h-10 rounded-xl bg-[#7C3AED]/15 border border-[#7C3AED]/30 flex items-center justify-center text-[#D4AF37]">
                  <Icon className="w-5 h-5" aria-hidden="true" />
                </div>
                <h2 className="text-lg font-semibold text-white">
                  {t(lang, item.titleAr, item.titleEn)}
                </h2>
                <p className="text-sm text-[#A9A5BD] leading-relaxed">
                  {t(lang, item.descAr, item.descEn)}
                </p>
              </div>
            );
          })}
        </div>

        <div className="p-5 rounded-2xl bg-[#141320] border border-[#D4AF37]/25 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
          <div className="space-y-1">
            <h3 className="text-sm font-semibold text-[#E5C158]">
              {t(lang, 'ملاحظة مهمة حول وضع المتصفح ومشروع Android الكامل', 'Browser Sandbox & Full Android Kotlin Project')}
            </h3>
            <p className="text-xs sm:text-sm text-[#A9A5BD] leading-relaxed">
              {t(
                lang,
                'تعمل هذه الواجهة كبيئة تفاعلية لاختبار محرك الأوامر العربي/المصري والإنجليزي مباشرة، بينما يتوفر كود مشروع Android Native (Kotlin + Jetpack Compose + Room + Tests) كاملاً للتصفح والتصدير من شاشة معلومات المشروع.',
                'This web workspace runs the live bilingual NLU engine and hardware state sandbox, while the complete Android Native Kotlin + Jetpack Compose + Room project is inspectable in Android Project & Info.',
              )}
            </p>
          </div>
          <button
            type="button"
            onClick={onReviewPermissions}
            className="shrink-0 min-h-[44px] px-4 py-2 rounded-lg border border-white/15 text-sm text-white hover:bg-white/5 transition-colors cursor-pointer"
          >
            {t(lang, 'مراجعة الصلاحيات', 'Review Permissions')}
          </button>
        </div>

        <div className="flex flex-wrap items-center justify-end gap-4">
          <button
            type="button"
            onClick={onStartAssistant}
            className="min-h-[48px] px-8 py-3 rounded-xl bg-gradient-to-r from-[#7C3AED] to-[#5B21B6] text-white font-semibold hover:opacity-95 transition-opacity cursor-pointer"
          >
            {t(lang, 'الانتقال إلى المساعد الصوتي', 'Launch Voice Assistant')}
          </button>
        </div>
      </div>
    </div>
  );
};
