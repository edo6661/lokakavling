import { ArrowLeft } from 'lucide-react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import BrandLogo from '../shared/BrandLogo';
import LanguageSwitcher from '../shared/LanguageSwitcher';

export function AuthPageHeader() {
  const { t } = useTranslation('auth');

  return (
    <header className="w-full border-b border-[#E2DDD3] bg-[#F6F4EF]">
      <div className="mx-auto flex h-16 max-w-5xl items-center justify-between gap-3 px-4 sm:px-6">
        <div className="flex items-center gap-3 min-w-0">
          <Link
            to="/"
            className="inline-flex items-center rounded-[10px] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#14332D]"
          >
            <BrandLogo variant="full" size="sm" />
          </Link>
        </div>

        <div className="flex items-center gap-2.5">
          <Link
            to="/"
            className="inline-flex items-center gap-1.5 rounded-[10px] border border-[#E2DDD3] bg-white px-3 py-1.5 text-xs font-semibold text-[#16221F] transition-colors hover:bg-[#EFECE5] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#14332D]"
          >
            <ArrowLeft className="size-3.5" aria-hidden="true" />
            <span className="hidden sm:inline">{t('login.backToLanding')}</span>
            <span className="sm:hidden">{t('login.backHome')}</span>
          </Link>
          <LanguageSwitcher size="sm" />
        </div>
      </div>
    </header>
  );
}
