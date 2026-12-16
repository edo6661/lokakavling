import { ArrowRight, Building2, CheckCircle2, HardHat, Receipt, ShieldCheck } from 'lucide-react';
import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { useAuth } from '../../context/AuthContext';
import { getRoleRedirectPath } from '../../constants/demoAccounts';
import { formatCurrencyIdr } from '../../utils/i18nFormatters';

type PreviewTab = 'penjualan' | 'proyek' | 'finance';

function PreviewRow({ label, value, bold }: { label: string; value: string; bold?: boolean }) {
  return (
    <div className="flex items-baseline justify-between gap-4 py-2.5">
      <dt className="text-sm text-[#52605C]">{label}</dt>
      <dd
        className={`shrink-0 whitespace-nowrap text-sm tabular-nums ${
          bold ? 'font-semibold text-[#16221F]' : 'font-medium text-[#16221F]'
        }`}
      >
        {value}
      </dd>
    </div>
  );
}

export function HeroSection() {
  const { t } = useTranslation('landing');
  const { isAuthenticated, user } = useAuth();
  const [activeTab, setActiveTab] = useState<PreviewTab>('penjualan');
  const authenticatedHome = getRoleRedirectPath(user?.role, '/dashboard');

  const previewTabs: ReadonlyArray<{ id: PreviewTab; label: string; icon: typeof Building2 }> = [
    { id: 'penjualan', label: t('hero.tabs.penjualan'), icon: Building2 },
    { id: 'proyek', label: t('hero.tabs.proyek'), icon: HardHat },
    { id: 'finance', label: t('hero.tabs.finance'), icon: Receipt },
  ];

  return (
    <section className="relative border-b border-[#E2DDD3] bg-[#F6F4EF]">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-[linear-gradient(to_right,#E2DDD3_1px,transparent_1px),linear-gradient(to_bottom,#E2DDD3_1px,transparent_1px)] bg-[size:4rem_4rem] opacity-35 [mask-image:radial-gradient(ellipse_75%_60%_at_50%_0%,#000_55%,transparent_100%)]"
      />

      <div className="relative mx-auto grid max-w-6xl items-center gap-10 px-4 py-14 sm:px-6 md:py-20 lg:grid-cols-[1.12fr_1fr] lg:gap-12">
        <div className="min-w-0">
          <div className="inline-flex items-center gap-2 rounded-full border border-[#E2DDD3] bg-white px-3 py-1 text-xs font-semibold text-[#14332D]">
            <span className="size-2 rounded-full bg-[#C87D32]" aria-hidden="true" />
            {t('hero.badge')}
          </div>

          <h1
            className="mt-5 max-w-2xl text-3xl font-bold leading-[1.1] tracking-[-0.025em] text-[#16221F] sm:text-5xl"
            style={{ fontFamily: 'var(--font-heading)' }}
          >
            {t('hero.title')}
          </h1>

          <p className="mt-5 max-w-xl text-base leading-relaxed text-[#52605C] sm:text-lg">
            {t('hero.subtitle')}
          </p>

          <div className="mt-8 flex flex-wrap items-center gap-3">
            <Link
              to={isAuthenticated ? authenticatedHome : '/login'}
              className="inline-flex h-11 items-center justify-center gap-2 rounded-[10px] bg-[#14332D] px-6 text-sm font-semibold text-[#F6F4EF] transition-colors hover:bg-[#1D473F] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#14332D]"
            >
              {isAuthenticated ? t('hero.primaryCtaAuth') : t('hero.primaryCta')}
              <ArrowRight className="size-4" aria-hidden="true" />
            </Link>
            <Link
              to="/customer-login"
              className="inline-flex h-11 items-center justify-center rounded-[10px] border border-[#C9C2B4] bg-white px-5 text-sm font-semibold text-[#16221F] transition-colors hover:bg-[#EFECE5] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#14332D]"
            >
              {t('hero.secondaryCta')}
            </Link>
          </div>

          <p className="mt-6 flex items-start gap-2 text-sm text-[#52605C] sm:items-center">
            <ShieldCheck className="mt-0.5 size-4 shrink-0 text-[#1B6B4F] sm:mt-0" aria-hidden="true" />
            {t('hero.assurance')}
          </p>
        </div>

        <div className="min-w-0 rounded-[14px] border border-[#E2DDD3] bg-white p-5 sm:p-6">
          <div
            role="tablist"
            aria-label={t('hero.tabsLabel')}
            className="grid grid-cols-3 gap-1 rounded-[10px] bg-[#EFECE5] p-1"
          >
            {previewTabs.map(({ id, label, icon: Icon }) => {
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
                  className={`flex items-center justify-center gap-1.5 rounded-[8px] px-2 py-2 text-xs font-semibold transition-colors cursor-pointer sm:text-sm ${
                    selected
                      ? 'bg-[#14332D] text-[#F6F4EF]'
                      : 'text-[#52605C] hover:text-[#16221F]'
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
              <div className="flex items-center justify-between gap-2 border-b border-[#E2DDD3] pb-3">
                <p className="text-sm font-bold text-[#16221F]">{t('hero.preview.penjualan.heading')}</p>
                <span className="inline-flex shrink-0 items-center rounded-full border border-[#BDD6EA] bg-[#EAF2F8] px-2.5 py-0.5 text-xs font-semibold text-[#23537D]">
                  {t('hero.preview.penjualan.badge')}
                </span>
              </div>
              <dl className="divide-y divide-[#EFECE5]">
                <PreviewRow label={t('hero.preview.penjualan.customerLabel')} value={t('hero.preview.penjualan.customerValue')} bold />
                <PreviewRow label={t('hero.preview.penjualan.typeLabel')} value={t('hero.preview.penjualan.typeValue')} />
                <PreviewRow label={t('hero.preview.penjualan.priceLabel')} value={formatCurrencyIdr(485_000_000)} bold />
                <PreviewRow label={t('hero.preview.penjualan.paidLabel')} value={formatCurrencyIdr(145_500_000)} />
                <PreviewRow label={t('hero.preview.penjualan.progressLabel')} value={t('hero.preview.penjualan.progressValue')} />
              </dl>
              <div className="mt-3 flex items-center gap-2 rounded-[10px] bg-[#EFECE5] px-3 py-2 text-xs text-[#52605C]">
                <CheckCircle2 className="size-4 shrink-0 text-[#1B6B4F]" aria-hidden="true" />
                {t('hero.preview.penjualan.note')}
              </div>
            </div>
          )}

          {activeTab === 'proyek' && (
            <div id="hero-panel-proyek" role="tabpanel" aria-labelledby="hero-tab-proyek" className="mt-5">
              <div className="flex items-center justify-between gap-2 border-b border-[#E2DDD3] pb-3">
                <p className="text-sm font-bold text-[#16221F]">{t('hero.preview.proyek.heading')}</p>
                <span className="inline-flex shrink-0 items-center rounded-full border border-[#B8DFCA] bg-[#E8F5EE] px-2.5 py-0.5 text-xs font-semibold text-[#1B6B4F]">
                  {t('hero.preview.proyek.badge')}
                </span>
              </div>
              <dl className="divide-y divide-[#EFECE5]">
                <PreviewRow label={t('hero.preview.proyek.contractorLabel')} value={t('hero.preview.proyek.contractorValue')} bold />
                <PreviewRow label={t('hero.preview.proyek.valueLabel')} value={formatCurrencyIdr(240_000_000)} bold />
                <PreviewRow label={t('hero.preview.proyek.terminLabel')} value={t('hero.preview.proyek.terminValue')} />
                <PreviewRow label={t('hero.preview.proyek.kasbonLabel')} value={t('hero.preview.proyek.kasbonValue')} />
              </dl>
              <div className="mt-3 flex items-center gap-2 rounded-[10px] bg-[#EFECE5] px-3 py-2 text-xs text-[#52605C]">
                <CheckCircle2 className="size-4 shrink-0 text-[#1B6B4F]" aria-hidden="true" />
                {t('hero.preview.proyek.note')}
              </div>
            </div>
          )}

          {activeTab === 'finance' && (
            <div id="hero-panel-finance" role="tabpanel" aria-labelledby="hero-tab-finance" className="mt-5">
              <div className="flex items-center justify-between gap-2 border-b border-[#E2DDD3] pb-3">
                <p className="text-sm font-bold text-[#16221F]">{t('hero.preview.finance.heading')}</p>
                <span className="inline-flex shrink-0 items-center rounded-full border border-[#F3D4A8] bg-[#FEF4E6] px-2.5 py-0.5 text-xs font-semibold text-[#9E5810]">
                  {t('hero.preview.finance.badge')}
                </span>
              </div>
              <dl className="divide-y divide-[#EFECE5]">
                <PreviewRow label={t('hero.preview.finance.cashInLabel')} value={formatCurrencyIdr(1_286_333_333)} bold />
                <PreviewRow label={t('hero.preview.finance.pphLabel')} value={t('hero.preview.finance.pphValue')} />
                <PreviewRow label={t('hero.preview.finance.feeLabel')} value={t('hero.preview.finance.feeValue')} />
                <PreviewRow label={t('hero.preview.finance.auditLabel')} value={t('hero.preview.finance.auditValue')} />
              </dl>
              <div className="mt-3 flex items-center gap-2 rounded-[10px] bg-[#EFECE5] px-3 py-2 text-xs text-[#52605C]">
                <CheckCircle2 className="size-4 shrink-0 text-[#1B6B4F]" aria-hidden="true" />
                {t('hero.preview.finance.note')}
              </div>
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
