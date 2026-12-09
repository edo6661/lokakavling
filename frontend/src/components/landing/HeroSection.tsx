import { ArrowRight, Building2, CheckCircle2, HardHat, Receipt, ShieldCheck } from 'lucide-react';
import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { getRoleRedirectPath } from '../../constants/demoAccounts';

type PreviewTab = 'penjualan' | 'proyek' | 'finance';

const PREVIEW_TABS: ReadonlyArray<{ id: PreviewTab; label: string; icon: typeof Building2 }> = [
  { id: 'penjualan', label: 'Kavling & Sales', icon: Building2 },
  { id: 'proyek', label: 'Proyek & SPK', icon: HardHat },
  { id: 'finance', label: 'Finance & Pajak', icon: Receipt },
];

function formatIDR(amount: number) {
  return new Intl.NumberFormat('id-ID', {
    style: 'currency',
    currency: 'IDR',
    maximumFractionDigits: 0,
  }).format(amount);
}

function PreviewRow({ label, value, bold }: { label: string; value: string; bold?: boolean }) {
  return (
    <div className="flex items-baseline justify-between gap-4 py-2.5">
      <dt className="text-sm text-slate-500">{label}</dt>
      <dd
        className={`shrink-0 whitespace-nowrap text-sm tabular-nums ${
          bold ? 'font-semibold text-slate-900' : 'font-medium text-slate-700'
        }`}
      >
        {value}
      </dd>
    </div>
  );
}

