import { LanguageMode, ScreenId } from './types';

export interface NavItem {
  id: ScreenId;
  labelAr: string;
  labelEn: string;
  group: 'primary' | 'control' | 'system';
}

export const NAV_ITEMS: NavItem[] = [
  { id: 'assistant', labelAr: 'المساعد الصوتي', labelEn: 'Voice Assistant', group: 'primary' },
  { id: 'dashboard', labelAr: 'لوحة التحكم', labelEn: 'Dashboard', group: 'primary' },
  { id: 'commands', labelAr: 'الأوامر والمهام', labelEn: 'Commands', group: 'primary' },
  { id: 'favorites', labelAr: 'المفضلة', labelEn: 'Favorites', group: 'primary' },
  { id: 'apps', labelAr: 'التطبيقات', labelEn: 'Apps', group: 'control' },
  { id: 'contacts', labelAr: 'جهات الاتصال', labelEn: 'Contacts', group: 'control' },
  { id: 'history', labelAr: 'سجل الأوامر', labelEn: 'History', group: 'control' },
  { id: 'permissions', labelAr: 'الصلاحيات', labelEn: 'Permissions', group: 'system' },
  { id: 'security', labelAr: 'الخصوصية والأمان', labelEn: 'Privacy & Security', group: 'system' },
  { id: 'settings', labelAr: 'الإعدادات', labelEn: 'Settings', group: 'system' },
];

export function t(lang: LanguageMode, ar: string, en: string): string {
  return lang === 'ar' ? ar : en;
}
