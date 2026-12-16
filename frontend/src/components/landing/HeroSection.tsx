import { ArrowRight, Building2, CheckCircle2, HardHat, Receipt, ShieldCheck } from 'lucide-react';
import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { useAuth } from '../../context/AuthContext';
import { getRoleRedirectPath } from '../../constants/demoAccounts';
import { formatCurrencyIdr } from '../../utils/i18nFormatters';

type PreviewTab = 'penjualan' | 'proyek' | 'finance';

interface DossierCellProps {
  label: string;
  value: string;
  emphasis?: boolean;
}

function DossierCell({ label, value, emphasis }: DossierCellProps) {
  return (
    <div className="px-4 py-3.5 sm:px-5 sm:py-4">
      <dt className="text-xs font-medium text-[#52605C]">{label}</dt>
      <dd
        className={`mt-1 text-sm tabular-nums ${
          emphasis ? 'font-bold text-[#14332D]' : 'font-semibold text-[#16221F]'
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

  const activeBadgeStyle =
    activeTab === 'penjualan'
      ? 'border-[#BDD6EA] bg-[#EAF2F8] text-[#23537D]'
      : activeTab === 'proyek'
        ? 'border-[#B8DFCA] bg-[#E8F5EE] text-[#1B6B4F]'
        : 'border-[#F3D4A8] bg-[#FEF4E6] text-[#9E5810]';

  return (
    <section className="border-b border-[#E2DDD3] bg-[#F6F4EF]">
      <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6 sm:py-14 lg:py-16">
        {/* Editorial Masthead */}
        <div className="border-b border-[#E2DDD3] pb-8 sm:pb-10">
          <h1
            className="max-w-4xl text-3xl font-bold leading-[1.08] tracking-[-0.03em] text-[#16221F] sm:text-5xl lg:text-[3.25rem]"
            style={{ fontFamily: 'var(--font-heading)' }}
          >
            {t('hero.title')}
          </h1>

          <div className="mt-6 grid gap-6 lg:grid-cols-[1.25fr_auto] lg:items-end">
            <div className="space-y-3">
              <p className="max-w-2xl text-base leading-relaxed text-[#52605C] sm:text-lg">
                {t('hero.subtitle')}
              </p>
              <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-xs font-medium text-[#52605C] sm:text-sm">
                <span className="inline-flex items-center gap-1.5 text-[#14332D]">
                  <ShieldCheck className="size-4 shrink-0 text-[#1B6B4F]" aria-hidden="true" />
                  {t('hero.assurance')}
                </span>
                <span aria-hidden="true" className="hidden text-[#C9C2B4] sm:inline">
                  •
                </span>
                <span className="inline-flex items-center gap-1.5 text-[#52605C]">
                  <span className="size-1.5 rounded-full bg-[#C87D32]" aria-hidden="true" />
                  {t('hero.badge')}
                </span>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-3">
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
          </div>
        </div>

        {/* Horizontal Architectural Dossier Strip */}
        <div className="mt-8 overflow-hidden rounded-[14px] border border-[#E2DDD3] bg-white">
          <div className="flex flex-col justify-between gap-3 border-b border-[#E2DDD3] bg-[#EFECE5]/65 px-4 py-3 sm:px-5 lg:flex-row lg:items-center">
            <div
              role="tablist"
              aria-label={t('hero.tabsLabel')}
              className="grid grid-cols-3 gap-1 rounded-[10px] border border-[#E2DDD3] bg-white p-1 sm:inline-grid sm:w-auto"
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
                    className={`flex cursor-pointer items-center justify-center gap-1.5 rounded-[8px] px-2.5 py-1.5 text-xs font-semibold transition-colors sm:px-3.5 sm:text-sm ${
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

            <div className="flex flex-wrap items-center justify-between gap-2 lg:justify-end">
              <p className="font-mono text-xs font-semibold text-[#16221F] sm:text-sm">
                {t(`hero.preview.${activeTab}.heading`)}
              </p>
              <span
                className={`inline-flex shrink-0 items-center rounded-full border px-2.5 py-0.5 text-xs font-semibold ${activeBadgeStyle}`}
              >
                {t(`hero.preview.${activeTab}.badge`)}
              </span>
            </div>
          </div>

          {activeTab === 'penjualan' && (
            <div id="hero-panel-penjualan" role="tabpanel" aria-labelledby="hero-tab-penjualan">
              <dl className="grid grid-cols-1 divide-y divide-[#E2DDD3] sm:grid-cols-2 sm:divide-x sm:divide-y-0 lg:grid-cols-5">
                <DossierCell
                  label={t('hero.preview.penjualan.customerLabel')}
                  value={t('hero.preview.penjualan.customerValue')}
                  emphasis
                />
                <DossierCell
                  label={t('hero.preview.penjualan.typeLabel')}
                  value={t('hero.preview.penjualan.typeValue')}
                />
                <DossierCell
                  label={t('hero.preview.penjualan.priceLabel')}
                  value={formatCurrencyIdr(485_000_000)}
                  emphasis
                />
                <DossierCell
                  label={t('hero.preview.penjualan.paidLabel')}
                  value={formatCurrencyIdr(145_500_000)}
                />
                <DossierCell
                  label={t('hero.preview.penjualan.progressLabel')}
                  value={t('hero.preview.penjualan.progressValue')}
                />
              </dl>
              <div className="flex items-center gap-2 border-t border-[#E2DDD3] bg-[#F6F4EF]/70 px-4 py-2.5 text-xs text-[#52605C] sm:px-5">
                <CheckCircle2 className="size-4 shrink-0 text-[#1B6B4F]" aria-hidden="true" />
                <span>{t('hero.preview.penjualan.note')}</span>
              </div>
            </div>
          )}

          {activeTab === 'proyek' && (
            <div id="hero-panel-proyek" role="tabpanel" aria-labelledby="hero-tab-proyek">
              <dl className="grid grid-cols-1 divide-y divide-[#E2DDD3] sm:grid-cols-2 sm:divide-x sm:divide-y-0 lg:grid-cols-4">
                <DossierCell
                  label={t('hero.preview.proyek.contractorLabel')}
                  value={t('hero.preview.proyek.contractorValue')}
                  emphasis
                />
                <DossierCell
                  label={t('hero.preview.proyek.valueLabel')}
                  value={formatCurrencyIdr(240_000_000)}
                  emphasis
                />
                <DossierCell
                  label={t('hero.preview.proyek.terminLabel')}
                  value={t('hero.preview.proyek.terminValue')}
                />
                <DossierCell
                  label={t('hero.preview.proyek.kasbonLabel')}
                  value={t('hero.preview.proyek.kasbonValue')}
                />
              </dl>
              <div className="flex items-center gap-2 border-t border-[#E2DDD3] bg-[#F6F4EF]/70 px-4 py-2.5 text-xs text-[#52605C] sm:px-5">
                <CheckCircle2 className="size-4 shrink-0 text-[#1B6B4F]" aria-hidden="true" />
                <span>{t('hero.preview.proyek.note')}</span>
              </div>
            </div>
          )}

          {activeTab === 'finance' && (
            <div id="hero-panel-finance" role="tabpanel" aria-labelledby="hero-tab-finance">
              <dl className="grid grid-cols-1 divide-y divide-[#E2DDD3] sm:grid-cols-2 sm:divide-x sm:divide-y-0 lg:grid-cols-4">
                <DossierCell
                  label={t('hero.preview.finance.cashInLabel')}
                  value={formatCurrencyIdr(1_286_333_333)}
                  emphasis
                />
                <DossierCell
                  label={t('hero.preview.finance.pphLabel')}
                  value={t('hero.preview.finance.pphValue')}
                />
                <DossierCell
                  label={t('hero.preview.finance.feeLabel')}
                  value={t('hero.preview.finance.feeValue')}
                />
                <DossierCell
                  label={t('hero.preview.finance.auditLabel')}
                  value={t('hero.preview.finance.auditValue')}
                />
              </dl>
              <div className="flex items-center gap-2 border-t border-[#E2DDD3] bg-[#F6F4EF]/70 px-4 py-2.5 text-xs text-[#52605C] sm:px-5">
                <CheckCircle2 className="size-4 shrink-0 text-[#1B6B4F]" aria-hidden="true" />
                <span>{t('hero.preview.finance.note')}</span>
              </div>
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
