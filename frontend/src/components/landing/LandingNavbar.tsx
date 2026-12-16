import { ChevronDown, Menu, X } from 'lucide-react';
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
  const [portalMenuOpen, setPortalMenuOpen] = useState(false);
  const [mobilePortalOpen, setMobilePortalOpen] = useState(true);
  const drawerId = useId();
  const portalMenuId = useId();
  const mobilePortalId = useId();
  const drawerRef = useRef<HTMLDialogElement>(null);
  const pressedOutsideRef = useRef(false);
  const portalContainerRef = useRef<HTMLDivElement>(null);
  const portalTriggerRef = useRef<HTMLButtonElement>(null);
  const hoverCloseTimeoutRef = useRef<number | null>(null);
  const hoverOpenedAtRef = useRef(0);

  const navLinks = [
    { href: '#katalog', label: t('nav.catalog') },
    { href: '#fitur', label: t('nav.features') },
    { href: '#siklus', label: t('nav.lifecycle') },
    { href: '#arsitektur', label: t('nav.architecture') },
  ];

  const portalItems = [
    {
      to: '/login',
      label: t('nav.portalMenu.internal.label'),
      desc: t('nav.portalMenu.internal.desc'),
    },
    {
      to: '/agent-login',
      label: t('nav.portalMenu.agent.label'),
      desc: t('nav.portalMenu.agent.desc'),
    },
    {
      to: '/customer-login',
      label: t('nav.portalMenu.customer.label'),
      desc: t('nav.portalMenu.customer.desc'),
    },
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

  useEffect(() => {
    if (!portalMenuOpen) return;

    const handlePointerDown = (event: PointerEvent) => {
      if (portalContainerRef.current && !portalContainerRef.current.contains(event.target as Node)) {
        setPortalMenuOpen(false);
      }
    };

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setPortalMenuOpen(false);
        portalTriggerRef.current?.focus();
      }
    };

    document.addEventListener('pointerdown', handlePointerDown);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('pointerdown', handlePointerDown);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [portalMenuOpen]);

  useEffect(() => {
    return () => {
      if (hoverCloseTimeoutRef.current !== null) {
        window.clearTimeout(hoverCloseTimeoutRef.current);
      }
    };
  }, []);

  const openPortalOnHover = (pointerType: string) => {
    if (pointerType === 'touch') return;
    if (typeof window !== 'undefined' && !window.matchMedia('(hover: hover)').matches) return;
    if (hoverCloseTimeoutRef.current !== null) {
      window.clearTimeout(hoverCloseTimeoutRef.current);
      hoverCloseTimeoutRef.current = null;
    }
    setPortalMenuOpen((prev) => {
      if (!prev) {
        hoverOpenedAtRef.current = Date.now();
      }
      return true;
    });
  };

  const closePortalOnLeave = (pointerType: string) => {
    if (pointerType === 'touch') return;
    hoverOpenedAtRef.current = 0;
    if (hoverCloseTimeoutRef.current !== null) {
      window.clearTimeout(hoverCloseTimeoutRef.current);
    }
    hoverCloseTimeoutRef.current = window.setTimeout(() => {
      setPortalMenuOpen(false);
    }, 120);
  };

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

          <div
            ref={portalContainerRef}
            className="relative"
            onPointerEnter={(event) => openPortalOnHover(event.pointerType)}
            onPointerLeave={(event) => closePortalOnLeave(event.pointerType)}
            onBlur={(event) => {
              if (!event.currentTarget.contains(event.relatedTarget as Node | null)) {
                setPortalMenuOpen(false);
              }
            }}
          >
            <button
              ref={portalTriggerRef}
              type="button"
              aria-expanded={portalMenuOpen}
              aria-controls={portalMenuId}
              onClick={() => {
                if (Date.now() - hoverOpenedAtRef.current < 400) {
                  hoverOpenedAtRef.current = 0;
                  setPortalMenuOpen(true);
                  return;
                }
                hoverOpenedAtRef.current = 0;
                setPortalMenuOpen((prev) => !prev);
              }}
              className="inline-flex cursor-pointer items-center gap-1 whitespace-nowrap rounded-sm px-1 py-1 text-sm font-medium text-[#52605C] transition-colors hover:text-[#14332D] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#14332D]"
            >
              <span>{t('nav.portalDropdown')}</span>
              <ChevronDown
                className={`size-4 transition-transform duration-150 ${portalMenuOpen ? 'rotate-180 text-[#14332D]' : ''}`}
                aria-hidden="true"
              />
            </button>

            {portalMenuOpen && (
              <div
                id={portalMenuId}
                className="absolute right-0 top-full z-40 mt-2 w-72 rounded-[14px] border border-[#E2DDD3] bg-white p-2 shadow-lg before:absolute before:inset-x-0 before:-top-2 before:h-2 before:content-['']"
              >
                <ul className="flex flex-col gap-1">
                  {portalItems.map((item) => (
                    <li key={item.to}>
                      <Link
                        to={item.to}
                        onClick={() => setPortalMenuOpen(false)}
                        className="block rounded-[10px] px-3 py-2.5 transition-colors hover:bg-[#F6F4EF] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#14332D]"
                      >
                        <span className="block text-sm font-semibold text-[#16221F]">{item.label}</span>
                        <span className="mt-0.5 block text-xs leading-snug text-[#52605C]">{item.desc}</span>
                      </Link>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </div>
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
          <div className="overflow-y-auto">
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

              <div className="mt-1 border-t border-[#E2DDD3] pt-2">
                <button
                  type="button"
                  aria-expanded={mobilePortalOpen}
                  aria-controls={mobilePortalId}
                  onClick={() => setMobilePortalOpen((prev) => !prev)}
                  className="flex w-full cursor-pointer items-center justify-between rounded-[10px] px-3 py-2.5 text-sm font-semibold text-[#16221F] hover:bg-[#EFECE5] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#14332D]"
                >
                  <span>{t('nav.portalDropdown')}</span>
                  <ChevronDown
                    className={`size-4 text-[#52605C] transition-transform duration-150 ${mobilePortalOpen ? 'rotate-180' : ''}`}
                    aria-hidden="true"
                  />
                </button>
                <div id={mobilePortalId} hidden={!mobilePortalOpen} className="mt-1 flex flex-col gap-1 pl-3">
                  {portalItems.map((item) => (
                    <Link
                      key={item.to}
                      to={item.to}
                      onClick={closeDrawer}
                      className="rounded-[10px] px-3 py-2 text-sm font-medium text-[#52605C] hover:bg-[#EFECE5] hover:text-[#14332D]"
                    >
                      {item.label}
                    </Link>
                  ))}
                </div>
              </div>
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
