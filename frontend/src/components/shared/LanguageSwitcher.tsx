import { useTranslation } from 'react-i18next';
import {
  SUPPORTED_LANGUAGES,
  changeAppLanguage,
  getActiveLanguage,
  type AppLanguage,
} from '../../i18n';

interface LanguageSwitcherProps {
  className?: string;
  size?: 'sm' | 'md';
}

export function LanguageSwitcher({ className = '', size = 'sm' }: LanguageSwitcherProps) {
  const { t, i18n } = useTranslation('common');
  const activeLanguage: AppLanguage =
    i18n.resolvedLanguage === 'en' || i18n.language === 'en' ? 'en' : getActiveLanguage();

  const buttonPadding = size === 'sm' ? 'px-2.5 py-1 text-xs' : 'px-3 py-1.5 text-sm';

  return (
    <div
      role="group"
      aria-label={t('language.label')}
      className={`inline-flex items-center rounded-lg border border-stone-200 bg-white p-0.5 shadow-xs ${className}`}
    >
      {SUPPORTED_LANGUAGES.map((lang) => {
        const isActive = activeLanguage === lang;
        const label = lang === 'id' ? t('language.id') : t('language.en');
        const ariaLabel = lang === 'id' ? t('language.switchToId') : t('language.switchToEn');

        return (
          <button
            key={lang}
            type="button"
            onClick={() => {
              void changeAppLanguage(lang);
            }}
            aria-pressed={isActive}
            aria-label={ariaLabel}
            className={`${buttonPadding} rounded-md font-medium transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600 ${
              isActive
                ? 'bg-emerald-700 text-white shadow-xs'
                : 'text-stone-600 hover:bg-stone-100 hover:text-stone-900'
            }`}
          >
            {label}
          </button>
        );
      })}
    </div>
  );
}

export default LanguageSwitcher;
