import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import BrandLogo from '../shared/BrandLogo';

export function LandingFooter() {
  const { t } = useTranslation('landing');
  const year = new Date().getFullYear();

  return (
    <footer className="border-t border-[#E2DDD3] bg-white">
      <div className="mx-auto grid max-w-6xl gap-8 px-4 py-10 sm:px-6 md:grid-cols-[1.5fr_1fr_1fr]">
        <div>
          <BrandLogo variant="full" size="sm" />
          <p className="mt-3 max-w-sm text-sm leading-relaxed text-[#52605C]">
            {t('footer.desc')}
          </p>
          <p className="mt-4 text-xs text-[#6E7B77]">
            {t('footer.copyright', { year })}
          </p>
        </div>

        <nav aria-label={t('footer.pagesHeading')} className="flex flex-col items-start gap-2.5">
          <p className="text-xs font-bold uppercase tracking-wider text-[#16221F]">
            {t('footer.pagesHeading')}
          </p>
          <a href="#katalog" className="text-sm text-[#52605C] transition-colors hover:text-[#14332D]">
            {t('nav.catalog')}
          </a>
          <a href="#fitur" className="text-sm text-[#52605C] transition-colors hover:text-[#14332D]">
            {t('nav.features')}
          </a>
          <a href="#siklus" className="text-sm text-[#52605C] transition-colors hover:text-[#14332D]">
            {t('nav.lifecycle')}
          </a>
          <a href="#arsitektur" className="text-sm text-[#52605C] transition-colors hover:text-[#14332D]">
            {t('nav.architecture')}
          </a>
          <a href="#faq" className="text-sm text-[#52605C] transition-colors hover:text-[#14332D]">
            {t('nav.faq')}
          </a>
        </nav>

        <nav aria-label={t('footer.portalsHeading')} className="flex flex-col items-start gap-2.5">
          <p className="text-xs font-bold uppercase tracking-wider text-[#16221F]">
            {t('footer.portalsHeading')}
          </p>
          <Link to="/login" className="text-sm text-[#52605C] transition-colors hover:text-[#14332D]">
            {t('nav.portalMenu.internal.label')}
          </Link>
          <Link to="/agent-login" className="text-sm text-[#52605C] transition-colors hover:text-[#14332D]">
            {t('nav.agentPortal')}
          </Link>
          <Link to="/customer-login" className="text-sm text-[#52605C] transition-colors hover:text-[#14332D]">
            {t('nav.customerPortal')}
          </Link>
          <Link to="/agent-register" className="text-sm text-[#52605C] transition-colors hover:text-[#14332D]">
            {t('footer.verifySample')}
          </Link>
        </nav>
      </div>
    </footer>
  );
}
