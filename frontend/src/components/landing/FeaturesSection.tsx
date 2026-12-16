import { useState, type ComponentType } from 'react';
import { useTranslation } from 'react-i18next';
import {
  CustomerPortalShot,
  DashboardAuditShot,
  KavlingSalesShot,
  SpkProjectShot,
} from './FeatureScreenshotFrame';

type FeatureKey = 'dashboard' | 'sales' | 'spk' | 'portal';

interface FeatureMoment {
  key: FeatureKey;
  number: string;
  Shot: ComponentType;
}

const MOMENTS: readonly FeatureMoment[] = [
  { key: 'dashboard', number: '01', Shot: DashboardAuditShot },
  { key: 'sales', number: '02', Shot: KavlingSalesShot },
  { key: 'spk', number: '03', Shot: SpkProjectShot },
  { key: 'portal', number: '04', Shot: CustomerPortalShot },
];

export function FeaturesSection() {
  const { t } = useTranslation('landing');
  const [activeKey, setActiveKey] = useState<FeatureKey>('dashboard');

  const activeMoment = MOMENTS.find((m) => m.key === activeKey) ?? MOMENTS[0];
  const ActiveShot = activeMoment.Shot;

  return (
    <section
      id="fitur"
      aria-labelledby="features-heading"
      className="scroll-mt-16 border-b border-[#E2DDD3] bg-[#F6F4EF] py-16 sm:py-24"
    >
      <div className="mx-auto max-w-6xl px-4 sm:px-6">
        <div className="max-w-2xl">
          <h2
            id="features-heading"
            className="text-2xl font-bold tracking-[-0.025em] text-[#16221F] sm:text-3xl"
            style={{ fontFamily: 'var(--font-heading)' }}
          >
            {t('features.title')}
          </h2>
          <p className="mt-3 text-base leading-relaxed text-[#52605C]">
            {t('features.subtitle')}
          </p>
        </div>

        <div className="mt-10 grid gap-6 lg:mt-12 lg:grid-cols-12 lg:items-start lg:gap-8">
          {/* Left Panel: Interactive Numbered Tab Rail */}
          <div
            role="tablist"
            aria-label={t('features.title')}
            className="grid grid-cols-2 gap-2.5 lg:col-span-4 lg:grid-cols-1 lg:gap-3"
          >
            {MOMENTS.map(({ key, number }) => {
              const isSelected = activeKey === key;
              return (
                <button
                  key={key}
                  id={`feature-tab-${key}`}
                  type="button"
                  role="tab"
                  aria-selected={isSelected}
                  aria-controls={`feature-panel-${key}`}
                  onClick={() => setActiveKey(key)}
                  className={`flex cursor-pointer flex-col items-start rounded-[14px] border p-3.5 text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#14332D] sm:p-4 ${
                    isSelected
                      ? 'border-[#14332D] bg-white ring-1 ring-[#14332D]'
                      : 'border-[#E2DDD3] bg-white/65 hover:border-[#C9C2B4] hover:bg-white'
                  }`}
                >
                  <div className="flex w-full items-center justify-between gap-2">
                    <span
                      className={`font-mono text-xs font-bold tabular-nums ${
                        isSelected ? 'text-[#C87D32]' : 'text-[#6E7B77]'
                      }`}
                    >
                      {number}
                    </span>
                    <span
                      className={`hidden text-[11px] font-medium lg:inline ${
                        isSelected ? 'text-[#14332D]' : 'text-[#6E7B77]'
                      }`}
                    >
                      {t(`features.moments.${key}.shotTitle`)}
                    </span>
                  </div>

                  <span
                    className={`mt-1.5 text-sm font-bold leading-snug sm:text-base ${
                      isSelected ? 'text-[#14332D]' : 'text-[#16221F]'
                    }`}
                  >
                    {t(`features.moments.${key}.title`)}
                  </span>

                  {isSelected && (
                    <span className="mt-2 hidden text-xs leading-relaxed text-[#52605C] lg:block">
                      {t(`features.moments.${key}.desc`)}
                    </span>
                  )}
                </button>
              );
            })}
          </div>

          {/* Right Panel: Large Active Browser Frame */}
          <div
            id={`feature-panel-${activeMoment.key}`}
            role="tabpanel"
            aria-labelledby={`feature-tab-${activeMoment.key}`}
            className="min-w-0 space-y-4 lg:col-span-8"
          >
            <div className="rounded-[12px] border border-[#E2DDD3] bg-white p-4 lg:hidden">
              <p className="font-mono text-xs font-semibold text-[#C87D32]">
                {t(`features.moments.${activeMoment.key}.eyebrow`)}
              </p>
              <p className="mt-1 text-sm leading-relaxed text-[#52605C]">
                {t(`features.moments.${activeMoment.key}.desc`)}
              </p>
            </div>

            <ActiveShot />
          </div>
        </div>
      </div>
    </section>
  );
}
