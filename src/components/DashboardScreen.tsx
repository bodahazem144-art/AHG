import React from 'react';
import { Sliders } from 'lucide-react';
import { t } from '../engine/i18n';
import { Digital3DCard } from './Digital3DCard';
import { Digital3DIcon } from './Digital3DIcons';
import {
  CommandLogEntry,
  CustomCommand,
  DeviceSandboxState,
  LanguageMode,
  PermissionState,
  ScreenId,
} from '../engine/types';

interface DashboardScreenProps {
  lang: LanguageMode;
  deviceState: DeviceSandboxState;
  permissions: PermissionState[];
  history: CommandLogEntry[];
  customCommands: CustomCommand[];
  onRunCommand: (phrase: string) => void;
  onNavigate: (screen: ScreenId) => void;
}

export const DashboardScreen: React.FC<DashboardScreenProps> = ({
  lang,
  deviceState,
  permissions,
  history,
  customCommands,
  onRunCommand,
  onNavigate,
}) => {
  const grantedCount = permissions.filter((p) => p.granted).length;
  const executedCount = history.filter((h) => h.status === 'executed').length;

  const quickActions = [
    { labelAr: 'تشغيل المصباح', labelEn: 'Flashlight On', cmd: 'شغل المصباح' },
    { labelAr: 'إطفاء المصباح', labelEn: 'Flashlight Off', cmd: 'أطفئ المصباح' },
    { labelAr: 'رفع الصوت', labelEn: 'Volume Up', cmd: 'ارفع الصوت' },
    { labelAr: 'وضع الصامت', labelEn: 'Mute Audio', cmd: 'اجعل الصوت صامتاً' },
    { labelAr: 'فتح الكاميرا', labelEn: 'Open Camera', cmd: 'افتح الكاميرا' },
    { labelAr: 'إعدادات البلوتوث', labelEn: 'Bluetooth Panel', cmd: 'شغل البلوتوث' },
    { labelAr: 'نسبة البطارية', labelEn: 'Battery Status', cmd: 'ما نسبة البطارية؟' },
    { labelAr: 'الرجوع للرئيسية', labelEn: 'Home Screen', cmd: 'ارجع إلى الشاشة الرئيسية' },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-white/[0.08] pb-4">
        <div className="space-y-1">
          <h2 className="text-xl font-bold text-white">
            {t(lang, 'لوحة التحكم الرئيسية', 'Main Control Dashboard')}
          </h2>
          <p className="text-xs text-[#A9A5BD]">
            {t(
              lang,
              'نظرة شاملة على وحدات التحكم المحلية، الصلاحيات، والأوامر السريعة.',
              'Overview of local control modules, granted permissions, and quick voice triggers.',
            )}
          </p>
        </div>
        <button
          type="button"
          onClick={() => onNavigate('assistant')}
          className="min-h-[44px] px-5 py-2 rounded-2xl bg-gradient-to-r from-[#7C3AED] to-[#5B21B6] text-white text-sm font-semibold flex items-center gap-2 cursor-pointer shadow-[0_6px_24px_rgba(124,58,237,0.35)]"
        >
          <Digital3DIcon kind="assistant" active size={20} />
          <span>{t(lang, 'فتح المساعد الصوتي', 'Open Voice Assistant')}</span>
        </button>
      </div>

      {/* KPI Summary Row with 3D Spatial Tilt */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 tabular-nums">
        <Digital3DCard className="p-5 rounded-3xl liquid-glass space-y-2">
          <div className="flex items-center justify-between text-xs text-[#8E89A6]">
            <span>{t(lang, 'الأوامر المنفذة محلياً', 'Local Commands Run')}</span>
            <Digital3DIcon kind="history" active size={24} />
          </div>
          <p className="text-2xl font-bold text-white">{executedCount}</p>
          <p className="text-xs text-[#A9A5BD]">
            {t(lang, `إجمالي السجل: ${history.length}`, `Total logged: ${history.length}`)}
          </p>
        </Digital3DCard>

        <Digital3DCard className="p-5 rounded-3xl liquid-glass space-y-2">
          <div className="flex items-center justify-between text-xs text-[#8E89A6]">
            <span>{t(lang, 'الصلاحيات المفعلة', 'Granted Permissions')}</span>
            <Digital3DIcon kind="permissions" active size={24} />
          </div>
          <p className="text-2xl font-bold text-white">
            {grantedCount} / {permissions.length}
          </p>
          <button
            type="button"
            onClick={() => onNavigate('permissions')}
            className="text-xs text-[#E5C158] hover:underline cursor-pointer"
          >
            {t(lang, 'إدارة الصلاحيات', 'Manage Permissions')}
          </button>
        </Digital3DCard>

        <Digital3DCard className="p-5 rounded-3xl liquid-glass space-y-2">
          <div className="flex items-center justify-between text-xs text-[#8E89A6]">
            <span>{t(lang, 'الصوت والإضاءة', 'Audio & Torch')}</span>
            <Digital3DIcon kind="volume" active={!deviceState.muted} size={24} />
          </div>
          <p className="text-2xl font-bold text-white">
            {deviceState.muted ? t(lang, 'صامت', 'Muted') : `${deviceState.mediaVolume}%`}
          </p>
          <p className="text-xs text-[#A9A5BD]">
            {t(
              lang,
              `السطوع ${deviceState.brightness}% · المصباح ${deviceState.flashlightOn ? 'مضاء' : 'مطفأ'}`,
              `Brightness ${deviceState.brightness}% · Torch ${deviceState.flashlightOn ? 'ON' : 'OFF'}`,
            )}
          </p>
        </Digital3DCard>

        <Digital3DCard className="p-5 rounded-3xl liquid-glass space-y-2">
          <div className="flex items-center justify-between text-xs text-[#8E89A6]">
            <span>{t(lang, 'البطارية والتخزين', 'Battery & Storage')}</span>
            <Digital3DIcon kind="battery" active size={24} />
          </div>
          <p className="text-2xl font-bold text-white">{deviceState.batteryLevel}%</p>
          <p className="text-xs text-[#A9A5BD]">
            {deviceState.storageAvailableGb} GB {t(lang, 'متاح', 'Free')}
          </p>
        </Digital3DCard>
      </div>

      {/* Quick Hardware Triggers & Custom Macros */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-7 p-6 rounded-3xl liquid-glass space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="text-base font-bold text-white flex items-center gap-2">
              <Digital3DIcon kind="torch" active size={22} />
              <span>{t(lang, 'تنفيذ فوري لوحدات التحكم', 'Instant Module Execution')}</span>
            </h3>
            <button
              type="button"
              onClick={() => onNavigate('commands')}
              className="text-xs text-[#E5C158] hover:underline cursor-pointer"
            >
              {t(lang, 'دليل الأوامر', 'Command Guide')}
            </button>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
            {quickActions.map((act) => (
              <button
                key={act.cmd}
                type="button"
                onClick={() => {
                  onRunCommand(act.cmd);
                  onNavigate('assistant');
                }}
                className="min-h-[48px] px-3 py-2.5 rounded-2xl liquid-glass-subtle text-xs font-medium text-white hover:border-[#A855F7] transition-colors text-center cursor-pointer"
              >
                {t(lang, act.labelAr, act.labelEn)}
              </button>
            ))}
          </div>
        </div>

        <div className="lg:col-span-5 p-6 rounded-3xl liquid-glass space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="text-base font-bold text-white flex items-center gap-2">
              <Sliders className="w-4 h-4 text-[#7C3AED]" aria-hidden="true" />
              <span>{t(lang, 'الأوامر المخصصة', 'Custom Macros')}</span>
            </h3>
            <button
              type="button"
              onClick={() => onNavigate('commands')}
              className="text-xs text-[#E5C158] hover:underline cursor-pointer"
            >
              {t(lang, 'إنشاء أمر', 'Create Macro')}
            </button>
          </div>
          <div className="space-y-2.5">
            {customCommands.map((macro) => (
              <div
                key={macro.id}
                className="p-3.5 rounded-xl bg-[#0B0B12] border border-white/[0.06] flex items-center justify-between gap-3"
              >
                <div className="min-w-0">
                  <p className="text-sm font-semibold text-white truncate">
                    {t(lang, macro.triggerPhraseAr, macro.triggerPhraseEn)}
                  </p>
                  <p className="text-xs text-[#8E89A6] truncate">
                    {macro.actions.length} {t(lang, 'إجراءات متتابعة', 'sequential actions')}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    onRunCommand(lang === 'ar' ? macro.triggerPhraseAr : macro.triggerPhraseEn);
                    onNavigate('assistant');
                  }}
                  className="shrink-0 min-h-[40px] px-3.5 py-1.5 rounded-lg bg-[#7C3AED]/20 border border-[#7C3AED]/40 text-xs font-medium text-white hover:bg-[#7C3AED]/35 cursor-pointer"
                >
                  {t(lang, 'تشغيل', 'Run')}
                </button>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};
