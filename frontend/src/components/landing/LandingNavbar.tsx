import { Menu, X } from 'lucide-react';
import { useEffect, useId, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { useAuth } from '../../context/AuthContext';
import { getRoleRedirectPath } from '../../constants/demoAccounts';
import BrandLogo from '../shared/BrandLogo';
import LanguageSwitcher from '../shared/LanguageSwitcher';

export function LandingNavbar() {
  const { t } = useTranslation('landing');
  const { isAuthenticated, user } = useAuth();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const drawerId = useId();
  const drawerRef = useRef<HTMLDialogElement>(null);
  const pressedOutsideRef = useRef(false);

  const navLinks = [
    { href: '#katalog', label: t('nav.catalog') },
    { href: '#fitur', label: t('nav.features') },
    { href: '#portal', label: t('nav.portals') },
    { href: '#tech-stack', label: t('nav.techStack') },
  ];

  useEffect(() => {
    const dialog = drawerRef.current;
    if (!dialog) return;
    if (mobileMenuOpen && !dialog.open) {
      dialog.showModal();
    } else if (!mobileMenuOpen && dialog.open) {
      dialog.close();
    }
  }, [mobileMenuOpen]);

  useEffect(() => {
    const dialog = drawerRef.current;
    if (!dialog) return;
    const handleClose = () => setMobileMenuOpen(false);
    dialog.addEventListener('close', handleClose);
    return () => dialog.removeEventListener('close', handleClose);
  }, []);

  const closeDrawer = () => setMobileMenuOpen(false);
  const authenticatedHome = getRoleRedirectPath(user?.role, '/dashboard');

  return (
    <header className="sticky top-0 z-30 border-b border-[#E2DDD3] bg-[#F6F4EF]/95 backdrop-blur-sm">
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-3 px-4 sm:px-6">
        <div className="flex shrink-0 items-center gap-2.5">
          <button
            type="button"
            aria-label={t('nav.openMenu')}
            aria-expanded={mobileMenuOpen}
            aria-controls={drawerId}
            onClick={() => setMobileMenuOpen(true)}
            className="inline-flex size-9 items-center justify-center rounded-[10px] border border-[#E2DDD3] bg-white text-[#16221F] transition-colors hover:bg-[#EFECE5] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#14332D] lg:hidden cursor-pointer"
          >
            <Menu className="size-4" aria-hidden="true" />
          </button>

          <Link
            to="/"
            className="inline-flex items-center rounded-[10px] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#14332D]"
          >
            <BrandLogo variant="full" size="sm" />
          </Link>
        </div>

        <nav aria-label={t('nav.mainNav')} className="hidden items-center gap-6 lg:flex">
          {navLinks.map((item) => (
            <a
              key={item.href}
              href={item.href}
              className="whitespace-nowrap rounded-sm px-1 py-1 text-sm font-medium text-[#52605C] transition-colors hover:text-[#14332D] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#14332D]"
            >
              {item.label}
            </a>
          ))}
          <Link
            to="/customer-login"
            className="whitespace-nowrap rounded-sm px-1 py-1 text-sm font-medium text-[#52605C] transition-colors hover:text-[#14332D] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#14332D]"
          >
            {t('nav.customerPortal')}
          </Link>
          <Link
            to="/agent-login"
            className="whitespace-nowrap rounded-sm px-1 py-1 text-sm font-medium text-[#52605C] transition-colors hover:text-[#14332D] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#14332D]"
          >
            {t('nav.agentPortal')}
          </Link>
        </nav>

        <div className="flex shrink-0 items-center gap-2">
          <div className="hidden sm:block">
            <LanguageSwitcher size="sm" />
          </div>

          {isAuthenticated ? (
            <Link
              to={authenticatedHome}
              className="inline-flex h-9 items-center justify-center rounded-[10px] bg-[#14332D] px-4 text-sm font-semibold text-[#F6F4EF] transition-colors hover:bg-[#1D473F] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#14332D]"
            >
              {t('nav.openDashboard')}
            </Link>
          ) : (
            <Link
              to="/login"
              className="inline-flex h-9 items-center justify-center rounded-[10px] bg-[#14332D] px-4 text-sm font-semibold text-[#F6F4EF] transition-colors hover:bg-[#1D473F] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#14332D]"
            >
              {t('nav.tryDemo')}
            </Link>
          )}
        </div>
      </div>

      <dialog
        id={drawerId}
        ref={drawerRef}
        aria-label={t('nav.mobileNav')}
        onPointerDown={(event) => {
          const el = drawerRef.current;
          if (!el) return;
          const rect = el.getBoundingClientRect();
          pressedOutsideRef.current =
            event.clientX < rect.left ||
            event.clientX > rect.right ||
            event.clientY < rect.top ||
            event.clientY > rect.bottom;
        }}
        onPointerUp={(event) => {
          const el = drawerRef.current;
          if (!el) return;
          const rect = el.getBoundingClientRect();
          const outside =
            event.clientX < rect.left ||
            event.clientX > rect.right ||
            event.clientY < rect.top ||
            event.clientY > rect.bottom;
          if (pressedOutsideRef.current && outside) {
            closeDrawer();
          }
          pressedOutsideRef.current = false;
        }}
        className="m-0 h-dvh max-h-dvh w-72 max-w-[85vw] border-r border-[#E2DDD3] bg-[#F6F4EF] p-0 text-[#16221F] backdrop:bg-[#14332D]/40"
      >
        <div className="flex h-full flex-col justify-between p-5">
          <div>
            <div className="flex items-center justify-between border-b border-[#E2DDD3] pb-4">
              <BrandLogo variant="full" size="sm" />
              <button
                type="button"
                aria-label={t('nav.closeMenu')}
                onClick={closeDrawer}
                className="inline-flex size-8 items-center justify-center rounded-[10px] text-[#52605C] hover:bg-[#EFECE5] hover:text-[#16221F] cursor-pointer"
              >
                <X className="size-4" aria-hidden="true" />
              </button>
            </div>

            <nav aria-label={t('nav.mobileNav')} className="mt-5 flex flex-col gap-1">
              {navLinks.map((item) => (
                <a
                  key={item.href}
                  href={item.href}
                  onClick={closeDrawer}
                  className="rounded-[10px] px-3 py-2.5 text-sm font-medium text-[#16221F] hover:bg-[#EFECE5]"
                >
                  {item.label}
                </a>
              ))}
              <Link
                to="/customer-login"
                onClick={closeDrawer}
                className="rounded-[10px] px-3 py-2.5 text-sm font-medium text-[#16221F] hover:bg-[#EFECE5]"
              >
                {t('nav.customerPortal')}
              </Link>
              <Link
                to="/agent-login"
                onClick={closeDrawer}
                className="rounded-[10px] px-3 py-2.5 text-sm font-medium text-[#16221F] hover:bg-[#EFECE5]"
              >
                {t('nav.agentPortal')}
              </Link>
            </nav>

            <div className="mt-5 border-t border-[#E2DDD3] pt-4">
              <p className="mb-2 text-xs font-semibold text-[#52605C]">{t('nav.language')}</p>
              <LanguageSwitcher size="md" />
            </div>
          </div>

          <div className="border-t border-[#E2DDD3] pt-4">
            <Link
              to={isAuthenticated ? authenticatedHome : '/login'}
              onClick={closeDrawer}
              className="flex h-10 w-full items-center justify-center rounded-[10px] bg-[#14332D] text-sm font-semibold text-[#F6F4EF] hover:bg-[#1D473F]"
            >
              {isAuthenticated ? t('nav.openDashboard') : t('nav.tryDemo')}
            </Link>
          </div>
        </div>
      </dialog>
    </header>
  );
}
