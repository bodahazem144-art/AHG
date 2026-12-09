import React, { useState } from 'react';
import { History, OctagonAlert, ShieldAlert, ShieldCheck, Trash2 } from 'lucide-react';
import { t } from '../engine/i18n';
import {
  CommandLogEntry,
  LanguageMode,
  PermissionId,
  PermissionState,
} from '../engine/types';

interface HistoryScreenProps {
  lang: LanguageMode;
  history: CommandLogEntry[];
  onClearHistory: () => void;
  onReplay: (phrase: string) => void;
}

export const HistoryScreen: React.FC<HistoryScreenProps> = ({
  lang,
  history,
  onClearHistory,
  onReplay,
}) => {
  const [statusFilter, setStatusFilter] = useState<'all' | CommandLogEntry['status']>('all');

  const filtered = history.filter((item) =>
    statusFilter === 'all' ? true : item.status === statusFilter,
  );

  const statusLabel = (s: CommandLogEntry['status']) => {
    switch (s) {
      case 'executed':
        return t(lang, 'تم التنفيذ', 'Executed');
      case 'awaiting_confirmation':
        return t(lang, 'بانتظار التأكيد', 'Awaiting Confirm');
      case 'blocked_permission':
        return t(lang, 'مرفوض (صلاحية)', 'Blocked (Permission)');
      case 'cancelled':
        return t(lang, 'مُلغى', 'Cancelled');
      case 'rejected_unknown':
        return t(lang, 'مرفوض (غير مفهوم)', 'Rejected (Unknown)');
      default:
        return t(lang, 'خطأ', 'Error');
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-white/[0.08] pb-4">
        <div className="space-y-1">
          <h2 className="text-xl font-bold text-white">
            {t(lang, 'سجل العمليات والأوامر', 'Command Execution History')}
          </h2>
          <p className="text-xs text-[#A9A5BD]">
            {t(
              lang,
              'سجل محلي محفوظ على الجهاز فقط لمتابعة نتائج التنفيذ.',
              'Locally persisted audit trail of executed, blocked, and cancelled commands.',
            )}
          </p>
        </div>

        <button
          type="button"
          onClick={onClearHistory}
          disabled={history.length === 0}
          className="min-h-[44px] px-4 py-2 rounded-xl bg-red-950/50 border border-red-500/30 text-xs font-medium text-red-200 disabled:opacity-40 flex items-center gap-2 cursor-pointer"
        >
          <Trash2 className="w-4 h-4" aria-hidden="true" />
          <span>{t(lang, 'حذف السجل', 'Clear History')}</span>
        </button>
      </div>

      <div className="flex flex-wrap items-center gap-1.5 p-1 rounded-xl bg-[#11111A] border border-white/[0.08] w-fit">
        {(['all', 'executed', 'blocked_permission', 'cancelled', 'rejected_unknown'] as const).map(
          (filter) => (
            <button
              key={filter}
              type="button"
              onClick={() => setStatusFilter(filter)}
              className={`min-h-[38px] px-3 py-1.5 rounded-lg text-xs font-medium transition-colors cursor-pointer ${
                statusFilter === filter
                  ? 'bg-[#7C3AED] text-white'
                  : 'text-[#A9A5BD] hover:text-white'
              }`}
            >
              {filter === 'all' ? t(lang, 'الكل', 'All') : statusLabel(filter)}
            </button>
          ),
        )}
      </div>

      {filtered.length === 0 ? (
        <div className="p-10 rounded-2xl bg-[#11111A] border border-white/[0.08] text-center space-y-2">
          <History className="w-8 h-8 text-[#5C5873] mx-auto" aria-hidden="true" />
          <p className="text-sm text-[#A9A5BD]">
            {t(lang, 'لا توجد عمليات مسجلة في هذا التصنيف.', 'No command logs in this filter yet.')}
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {filtered.map((entry) => (
            <div
              key={entry.id}
              className="p-4 rounded-2xl bg-[#11111A] border border-white/[0.08] flex flex-col sm:flex-row sm:items-center justify-between gap-3"
            >
              <div className="space-y-1 min-w-0">
                <div className="flex flex-wrap items-center gap-2 text-xs text-[#8E89A6] tabular-nums">
                  <span>{new Date(entry.timestamp).toLocaleTimeString()}</span>
                  <span aria-hidden="true">·</span>
                  <span
                    className={
                      entry.status === 'executed'
                        ? 'text-emerald-400'
                        : entry.status === 'blocked_permission' || entry.status === 'rejected_unknown'
                          ? 'text-amber-300'
                          : 'text-[#A9A5BD]'
                    }
                  >
                    {statusLabel(entry.status)}
                  </span>
                  <span aria-hidden="true">·</span>
                  <span>{t(lang, 'محلي', 'Offline')}</span>
                </div>
                <p className="text-sm font-semibold text-white">{entry.rawInput}</p>
                <p className="text-xs text-[#A9A5BD]">
                  {t(lang, entry.responseAr, entry.responseEn)}
                </p>
              </div>
              <button
                type="button"
                onClick={() => onReplay(entry.rawInput)}
                className="shrink-0 min-h-[40px] px-4 py-1.5 rounded-lg bg-[#181726] border border-white/10 text-xs text-white hover:border-[#7C3AED] cursor-pointer"
              >
                {t(lang, 'إعادة التشغيل', 'Replay')}
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};

interface PermissionsScreenProps {
  lang: LanguageMode;
  permissions: PermissionState[];
  onTogglePermission: (id: PermissionId) => void;
}

export const PermissionsScreen: React.FC<PermissionsScreenProps> = ({
  lang,
  permissions,
  onTogglePermission,
}) => {
  return (
    <div className="space-y-6">
      <div className="border-b border-white/[0.08] pb-4 space-y-1">
        <h2 className="text-xl font-bold text-white">
          {t(lang, 'مدير الصلاحيات الذكي', 'Runtime Permissions Manager')}
        </h2>
        <p className="text-xs text-[#A9A5BD]">
          {t(
            lang,
            'تُطلب كل صلاحية عند الحاجة فقط مع توضيح السبب وقيود Android الرسمية. يمكنك تبديلها هنا لاختبار سلوك الرفض والسحب.',
            'Each permission is requested just-in-time with clear rationale and OS limits. Toggle below to test permission revocation behavior.',
          )}
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {permissions.map((perm) => (
          <div
            key={perm.id}
            className="p-5 rounded-2xl bg-[#11111A] border border-white/[0.08] flex flex-col justify-between gap-4"
          >
            <div className="space-y-2">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <h3 className="text-base font-bold text-white">
                    {t(lang, perm.nameAr, perm.nameEn)}
                  </h3>
                  <p className="text-[11px] font-mono text-[#D4AF37]" dir="ltr">
                    {perm.androidManifestName}
                  </p>
                </div>
                <button
                  type="button"
                  role="switch"
                  aria-checked={perm.granted}
                  aria-label={t(lang, `تبديل صلاحية ${perm.nameAr}`, `Toggle ${perm.nameEn}`)}
                  onClick={() => onTogglePermission(perm.id)}
                  className={`min-h-[40px] px-3.5 py-1.5 rounded-lg text-xs font-semibold border transition-colors cursor-pointer shrink-0 ${
                    perm.granted
                      ? 'bg-emerald-950/60 border-emerald-500/40 text-emerald-200'
                      : 'bg-[#1D1829] border-white/15 text-[#A9A5BD]'
                  }`}
                >
                  {perm.granted ? t(lang, 'ممنوحة', 'Granted') : t(lang, 'غير مفعلة', 'Revoked')}
                </button>
              </div>

              <p className="text-xs text-[#D6D3E5] leading-relaxed">
                {t(lang, perm.rationaleAr, perm.rationaleEn)}
              </p>
              <p className="text-[11px] text-[#8E89A6] leading-relaxed border-t border-white/[0.06] pt-2">
                {t(lang, 'قيد النظام الرسمي: ', 'Official OS Limit: ')}
                {t(lang, perm.systemLimitationAr, perm.systemLimitationEn)}
              </p>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};

interface SecurityScreenProps {
  lang: LanguageMode;
  onEmergencyStop: () => void;
}

export const SecurityScreen: React.FC<SecurityScreenProps> = ({
  lang,
  onEmergencyStop,
}) => {
  const guarantees = [
    {
      ar: 'لا توجد صلاحية INTERNET في AndroidManifest، مع تفعيل network_security_config لمنع أي اتصال غير مشفر أو إرسال تسجيلات صوتية.',
      en: 'Zero INTERNET permission in AndroidManifest plus network_security_config blocking cleartext and outbound telemetry.',
    },
    {
      ar: 'تشفير التفضيلات الحساسة والنسخ الاحتياطي محلياً باستخدام Android Keystore (AES-256-GCM) مع تنقيح الأرقام الحساسة قبل حفظ السجل.',
      en: 'Sensitive preferences & backups encrypted via Android Keystore AES-256-GCM, with phone numbers redacted from persisted history.',
    },
    {
      ar: 'حظر محاولات التسجيل المخفي، تجاوز شاشة القفل، أوامر Root/Shell، وتطهير المدخلات من أحرف التحكم وتجاوز الطول الآمن (240 حرفاً).',
      en: 'Blocks covert recording phrases, lock-screen bypass, root/shell injection, control characters, and oversized utterances (>240 chars).',
    },
    {
      ar: 'مفتاح إيقاف الميكروفون الفوري (Kill Switch) وزر إيقاف الطوارئ وقواعد ProGuard/R8 لحذف سجلات Log في نسخة الإصدار.',
      en: 'Dedicated Mic Kill Switch, Emergency Stop button, and R8/ProGuard rules stripping debug logs in release builds.',
    },
  ];

  const documentedRisks = [
    {
      ar: 'حزمة التعرف الصوتي دون اتصال: تتطلب وجود حزمة اللغة العربية/الإنجليزية محلياً على الجهاز في خدمات Google/نظام Android؛ بديلنا عند غيابها هو توجيه المستخدم لتنزيل الحزمة أو استخدام الإدخال اليدوي.',
      en: 'Offline Speech Pack: Requires local Arabic/English language data on Android; if missing, the app guides pack download rather than silently sending audio online.',
    },
    {
      ar: 'قيود Android 10+ على Wi-Fi وBluetooth ووضع الطيران: لا يمكن للتطبيقات العادية تبديلها بصمت، لذا يفتح التطبيق شاشات الإعدادات الرسمية بدلاً من أي تجاوز غير آمن.',
      en: 'Android 10+ Connectivity Limits: Standard apps cannot toggle Wi-Fi/Bluetooth/Airplane silently; official settings panels open instead.',
    },
    {
      ar: 'الحدود الفيزيائية للأمان: لا توجد حماية بنسبة 100% إذا تُرك الهاتف مفتوحاً أمام الغير أثناء تفعيل الميكروفون أو دون بناء مشروع Android واختباره فعلياً.',
      en: 'Physical Security Transparency: No software provides 100% protection if an unlocked device is left unattended with an active mic, and real Android verification requires building/testing on device.',
    },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-white/[0.08] pb-4">
        <div className="space-y-1">
          <h2 className="text-xl font-bold text-white">
            {t(lang, 'مركز الخصوصية والأمان الرقمي', 'Digital Privacy & Security Center')}
          </h2>
          <p className="text-xs text-[#A9A5BD]">
            {t(
              lang,
              'مراجعة أمنية موثقة للضوابط المحلية وزر إيقاف طوارئ فوري.',
              'Documented local security architecture and instant emergency stop.',
            )}
          </p>
        </div>

        <button
          type="button"
          onClick={onEmergencyStop}
          className="min-h-[44px] px-5 py-2 rounded-xl bg-red-950/75 border border-red-500/45 text-red-100 text-xs font-semibold flex items-center gap-2 cursor-pointer"
        >
          <OctagonAlert className="w-4 h-4 text-red-400" aria-hidden="true" />
          <span>{t(lang, 'إيقاف طوارئ فوري', 'Emergency Stop Now')}</span>
        </button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="p-6 rounded-3xl liquid-glass space-y-3">
          <h3 className="text-base font-bold text-white flex items-center gap-2">
            <ShieldCheck className="w-4 h-4 text-[#D4AF37]" aria-hidden="true" />
            <span>{t(lang, 'الضوابط الأمنية المطبقة', 'Enforced Security Controls')}</span>
          </h3>
          <ul className="space-y-2.5 text-xs text-[#D6D3E5] leading-relaxed list-disc ps-5">
            {guarantees.map((g) => (
              <li key={g.en}>{t(lang, g.ar, g.en)}</li>
            ))}
          </ul>
        </div>

        <div className="p-6 rounded-3xl liquid-glass space-y-3">
          <h3 className="text-base font-bold text-white flex items-center gap-2">
            <ShieldAlert className="w-4 h-4 text-amber-400" aria-hidden="true" />
            <span>{t(lang, 'المخاطر والقيود الموثقة بشفافية', 'Documented Risks & OS Limitations')}</span>
          </h3>
          <ul className="space-y-2.5 text-xs text-[#A9A5BD] leading-relaxed list-disc ps-5">
            {documentedRisks.map((r) => (
              <li key={r.en}>{t(lang, r.ar, r.en)}</li>
            ))}
          </ul>
        </div>
      </div>
    </div>
  );
};
