import { ArrowRight, Users } from 'lucide-react';
import { Link } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { getRoleRedirectPath } from '../../constants/demoAccounts';

export function DemoCtaSection() {
  const { isAuthenticated, user } = useAuth();
  const authenticatedHome = getRoleRedirectPath(user?.role, '/dashboard');

  return (
    <section className="bg-slate-950 text-white">
      <div className="mx-auto flex max-w-6xl flex-col gap-8 px-4 py-16 sm:px-6 md:flex-row md:items-center md:justify-between md:py-20">
        <div className="max-w-2xl">
          <h2 className="text-3xl font-bold tracking-tight sm:text-4xl">
            Siap Menjelajahi Simulasi LokaKavling?
          </h2>
          <p className="mt-4 text-base leading-relaxed text-slate-300">
            Gunakan panel 1-Click Quick-Login di halaman login untuk mencoba perspektif Super Admin,
            Finance, Mandor, Pengawas, Marketing, Agent, Bank, hingga Customer secara langsung.
          </p>
        </div>

        <div className="flex shrink-0 flex-wrap gap-3">
          <Link
            to={isAuthenticated ? authenticatedHome : '/login'}
            className="inline-flex h-11 items-center justify-center gap-2 rounded-xl bg-white px-6 text-sm font-semibold text-slate-950 shadow-sm transition-colors hover:bg-slate-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
          >
            {isAuthenticated ? 'Buka Dashboard' : 'Buka Halaman Login'}
            <ArrowRight className="size-4" aria-hidden="true" />
          </Link>
          <Link
            to="/customer-login"
            className="inline-flex h-11 items-center justify-center gap-2 rounded-xl border border-slate-700 bg-slate-900 px-5 text-sm font-semibold text-slate-200 transition-colors hover:bg-slate-800 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
          >
            <Users className="size-4" aria-hidden="true" />
            Portal Customer
          </Link>
        </div>
      </div>
    </section>
  );
}
