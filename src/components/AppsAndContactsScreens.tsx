import React, { useState } from 'react';
import { AppWindow, MessageSquare, Phone, Search, Star } from 'lucide-react';
import { t } from '../engine/i18n';
import { ContactItem, InstalledApp, LanguageMode } from '../engine/types';

interface AppsScreenProps {
  lang: LanguageMode;
  apps: InstalledApp[];
  onToggleFavoriteApp: (id: string) => void;
  onToggleInstalledApp: (id: string) => void;
  onLaunchAppByVoice: (appName: string) => void;
}

export const AppsScreen: React.FC<AppsScreenProps> = ({
  lang,
  apps,
  onToggleFavoriteApp,
  onToggleInstalledApp,
  onLaunchAppByVoice,
}) => {
  const [query, setQuery] = useState('');
  const [filterMode, setFilterMode] = useState<'all' | 'favorites' | 'recent'>('all');

  const filtered = apps
    .filter((app) => {
      if (filterMode === 'favorites' && !app.isFavorite) return false;
      const q = query.trim().toLowerCase();
      if (!q) return true;
      return (
        app.nameAr.toLowerCase().includes(q) ||
        app.nameEn.toLowerCase().includes(q) ||
        app.aliases.some((a) => a.toLowerCase().includes(q))
      );
    })
    .sort((a, b) => (filterMode === 'recent' ? a.lastUsedMinutesAgo - b.lastUsedMinutesAgo : 0));

  return (
    <div className="space-y-6">
      <div className="border-b border-white/[0.08] pb-4 space-y-1">
        <h2 className="text-xl font-bold text-white">
          {t(lang, 'شاشة التطبيقات', 'Installed Applications')}
        </h2>
        <p className="text-xs text-[#A9A5BD]">
          {t(
            lang,
            'البحث بالاسم أو الكلمات البديلة وفتح التطبيقات المفضلة والمستخدمة حديثاً عبر PackageManager.',
            'Search by name or voice aliases and launch favorite or recently used apps via Android PackageManager.',
          )}
        </p>
      </div>

      <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
        <div className="relative flex-1 max-w-md">
          <Search className="w-4 h-4 text-[#76728E] absolute top-1/2 -translate-y-1/2 start-3.5" aria-hidden="true" />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            aria-label={t(lang, 'بحث عن تطبيق', 'Search applications')}
            placeholder={t(lang, 'ابحث بالاسم مثل: واتساب، الصور، الحاسبة...', 'Search apps like WhatsApp, Gallery...')}
            className="w-full min-h-[44px] ps-10 pe-4 py-2 rounded-xl bg-[#11111A] border border-white/10 text-sm text-white placeholder-[#6A6680]"
          />
        </div>

        <div className="flex items-center gap-1 p-1 rounded-xl bg-[#11111A] border border-white/[0.08]">
          {(['all', 'favorites', 'recent'] as const).map((tab) => (
            <button
              key={tab}
              type="button"
              onClick={() => setFilterMode(tab)}
              className={`min-h-[38px] px-3.5 py-1.5 rounded-lg text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
                filterMode === tab
                  ? 'bg-[#7C3AED] text-white'
                  : 'text-[#A9A5BD] hover:text-white'
              }`}
            >
              {tab === 'all'
                ? t(lang, 'الكل', 'All')
                : tab === 'favorites'
                  ? t(lang, 'المفضلة', 'Favorites')
                  : t(lang, 'المستخدمة حديثاً', 'Recent')}
            </button>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {filtered.map((app) => (
          <div
            key={app.id}
            className="p-5 rounded-2xl bg-[#11111A] border border-white/[0.08] flex flex-col justify-between gap-4"
          >
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-10 h-10 rounded-xl bg-[#191827] border border-white/10 flex items-center justify-center text-[#D4AF37] shrink-0">
                  <AppWindow className="w-5 h-5" aria-hidden="true" />
                </div>
                <div className="min-w-0">
                  <h3 className="text-sm font-bold text-white truncate">
                    {t(lang, app.nameAr, app.nameEn)}
                  </h3>
                  <p className="text-[11px] font-mono text-[#76728E] truncate">{app.packageName}</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => onToggleFavoriteApp(app.id)}
                aria-label={t(lang, `تبديل مفضلة ${app.nameAr}`, `Toggle favorite ${app.nameEn}`)}
                className="min-h-[40px] min-w-[40px] rounded-lg flex items-center justify-center hover:bg-white/5 cursor-pointer"
              >
                <Star
                  className={`w-4 h-4 ${app.isFavorite ? 'text-[#D4AF37] fill-[#D4AF37]' : 'text-[#5C5873]'}`}
                  aria-hidden="true"
                />
              </button>
            </div>

            <div className="text-xs text-[#8E89A6] flex items-center justify-between gap-2">
              <span className="truncate">
                {t(lang, 'الأسماء:', 'Aliases:')} {app.aliases.slice(0, 3).join(' · ')}
              </span>
              <button
                type="button"
                onClick={() => onToggleInstalledApp(app.id)}
                className={`shrink-0 text-[11px] px-2 py-0.5 rounded border cursor-pointer ${
                  app.installed !== false
                    ? 'border-emerald-500/30 text-emerald-300'
                    : 'border-red-500/30 text-red-300'
                }`}
              >
                {app.installed !== false ? t(lang, 'مثبت', 'Installed') : t(lang, 'غير مثبت', 'Uninstalled')}
              </button>
            </div>

            <button
              type="button"
              onClick={() => onLaunchAppByVoice(`افتح ${app.nameAr}`)}
              className="w-full min-h-[44px] px-4 py-2 rounded-xl bg-[#181726] border border-white/10 text-xs font-semibold text-white hover:border-[#7C3AED] transition-colors cursor-pointer"
            >
              {t(lang, 'فتح بالصوت الآن', 'Launch via Voice')}
            </button>
          </div>
        ))}
      </div>
    </div>
  );
};

interface ContactsScreenProps {
  lang: LanguageMode;
  contacts: ContactItem[];
  contactsGranted: boolean;
  onTriggerVoiceCommand: (phrase: string) => void;
}

export const ContactsScreen: React.FC<ContactsScreenProps> = ({
  lang,
  contacts,
  contactsGranted,
  onTriggerVoiceCommand,
}) => {
  const [search, setSearch] = useState('');
  const [draftRecipient, setDraftRecipient] = useState(contacts[0]?.nameAr || '');
  const [draftBody, setDraftBody] = useState('');

  const filtered = contacts.filter((c) => {
    const q = search.trim().toLowerCase();
    if (!q) return true;
    return (
      c.nameAr.toLowerCase().includes(q) ||
      c.nameEn.toLowerCase().includes(q) ||
      c.phone.includes(q)
    );
  });

  const handleCompose = (e: React.FormEvent) => {
    e.preventDefault();
    if (!draftRecipient) return;
    const msg = draftBody.trim();
    const cmd = msg ? `أرسل رسالة إلى ${draftRecipient} تقول ${msg}` : `أرسل رسالة إلى ${draftRecipient}`;
    onTriggerVoiceCommand(cmd);
    setDraftBody('');
  };

  return (
    <div className="space-y-6">
      <div className="border-b border-white/[0.08] pb-4 space-y-1">
        <h2 className="text-xl font-bold text-white">
          {t(lang, 'شاشة جهات الاتصال الآمنة', 'Safe Contacts & Messaging')}
        </h2>
        <p className="text-xs text-[#A9A5BD]">
          {t(
            lang,
            'تتطلب كل مكالمة أو رسالة تأكيداً صريحاً منك؛ ولا يتم إرسال SMS بصمت التزاماً بسياسات Google Play.',
            'Every call or SMS draft requires explicit user confirmation; silent SMS sending is strictly prohibited.',
          )}
        </p>
      </div>

      {!contactsGranted && (
        <div className="p-4 rounded-xl bg-amber-950/40 border border-amber-500/30 text-xs text-amber-200">
          {t(
            lang,
            'تنبيه: صلاحية جهات الاتصال (READ_CONTACTS) غير ممنوحة حالياً. سيتم حجب أوامر الاتصال والرسائل حتى تفعيلها من شاشة الصلاحيات.',
            'Notice: READ_CONTACTS permission is currently revoked. Call and message voice commands will be safely blocked until granted.',
          )}
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-7 space-y-4">
          <div className="relative">
            <Search className="w-4 h-4 text-[#76728E] absolute top-1/2 -translate-y-1/2 start-3.5" aria-hidden="true" />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              aria-label={t(lang, 'بحث في جهات الاتصال', 'Search contacts')}
              placeholder={t(lang, 'ابحث بالاسم أو الرقم...', 'Search by name or phone...')}
              className="w-full min-h-[44px] ps-10 pe-4 py-2 rounded-xl bg-[#11111A] border border-white/10 text-sm text-white placeholder-[#6A6680]"
            />
          </div>

          <div className="space-y-3">
            {filtered.map((contact) => (
              <div
                key={contact.id}
                className="p-4 rounded-2xl bg-[#11111A] border border-white/[0.08] flex flex-wrap items-center justify-between gap-3"
              >
                <div>
                  <p className="text-sm font-bold text-white">
                    {t(lang, contact.nameAr, contact.nameEn)}
                  </p>
                  <p className="text-xs font-mono text-[#8E89A6] tabular-nums" dir="ltr">
                    {contact.phone}
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => onTriggerVoiceCommand(`اتصل ب${contact.nameAr}`)}
                    className="min-h-[44px] px-4 py-2 rounded-xl bg-[#7C3AED]/20 border border-[#7C3AED]/40 text-xs font-medium text-white hover:bg-[#7C3AED]/35 flex items-center gap-1.5 cursor-pointer"
                  >
                    <Phone className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>{t(lang, 'اتصال بتأكيد', 'Safe Call')}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setDraftRecipient(contact.nameAr)}
                    className="min-h-[44px] px-3.5 py-2 rounded-xl bg-[#181726] border border-white/10 text-xs text-[#E5C158] hover:border-[#D4AF37]/40 flex items-center gap-1.5 cursor-pointer"
                  >
                    <MessageSquare className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>{t(lang, 'مراسلة', 'Draft SMS')}</span>
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>

        <form
          onSubmit={handleCompose}
          className="lg:col-span-5 p-6 rounded-2xl bg-[#11111A] border border-white/[0.08] space-y-4 h-fit"
        >
          <h3 className="text-base font-bold text-white">
            {t(lang, 'مراجعة الرسالة قبل الإرسال', 'Compose & Review Message Draft')}
          </h3>

          <div className="space-y-1.5">
            <label htmlFor="sms-recipient" className="block text-xs text-[#A9A5BD]">
              {t(lang, 'المستلم', 'Recipient')}
            </label>
            <select
              id="sms-recipient"
              value={draftRecipient}
              onChange={(e) => setDraftRecipient(e.target.value)}
              className="w-full min-h-[44px] px-3.5 py-2 rounded-xl bg-[#09090F] border border-white/12 text-sm text-white"
            >
              {contacts.map((c) => (
                <option key={c.id} value={c.nameAr}>
                  {t(lang, c.nameAr, c.nameEn)} ({c.phone})
                </option>
              ))}
            </select>
          </div>

          <div className="space-y-1.5">
            <label htmlFor="sms-body" className="block text-xs text-[#A9A5BD]">
              {t(lang, 'نص الرسالة للمراجعة', 'Message Text for Review')}
            </label>
            <textarea
              id="sms-body"
              rows={4}
              value={draftBody}
              onChange={(e) => setDraftBody(e.target.value)}
              placeholder={t(lang, 'اكتب أو أمْلِ نص الرسالة هنا للمراجعة قبل فتح تطبيق الرسائل...', 'Write message text to review before opening Messages...')}
              className="w-full px-3.5 py-2.5 rounded-xl bg-[#09090F] border border-white/12 text-sm text-white placeholder-[#6A6680]"
            />
          </div>

          <button
            type="submit"
            className="w-full min-h-[46px] px-5 py-2.5 rounded-xl bg-gradient-to-r from-[#7C3AED] to-[#5B21B6] text-white text-sm font-semibold cursor-pointer"
          >
            {t(lang, 'تجهيز للمراجعة وتأكيد الإرسال', 'Prepare Draft with Confirmation')}
          </button>
        </form>
      </div>
    </div>
  );
};
