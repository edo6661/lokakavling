import { ArrowUpRight } from 'lucide-react';
import { Link } from 'react-router-dom';
import { DEMO_ACCOUNTS } from '../../constants/demoAccounts';

const PORTAL_CARDS = [
  {
    title: 'Workspace Internal',
    subtitle: 'Super Admin, Admin, Finance, Marketing, Mandor, Pengawas & Bank',
    description:
      'Akses penuh ke dashboard analitik, manajemen kavling, approval pembayaran, SPK proyek, serta 1-Click Demo Quick Switcher.',
    to: '/login',
    cta: 'Masuk ke /login',
  },
  {
    title: 'Portal Customer',
    subtitle: 'Khusus Pembeli Unit Perumahan',
    description:
      'Pembeli login menggunakan No. Handphone & NIK untuk memantau status unit, jadwal tagihan, riwayat pembayaran, dan progres konstruksi.',
    to: '/customer-login',
    cta: 'Masuk ke /customer-login',
  },
  {
    title: 'Portal Agent',
    subtitle: 'Agen Pemasaran Pribadi & Perusahaan',
    description:
      'Agen dapat login atau mendaftar mandiri untuk mencatat transaksi penjualan, memantau status berkas, dan melihat riwayat komisi.',
    to: '/agent-login',
    cta: 'Masuk ke /agent-login',
  },
] as const;

export function PortalsAndRolesSection() {
  return (
    <section id="portal" className="scroll-mt-16 border-b border-slate-200 bg-white">
      <div className="mx-auto max-w-6xl px-4 py-16 sm:px-6 md:py-24">
        <div className="grid gap-12 lg:grid-cols-[1fr_1.35fr]">
          <div>
            <p className="text-xs font-bold uppercase tracking-widest text-blue-600">
              Multi-Portal &amp; RBAC
            </p>
            <h2 className="mt-2 text-3xl font-bold tracking-tight text-slate-950 sm:text-4xl">
              9 Role Terisolasi dengan Portal Khusus
            </h2>
            <p className="mt-4 text-base leading-relaxed text-slate-600">
              Setiap pengguna hanya melihat modul dan aksi yang sesuai perannya—mulai dari pengendalian
              sistem di tingkat Super Admin hingga transparansi progres bagi Customer.
            </p>

            <div className="mt-8 space-y-4">
              {PORTAL_CARDS.map((portal) => (
                <div
                  key={portal.title}
                  className="rounded-2xl border border-slate-200 bg-slate-50/70 p-5 transition-colors hover:border-slate-300"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <h3 className="text-base font-bold text-slate-900">{portal.title}</h3>
                      <p className="text-xs font-medium text-blue-700">{portal.subtitle}</p>
                    </div>
                    <Link
                      to={portal.to}
                      className="inline-flex shrink-0 items-center gap-1 rounded-lg bg-white px-3 py-1.5 text-xs font-semibold text-slate-900 shadow-sm ring-1 ring-slate-200 transition-colors hover:bg-slate-900 hover:text-white"
                    >
                      {portal.cta}
                      <ArrowUpRight className="size-3.5" aria-hidden="true" />
                    </Link>
                  </div>
                  <p className="mt-2 text-sm leading-relaxed text-slate-600">{portal.description}</p>
                </div>
              ))}
            </div>
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
            <div className="flex items-center justify-between border-b border-slate-100 pb-4">
              <div>
                <h3 className="text-base font-bold text-slate-900">Matriks Role Demo</h3>
                <p className="text-xs text-slate-500">
                  Seluruh role tersedia pada Demo Quick Switcher di halaman login
                </p>
              </div>
              <span className="rounded-full bg-slate-900 px-2.5 py-1 text-xs font-semibold text-white">
                9 Roles
              </span>
            </div>

            <dl className="divide-y divide-slate-100">
              {DEMO_ACCOUNTS.map((account) => (
                <div
                  key={account.id}
                  className="grid gap-1 py-3.5 sm:grid-cols-[10.5rem_1fr] sm:items-baseline sm:gap-4"
                >
                  <dt className="text-sm font-semibold text-slate-900">{account.label}</dt>
                  <dd className="text-sm text-slate-600">{account.scope}</dd>
                </div>
              ))}
            </dl>
          </div>
        </div>
      </div>
    </section>
  );
}
