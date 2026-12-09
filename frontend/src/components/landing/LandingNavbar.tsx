import { Menu, X } from 'lucide-react';
import { useEffect, useId, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { getRoleRedirectPath } from '../../constants/demoAccounts';

const NAV_LINKS = [
  { href: '#fitur', label: 'Fitur' },
  { href: '#portal', label: 'Portal & Role' },
  { href: '#tech-stack', label: 'Tech Stack' },
] as const;

export function LandingNavbar() {
  const { isAuthenticated, user } = useAuth();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const drawerId = useId();
  const drawerRef = useRef<HTMLDialogElement>(null);
  const pressedOutsideRef = useRef(false);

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
    <header className="sticky top-0 z-30 border-b border-slate-200/80 bg-white/90 backdrop-blur-md">
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-4 px-4 sm:px-6">
        <div className="flex shrink-0 items-center gap-3">
          <button
            type="button"
            aria-label="Buka menu navigasi"
            aria-expanded={mobileMenuOpen}
            aria-controls={drawerId}
            onClick={() => setMobileMenuOpen(true)}
            className="inline-flex size-9 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-700 transition-colors hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-900 lg:hidden cursor-pointer"
          >
            <Menu className="size-4" aria-hidden="true" />
          </button>

          <Link
            to="/"
            className="flex items-center gap-2.5 rounded-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-900"
          >
            <span className="flex size-8 items-center justify-center rounded-lg bg-slate-900 text-xs font-bold tracking-tight text-white shadow-sm">
              LK
            </span>
            <span className="text-base font-bold tracking-tight text-slate-900">
              LokaKavling
            </span>
          </Link>
        </div>

        <nav aria-label="Navigasi utama" className="hidden items-center gap-7 lg:flex">
          {NAV_LINKS.map((item) => (
            <a
              key={item.href}
              href={item.href}
              className="whitespace-nowrap rounded-sm px-1 py-1 text-sm font-medium text-slate-600 transition-colors hover:text-slate-950 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-900"
            >
              {item.label}
            </a>
          ))}
          <Link
            to="/customer-login"
            className="whitespace-nowrap rounded-sm px-1 py-1 text-sm font-medium text-slate-600 transition-colors hover:text-slate-950 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-900"
          >
            Portal Customer
          </Link>
          <Link
            to="/agent-login"
            className="whitespace-nowrap rounded-sm px-1 py-1 text-sm font-medium text-slate-600 transition-colors hover:text-slate-950 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-900"
          >
            Portal Agent
          </Link>
        </nav>

        <div className="flex shrink-0 items-center gap-2">
          {isAuthenticated ? (
            <Link
              to={authenticatedHome}
              className="inline-flex h-9 items-center justify-center rounded-lg bg-slate-900 px-4 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-slate-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-900"
            >
              Buka Dashboard
            </Link>
          ) : (
            <>
              <Link
                to="/login"
                className="hidden h-9 items-center justify-center rounded-lg px-3.5 text-sm font-medium text-slate-700 transition-colors hover:bg-slate-100 hover:text-slate-950 sm:inline-flex"
              >
                Masuk
              </Link>
              <Link
                to="/login"
                className="inline-flex h-9 items-center justify-center rounded-lg bg-slate-900 px-4 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-slate-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-900"
              >
                Coba Demo
              </Link>
            </>
          )}
        </div>
      </div>

      <dialog
        id={drawerId}
        ref={drawerRef}
        aria-label="Menu navigasi mobile"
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
        className="m-0 h-dvh max-h-dvh w-72 max-w-[85vw] border-r border-slate-200 bg-white p-0 text-slate-900 backdrop:bg-slate-900/40"
      >
        <div className="flex h-full flex-col justify-between p-5">
          <div>
            <div className="flex items-center justify-between border-b border-slate-100 pb-4">
              <div className="flex items-center gap-2.5">
                <span className="flex size-8 items-center justify-center rounded-lg bg-slate-900 text-xs font-bold text-white">
                  LK
                </span>
                <span className="text-base font-bold text-slate-900">LokaKavling</span>
              </div>
              <button
                type="button"
                aria-label="Tutup menu"
                onClick={closeDrawer}
                className="inline-flex size-8 items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100 hover:text-slate-900 cursor-pointer"
              >
                <X className="size-4" aria-hidden="true" />
              </button>
            </div>

            <nav aria-label="Menu mobile" className="mt-4 flex flex-col gap-1">
              {NAV_LINKS.map((item) => (
                <a
                  key={item.href}
                  href={item.href}
                  onClick={closeDrawer}
                  className="flex min-h-11 items-center rounded-lg px-3 py-2 text-sm font-medium text-slate-700 transition-colors hover:bg-slate-100 hover:text-slate-950"
                >
                  {item.label}
                </a>
              ))}
              <Link
                to="/customer-login"
                onClick={closeDrawer}
                className="flex min-h-11 items-center rounded-lg px-3 py-2 text-sm font-medium text-slate-700 transition-colors hover:bg-slate-100 hover:text-slate-950"
              >
                Portal Customer
              </Link>
              <Link
                to="/agent-login"
                onClick={closeDrawer}
                className="flex min-h-11 items-center rounded-lg px-3 py-2 text-sm font-medium text-slate-700 transition-colors hover:bg-slate-100 hover:text-slate-950"
              >
                Portal Agent
              </Link>
            </nav>
          </div>

          <div className="border-t border-slate-100 pt-4">
            <Link
              to={isAuthenticated ? authenticatedHome : '/login'}
              onClick={closeDrawer}
              className="flex h-11 w-full items-center justify-center rounded-lg bg-slate-900 px-4 text-sm font-semibold text-white transition-colors hover:bg-slate-800"
            >
              {isAuthenticated ? 'Buka Dashboard' : 'Masuk ke Demo'}
            </Link>
          </div>
        </div>
      </dialog>
    </header>
  );
}
