import React, { useMemo, useState } from 'react';
import { ChevronLeft, ChevronRight, Search } from 'lucide-react';
import { motion } from 'motion/react';
import { NAV_ITEMS, t } from '../engine/i18n';
import { LanguageMode, ScreenId } from '../engine/types';
import { Digital3DIcon } from './Digital3DIcons';

interface GlassySidebarProps {
  lang: LanguageMode;
  activeScreen: ScreenId;
  onSelectScreen: (screen: ScreenId) => void;
  onEmergencyStop: () => void;
  micLocked: boolean;
  isListening: boolean;
  historyCount: number;
  favoritesCount: number;
  securityAlertsCount: number;
}

export const GlassySidebar: React.FC<GlassySidebarProps> = ({
  lang,
  activeScreen,
  onSelectScreen,
  onEmergencyStop,
  micLocked,
  isListening,
  historyCount,
  favoritesCount,
  securityAlertsCount,
}) => {
  const [expanded, setExpanded] = useState(true);
  const [filterText, setFilterText] = useState('');

  const filteredItems = useMemo(() => {
    const q = filterText.trim().toLowerCase();
    if (!q || !expanded) return NAV_ITEMS;
    return NAV_ITEMS.filter(
      (item) =>
        item.labelAr.toLowerCase().includes(q) ||
        item.labelEn.toLowerCase().includes(q) ||
        item.id.toLowerCase().includes(q),
    );
  }, [filterText, expanded]);

  const getBadgeCount = (id: ScreenId): number | null => {
    if (id === 'history' && historyCount > 0) return historyCount;
    if (id === 'favorites' && favoritesCount > 0) return favoritesCount;
    if (id === 'security' && securityAlertsCount > 0) return securityAlertsCount;
    return null;
  };

  // In RTL sidebar is on right side -> inner edge is start-full/end-0 (`-left-3.5`); in LTR `-right-3.5`
  const isRtl = lang === 'ar';

  return (
    <aside
      aria-label={t(lang, 'الشريط الجانبي الزجاجي ثلاثي الأبعاد', '3D Glassy Navigation Sidebar')}
      className="hidden lg:flex lg:sticky lg:top-0 lg:h-screen lg:shrink-0 p-3 z-30"
    >
      <motion.div
        animate={{ width: expanded ? 268 : 82 }}
        transition={{ type: 'spring', stiffness: 310, damping: 28 }}
        className="relative h-full rounded-[28px] glassy-sidebar-shell flex flex-col justify-between py-4 px-3 select-none"
      >
        {/* Signature Floating 3D Glass Toggle Handle on Capsule Inner Edge */}
        <motion.button
          type="button"
          whileHover={{ scale: 1.08 }}
          whileTap={{ scale: 0.92 }}
          onClick={() => setExpanded((prev) => !prev)}
          data-testid="glassy-sidebar-toggle"
          aria-label={
            expanded
              ? t(lang, 'طي القائمة الجانبية', 'Collapse sidebar')
              : t(lang, 'توسيع القائمة الجانبية', 'Expand sidebar')
          }
          title={
            expanded
              ? t(lang, 'طي القائمة إلى أيقونات 3D', 'Compact 3D Icon Rail')
              : t(lang, 'توسيع القائمة الزجاجية', 'Expand Glassy Sidebar')
          }
          className={`absolute top-12 z-20 w-8 h-8 rounded-full glassy-sidebar-shell flex items-center justify-center text-white hover:border-[#D4AF37]/60 cursor-pointer ${
            isRtl ? '-left-4' : '-right-4'
          }`}
        >
          {isRtl ? (
            expanded ? (
              <ChevronRight className="w-4 h-4 text-[#E5C158]" aria-hidden="true" />
            ) : (
              <ChevronLeft className="w-4 h-4 text-[#E5C158]" aria-hidden="true" />
            )
          ) : expanded ? (
            <ChevronLeft className="w-4 h-4 text-[#E5C158]" aria-hidden="true" />
          ) : (
            <ChevronRight className="w-4 h-4 text-[#E5C158]" aria-hidden="true" />
          )}
        </motion.button>

        {/* Top 3D Crest + Search */}
        <div className="space-y-3 shrink-0">
          <div className={`flex items-center gap-3 px-1.5 ${expanded ? 'justify-start' : 'justify-center'}`}>
            <div
              className="w-10 h-10 rounded-2xl glass-lens-active flex items-center justify-center shrink-0 relative overflow-hidden"
              style={{
                boxShadow: 'inset 0 2px 6px rgba(255,255,255,0.35), 0 8px 22px rgba(124,58,237,0.45)',
              }}
            >
              <span className="text-xs font-extrabold tracking-tight bg-gradient-to-br from-[#FDE68A] via-white to-[#C084FC] bg-clip-text text-transparent">
                AHG
              </span>
            </div>

            {expanded && (
              <motion.div
                initial={{ opacity: 0, x: isRtl ? 6 : -6 }}
                animate={{ opacity: 1, x: 0 }}
                className="min-w-0"
              >
                <p className="text-sm font-bold tracking-tight text-white truncate">
                  AHG VOICE
                </p>
                <p className="text-[11px] text-[#D4AF37] truncate">
                  {t(lang, 'نظام 3D الرقمي', '3D Digital Glass')}
                </p>
              </motion.div>
            )}
          </div>

          {expanded && (
            <div className="relative">
              <Search
                className={`w-3.5 h-3.5 text-[#8E89A6] absolute top-1/2 -translate-y-1/2 pointer-events-none ${
                  isRtl ? 'right-3' : 'left-3'
                }`}
                aria-hidden="true"
              />
              <input
                type="search"
                value={filterText}
                onChange={(e) => setFilterText(e.target.value)}
                aria-label={t(lang, 'بحث سريع في الأقسام', 'Quick filter screens')}
                placeholder={t(lang, 'بحث سريع...', 'Quick search...')}
                className={`w-full min-h-[36px] rounded-xl bg-white/[0.04] border border-white/[0.09] text-xs text-white placeholder-[#7A7593] focus:outline-none focus:border-[#A855F7]/60 ${
                  isRtl ? 'pr-8 pl-2.5' : 'pl-8 pr-2.5'
                }`}
              />
            </div>
          )}
        </div>

        {/* Center Navigation Stack with 3D Digital SVG Icons */}
        <nav
          aria-label={t(lang, 'التنقل الرئيسي', 'Main Navigation')}
          className="flex-1 overflow-y-auto overflow-x-hidden my-3 space-y-1.5 px-0.5"
        >
          {filteredItems.map((item) => {
            const isActive = activeScreen === item.id;
            const badge = getBadgeCount(item.id);
            return (
              <motion.button
                key={item.id}
                type="button"
                whileHover={{ scale: 1.02 }}
                whileTap={{ scale: 0.97 }}
                onClick={() => onSelectScreen(item.id)}
                title={t(lang, item.labelAr, item.labelEn)}
                aria-label={t(lang, item.labelAr, item.labelEn)}
                className={`w-full min-h-[44px] rounded-2xl flex items-center transition-all cursor-pointer relative ${
                  expanded ? 'px-2.5 py-1.5 gap-3 justify-between' : 'justify-center py-1.5'
                } ${
                  isActive
                    ? 'glass-lens-active text-white'
                    : 'text-[#B5B0C9] hover:text-white hover:bg-white/[0.05]'
                }`}
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <div
                    className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 transition-all ${
                      isActive ? 'bg-white/[0.08] shadow-inner' : 'glass-lens-idle'
                    }`}
                  >
                    <Digital3DIcon kind={item.id} active={isActive} size={23} />
                  </div>
                  {expanded && (
                    <span className="text-xs font-medium truncate">
                      {t(lang, item.labelAr, item.labelEn)}
                    </span>
                  )}
                </div>

                {expanded && badge !== null && (
                  <span
                    className={`text-[10px] font-semibold px-2 py-0.5 rounded-full tabular-nums shrink-0 ${
                      isActive
                        ? 'bg-[#D4AF37]/25 text-[#FDE68A] border border-[#D4AF37]/40'
                        : 'bg-white/[0.07] text-[#C4BFE0]'
                    }`}
                  >
                    {badge}
                  </span>
                )}
              </motion.button>
            );
          })}
        </nav>

        {/* Bottom 3D Status Indicators + Emergency Stop */}
        <div className="space-y-3 pt-3 border-t border-white/[0.09] shrink-0">
          {/* Glowing 3D Status Dots Row (Signature Glassy Sidebar detail) */}
          <div
            className={`flex items-center ${
              expanded ? 'justify-between px-2' : 'flex-col gap-2'
            }`}
          >
            <div
              className="flex items-center gap-1.5"
              title={micLocked ? t(lang, 'الميكروفون مقفل', 'Mic Locked') : isListening ? t(lang, 'يستمع الآن', 'Listening') : t(lang, 'جاهز محلياً', 'Offline Ready')}
            >
              <span
                className={`w-2.5 h-2.5 rounded-full ${
                  micLocked
                    ? 'bg-red-400 shadow-[0_0_10px_rgba(248,113,113,0.9)]'
                    : isListening
                      ? 'bg-[#D4AF37] shadow-[0_0_10px_rgba(212,175,55,0.9)] animate-pulse'
                      : 'bg-emerald-400 shadow-[0_0_10px_rgba(52,211,153,0.85)]'
                }`}
              />
              {expanded && (
                <span className="text-[11px] text-[#B8B3CC]">
                  {micLocked
                    ? t(lang, 'مقفل أمنياً', 'Mic Locked')
                    : isListening
                      ? t(lang, 'يستمع', 'Listening')
                      : t(lang, 'محلي 100%', 'Offline')}
                </span>
              )}
            </div>

            <div className="flex items-center gap-1.5" aria-hidden="true">
              <span className="w-2 h-2 rounded-full bg-[#A855F7] shadow-[0_0_8px_rgba(168,85,247,0.85)]" />
              <span className="w-2 h-2 rounded-full bg-[#D4AF37] shadow-[0_0_8px_rgba(212,175,55,0.8)]" />
            </div>
          </div>

          <motion.button
            type="button"
            whileHover={{ scale: 1.02 }}
            whileTap={{ scale: 0.96 }}
            onClick={onEmergencyStop}
            title={t(lang, 'إيقاف طوارئ', 'Emergency Stop')}
            aria-label={t(lang, 'إيقاف طوارئ', 'Emergency Stop')}
            className={`w-full min-h-[44px] rounded-2xl bg-red-950/65 border border-red-500/40 text-xs font-semibold text-red-100 hover:bg-red-900/70 flex items-center justify-center gap-2 cursor-pointer shadow-[inset_0_1px_0_rgba(255,255,255,0.16),0_6px_18px_rgba(220,38,38,0.2)] ${
              expanded ? 'px-3 py-2' : 'p-2'
            }`}
          >
            <Digital3DIcon kind="emergency" size={22} />
            {expanded && <span>{t(lang, 'إيقاف طوارئ', 'Emergency Stop')}</span>}
          </motion.button>
        </div>
      </motion.div>
    </aside>
  );
};
