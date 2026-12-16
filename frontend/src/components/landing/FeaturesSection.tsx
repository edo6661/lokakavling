import {
  BarChart3,
  Building2,
  CreditCard,
  FileSignature,
  HardHat,
  Users,
} from 'lucide-react';
import { useTranslation } from 'react-i18next';

export function FeaturesSection() {
  const { t } = useTranslation('landing');

  const items = [
    { key: 'kavling', icon: Building2 },
    { key: 'sales', icon: FileSignature },
    { key: 'spk', icon: HardHat },
    { key: 'finance', icon: CreditCard },
    { key: 'agent', icon: Users },
    { key: 'audit', icon: BarChart3 },
  ] as const;

  return (
    <section id="fitur" className="border-b border-[#E2DDD3] bg-[#F6F4EF] py-16 sm:py-20">
      <div className="mx-auto max-w-6xl px-4 sm:px-6">
        <div className="max-w-2xl">
          <h2
            className="text-2xl font-bold tracking-[-0.025em] text-[#16221F] sm:text-3xl"
            style={{ fontFamily: 'var(--font-heading)' }}
          >
            {t('features.title')}
          </h2>
          <p className="mt-3 text-base leading-relaxed text-[#52605C]">
            {t('features.subtitle')}
          </p>
        </div>

        <div className="mt-10 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {items.map(({ key, icon: Icon }) => (
            <div
              key={key}
              className="rounded-[14px] border border-[#E2DDD3] bg-white p-6 transition-colors hover:border-[#C9C2B4]"
            >
              <div className="inline-flex size-10 items-center justify-center rounded-[10px] bg-[#E6EFEA] text-[#14332D]">
                <Icon className="size-5" aria-hidden="true" />
              </div>
              <h3 className="mt-4 text-base font-bold text-[#16221F]">
                {t(`features.items.${key}.title`)}
              </h3>
              <p className="mt-2 text-sm leading-relaxed text-[#52605C]">
                {t(`features.items.${key}.desc`)}
              </p>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