export function HeroSection() {
  const { isAuthenticated, user } = useAuth();
  const [activeTab, setActiveTab] = useState<PreviewTab>('penjualan');
  const authenticatedHome = getRoleRedirectPath(user?.role, '/dashboard');

  return (
    <section className="relative overflow-hidden border-b border-slate-200 bg-white">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-[linear-gradient(to_right,#e2e8f0_1px,transparent_1px),linear-gradient(to_bottom,#e2e8f0_1px,transparent_1px)] bg-[size:4rem_4rem] opacity-40 [mask-image:radial-gradient(ellipse_75%_60%_at_50%_0%,#000_65%,transparent_100%)]"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -top-24 right-0 h-96 w-96 rounded-full bg-blue-500/10 blur-3xl"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -bottom-24 -left-16 h-80 w-80 rounded-full bg-emerald-500/10 blur-3xl"
      />

      <div className="relative mx-auto grid max-w-6xl items-center gap-12 px-4 py-16 sm:px-6 md:py-24 lg:grid-cols-[1.15fr_1fr]">
        <div className="min-w-0">
          <div className="inline-flex items-center gap-2 rounded-full border border-slate-200 bg-slate-50 px-3 py-1 text-xs font-semibold text-slate-700">
            <span className="size-2 rounded-full bg-emerald-500" aria-hidden="true" />
            PT Loka Properti Nusantara • Demo Portfolio
          </div>

          <h1 className="mt-5 max-w-2xl text-3xl font-bold leading-[1.12] tracking-tight text-slate-950 sm:text-5xl">
            Platform Terpadu Manajemen Kavling, Proyek &amp; Keuangan Properti
          </h1>

          <p className="mt-5 max-w-xl text-base leading-relaxed text-slate-600 sm:text-lg">
            Kelola penjualan unit, penerbitan SPK &amp; kasbon lapangan, approval pembayaran,
            perpajakan, komisi agent, hingga portal transparansi customer dalam satu sistem terintegrasi.
          </p>

          <div className="mt-8 flex flex-wrap items-center gap-3">
            <Link
              to={isAuthenticated ? authenticatedHome : '/login'}
              className="inline-flex h-11 items-center justify-center gap-2 rounded-xl bg-slate-900 px-6 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-slate-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-900"
            >
              {isAuthenticated ? 'Buka Dashboard' : 'Masuk & Coba Demo'}
              <ArrowRight className="size-4" aria-hidden="true" />
            </Link>
            <Link
              to="/customer-login"
              className="inline-flex h-11 items-center justify-center rounded-xl border border-slate-300 bg-white px-5 text-sm font-semibold text-slate-700 transition-colors hover:bg-slate-50 hover:text-slate-950 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-900"
            >
              Portal Customer
            </Link>
          </div>

          <p className="mt-6 flex items-start gap-2 text-sm text-slate-600 sm:items-center">
            <ShieldCheck className="mt-0.5 size-4 shrink-0 text-emerald-600 sm:mt-0" aria-hidden="true" />
            9 akun demo siap pakai (1-click login) dengan isolasi RBAC &amp; audit trail.
          </p>
        </div>

        <div className="min-w-0 rounded-2xl border border-slate-200 bg-white p-5 shadow-lg shadow-slate-200/60 sm:p-6">
          <div
            role="tablist"
            aria-label="Pratinjau modul LokaKavling"
            className="grid grid-cols-3 gap-1 rounded-xl bg-slate-100 p-1"
          >
            {PREVIEW_TABS.map(({ id, label, icon: Icon }) => {
              const selected = activeTab === id;
              return (
                <button
                  key={id}
                  id={`hero-tab-${id}`}
                  type="button"
                  role="tab"
                  aria-selected={selected}
                  aria-controls={`hero-panel-${id}`}
                  onClick={() => setActiveTab(id)}
                  className={`flex items-center justify-center gap-1.5 rounded-lg px-2 py-2 text-xs font-semibold transition-all cursor-pointer sm:text-sm ${
                    selected
                      ? 'bg-white text-slate-950 shadow-sm'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  <Icon className="size-3.5 shrink-0 sm:size-4" aria-hidden="true" />
                  <span className="truncate">{label}</span>
                </button>
              );
            })}
          </div>

          {activeTab === 'penjualan' && (
            <div id="hero-panel-penjualan" role="tabpanel" aria-labelledby="hero-tab-penjualan" className="mt-5">
              <div className="flex items-center justify-between gap-2 border-b border-slate-100 pb-3">
                <div>
                  <p className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                    Contoh Unit &amp; Transaksi
                  </p>
                  <p className="text-sm font-bold text-slate-900">LokaKavling Residence — Blok A-01</p>
                </div>
                <span className="inline-flex items-center rounded-full bg-emerald-50 px-2.5 py-0.5 text-xs font-semibold text-emerald-700">
                  KPR Akad
                </span>
              </div>
              <dl className="divide-y divide-slate-100">
                <PreviewRow label="Customer" value="Budi Hartono" bold />
                <PreviewRow label="Tipe Unit" value="Type 45/90 (Corner)" />
                <PreviewRow label="Harga Jual" value={formatIDR(685_000_000)} bold />
                <PreviewRow label="Pembayaran Masuk" value={formatIDR(205_500_000)} />
                <PreviewRow label="Progres Administrasi" value="85% — Verifikasi Bank" />
              </dl>
              <div className="mt-3 flex items-center gap-2 rounded-xl bg-slate-50 px-3 py-2 text-xs text-slate-600">
                <CheckCircle2 className="size-4 shrink-0 text-emerald-600" aria-hidden="true" />
                Terhubung langsung ke tagihan customer &amp; verifikasi QR dokumen SPR.
              </div>
            </div>
          )}

          {activeTab === 'proyek' && (
            <div id="hero-panel-proyek" role="tabpanel" aria-labelledby="hero-tab-proyek" className="mt-5">
              <div className="flex items-center justify-between gap-2 border-b border-slate-100 pb-3">
                <div>
                  <p className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                    Contoh SPK Konstruksi
                  </p>
                  <p className="text-sm font-bold text-slate-900">SPK-2026-001 • Pembangunan Unit</p>
                </div>
                <span className="inline-flex items-center rounded-full bg-blue-50 px-2.5 py-0.5 text-xs font-semibold text-blue-700">
                  Berjalan
                </span>
              </div>
              <dl className="divide-y divide-slate-100">
                <PreviewRow label="Mandor Pelaksana" value="H. Surya Mandor" bold />
                <PreviewRow label="Nilai Kontrak SPK" value={formatIDR(180_000_000)} bold />
                <PreviewRow label="Progres Lapangan" value="65% — Struktur &amp; Atap" />
                <PreviewRow label="Termin Dicairkan" value={formatIDR(90_000_000)} />
                <PreviewRow label="Status Kasbon" value="Disetujui Pengawas &amp; Admin" />
              </dl>
              <div className="mt-3 flex items-center gap-2 rounded-xl bg-slate-50 px-3 py-2 text-xs text-slate-600">
                <CheckCircle2 className="size-4 shrink-0 text-blue-600" aria-hidden="true" />
                Approval berjenjang: Mandor → Pengawas → Admin → Finance.
              </div>
            </div>
          )}

          {activeTab === 'finance' && (
            <div id="hero-panel-finance" role="tabpanel" aria-labelledby="hero-tab-finance" className="mt-5">
              <div className="flex items-center justify-between gap-2 border-b border-slate-100 pb-3">
                <div>
                  <p className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                    Contoh Arus Kas &amp; Pajak
                  </p>
                  <p className="text-sm font-bold text-slate-900">Rekap Approval &amp; Billing</p>
                </div>
                <span className="inline-flex items-center rounded-full bg-amber-50 px-2.5 py-0.5 text-xs font-semibold text-amber-700">
                  Terekonsiliasi
                </span>
              </div>
              <dl className="divide-y divide-slate-100">
                <PreviewRow label="Approval Tagihan Customer" value="3 Transaksi Terverifikasi" bold />
                <PreviewRow label="Kode Billing PPh Final" value={formatIDR(17_125_000)} />
                <PreviewRow label="Pencairan Fee Agent" value={formatIDR(13_700_000)} />
                <PreviewRow label="Pembayaran Notaris &amp; KPR" value={formatIDR(12_500_000)} />
                <PreviewRow label="Ekspor CoreTax &amp; Batch" value="Siap Unduh (XML / CSV)" />
              </dl>
              <div className="mt-3 flex items-center gap-2 rounded-xl bg-slate-50 px-3 py-2 text-xs text-slate-600">
                <CheckCircle2 className="size-4 shrink-0 text-emerald-600" aria-hidden="true" />
                Semua transaksi tercatat otomatis di Audit Log sistem.
              </div>
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
