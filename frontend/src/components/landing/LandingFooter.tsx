import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { DEVELOPER_CONTACT, buildWhatsappUrl } from '../../constants/developerContact';
import BrandLogo from '../shared/BrandLogo';

const FOOTER_LINK_CLASS =
  'text-sm text-[#52605C] transition-colors hover:text-[#14332D]';

export function LandingFooter() {
  const { t } = useTranslation('landing');
  const year = new Date().getFullYear();
  const whatsappUrl = buildWhatsappUrl(t('contact.cta.whatsappMessage'));

  return (
    <footer className="border-t border-[#E2DDD3] bg-white">
      <div className="mx-auto grid max-w-6xl gap-8 px-4 py-10 sm:px-6 md:grid-cols-[1.5fr_1fr_1fr_1fr]">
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
          <a href="#faq" className={FOOTER_LINK_CLASS}>
            {t('nav.faq')}
          </a>
          <a href="#contact" className={FOOTER_LINK_CLASS}>
            {t('footer.contactHeading')}
          </a>
        </nav>

        <nav aria-label={t('footer.portalsHeading')} className="flex flex-col items-start gap-2.5">
          <p className="text-xs font-bold uppercase tracking-wider text-[#16221F]">
            {t('footer.portalsHeading')}
          </p>
          <Link to="/login" className={FOOTER_LINK_CLASS}>
            {t('nav.portalMenu.internal.label')}
          </Link>
          <Link to="/agent-login" className={FOOTER_LINK_CLASS}>
            {t('nav.agentPortal')}
          </Link>
          <Link to="/customer-login" className={FOOTER_LINK_CLASS}>
            {t('nav.customerPortal')}
          </Link>
          <Link to="/agent-register" className={FOOTER_LINK_CLASS}>
            {t('footer.verifySample')}
          </Link>
        </nav>

        <div className="flex flex-col items-start gap-2.5">
          <p className="text-xs font-bold uppercase tracking-wider text-[#16221F]">
            {t('footer.contactHeading')}
          </p>
          <a href={whatsappUrl} target="_blank" rel="noopener noreferrer" className={FOOTER_LINK_CLASS}>
            {t('contact.cta.whatsapp')}
          </a>
          <a href={`mailto:${DEVELOPER_CONTACT.email}`} className={FOOTER_LINK_CLASS}>
            {t('contact.cta.email')}
          </a>
          <a href={DEVELOPER_CONTACT.linkedin} target="_blank" rel="noopener noreferrer" className={FOOTER_LINK_CLASS}>
            {t('contact.cta.linkedin')}
          </a>
          <a href={DEVELOPER_CONTACT.cvPath} target="_blank" rel="noopener noreferrer" className={FOOTER_LINK_CLASS}>
            {t('contact.cta.viewCv')}
          </a>
        </div>
      </div>
    </footer>
  );
}
