import type { ComponentType } from 'react';
import { useTranslation } from 'react-i18next';
import {
  CustomerPortalShot,
  DashboardAuditShot,
  KavlingSalesShot,
  SpkProjectShot,
} from './FeatureScreenshotFrame';

interface FeatureMoment {
  key: 'dashboard' | 'sales' | 'spk' | 'portal';
  Shot: ComponentType;
  shotFirstOnDesktop: boolean;
}

const MOMENTS: readonly FeatureMoment[] = [
  { key: 'dashboard', Shot: DashboardAuditShot, shotFirstOnDesktop: false },
  { key: 'sales', Shot: KavlingSalesShot, shotFirstOnDesktop: true },
  { key: 'spk', Shot: SpkProjectShot, shotFirstOnDesktop: false },
  { key: 'portal', Shot: CustomerPortalShot, shotFirstOnDesktop: true },
];

export function FeaturesSection() {
  const { t } = useTranslation('landing');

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

        <div className="mt-12 space-y-16 md:mt-16 md:space-y-24">
          {MOMENTS.map(({ key, Shot, shotFirstOnDesktop }) => (
            <article
              key={key}
              className={`grid items-center gap-8 lg:gap-12 ${
                shotFirstOnDesktop
                  ? 'lg:grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)]'
                  : 'lg:grid-cols-[minmax(0,1fr)_minmax(0,1.15fr)]'
              }`}
            >
              <div className={`min-w-0 ${shotFirstOnDesktop ? 'lg:order-2' : ''}`}>
                <p className="font-mono text-xs font-medium uppercase tracking-wider text-[#C87D32]">
                  {t(`features.moments.${key}.eyebrow`)}
                </p>
                <h3
                  className="mt-3 text-xl font-bold tracking-[-0.02em] text-[#16221F] sm:text-2xl"
                  style={{ fontFamily: 'var(--font-heading)' }}
                >
                  {t(`features.moments.${key}.title`)}
                </h3>
                <p className="mt-3 max-w-md text-sm leading-relaxed text-[#52605C] sm:text-base">
                  {t(`features.moments.${key}.desc`)}
                </p>
              </div>

              <div className={`min-w-0 ${shotFirstOnDesktop ? 'lg:order-1' : ''}`}>
                <Shot />
              </div>
            </article>
          ))}
        </div>
      </div>
    </section>
  );
}
