import {
  Building2,
  CheckCircle2,
  FileSignature,
  HardHat,
  type LucideIcon,
} from 'lucide-react';
import { useTranslation } from 'react-i18next';

interface LifecycleStage {
  key: 'master' | 'sales' | 'construction' | 'settlement';
  icon: LucideIcon;
  featured?: boolean;
}

const STAGES: readonly LifecycleStage[] = [
  { key: 'master', icon: Building2 },
  { key: 'sales', icon: FileSignature },
  { key: 'construction', icon: HardHat, featured: true },
  { key: 'settlement', icon: CheckCircle2 },
];

export function LifecycleSection() {
  const { t } = useTranslation('landing');

  return (
    <section
      id="siklus"
      aria-labelledby="lifecycle-heading"
      className="scroll-mt-16 border-b border-[#E2DDD3] bg-white py-16 sm:py-24"
    >
      <div className="mx-auto max-w-6xl px-4 sm:px-6">
        <div className="max-w-2xl">
          <h2
            id="lifecycle-heading"
            className="text-2xl font-bold tracking-[-0.025em] text-[#16221F] sm:text-3xl"
            style={{ fontFamily: 'var(--font-heading)' }}
          >
            {t('lifecycle.title')}
          </h2>
          <p className="mt-3 text-base leading-relaxed text-[#52605C]">
            {t('lifecycle.subtitle')}
          </p>
        </div>

        <ol className="mt-12 grid gap-8 lg:grid-cols-4 lg:gap-6">
          {STAGES.map(({ key, icon: Icon, featured }, index) => {
            const stepNumber = String(index + 1).padStart(2, '0');
            const isLast = index === STAGES.length - 1;
            const items = [
              t(`lifecycle.stages.${key}.items.first`),
              t(`lifecycle.stages.${key}.items.second`),
            ];

            return (
              <li key={key} className="relative pl-10 lg:pl-0">
                {!isLast && (
                  <span
                    aria-hidden="true"
                    className="absolute bottom-[-2rem] left-3.5 top-7 w-px bg-[#E2DDD3] lg:hidden"
                  />
                )}
                <div className="flex items-center lg:gap-3">
                  <span
                    aria-hidden="true"
                    className={`absolute left-0 top-0 flex size-7 shrink-0 items-center justify-center rounded-full border text-xs font-semibold tabular-nums lg:static ${
                      featured
                        ? 'border-[#14332D] bg-[#14332D] text-[#F6F4EF]'
                        : 'border-[#E2DDD3] bg-[#F6F4EF] text-[#52605C]'
                    }`}
                  >
                    {stepNumber}
                  </span>
                  {!isLast && (
                    <span aria-hidden="true" className="hidden h-px flex-1 bg-[#E2DDD3] lg:block" />
                  )}
                </div>

                <div className="lg:mt-5">
                  <div className="flex items-center gap-2">
                    <Icon
                      aria-hidden="true"
                      className={`size-4 shrink-0 ${featured ? 'text-[#14332D]' : 'text-[#C87D32]'}`}
                    />
                    <h3 className="text-base font-bold text-[#16221F]">
                      {t(`lifecycle.stages.${key}.title`)}
                    </h3>
                  </div>
                  <ul className="mt-2.5 space-y-1.5 text-sm leading-relaxed text-[#52605C]">
                    {items.map((item) => (
                      <li key={item} className="flex gap-2">
                        <span
                          aria-hidden="true"
                          className="mt-2 size-1.5 shrink-0 rounded-full bg-[#C87D32]/70"
                        />
                        <span>{item}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              </li>
            );
          })}
        </ol>
      </div>
    </section>
  );
}
