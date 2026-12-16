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
      <div className="mx-auto grid max-w-6xl gap-10 px-4 sm:px-6 lg:grid-cols-12 lg:gap-12">
        {/* Left: Sticky Intro */}
        <div className="lg:col-span-5 lg:sticky lg:top-24 lg:self-start">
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

          <div className="mt-8 hidden border-t border-[#E2DDD3] pt-5 lg:block">
            <ul className="space-y-2.5">
              {STAGES.map(({ key }, index) => (
                <li key={key} className="flex items-center gap-3 text-sm text-[#52605C]">
                  <span className="font-mono text-xs font-bold tabular-nums text-[#C87D32]">
                    {String(index + 1).padStart(2, '0')}
                  </span>
                  <span className="font-medium text-[#16221F]">
                    {t(`lifecycle.stages.${key}.title`)}
                  </span>
                </li>
              ))}
            </ul>
          </div>
        </div>

        {/* Right: Vertical Numbered Rail */}
        <ol className="relative space-y-6 border-l border-[#E2DDD3] pl-6 sm:pl-8 lg:col-span-7">
          {STAGES.map(({ key, icon: Icon, featured }, index) => {
            const stepNumber = String(index + 1).padStart(2, '0');
            const items = [
              t(`lifecycle.stages.${key}.items.first`),
              t(`lifecycle.stages.${key}.items.second`),
            ];

            return (
              <li
                key={key}
                className={`relative rounded-[14px] border p-5 sm:p-6 ${
                  featured
                    ? 'border-[#14332D]/30 bg-[#F6F4EF]'
                    : 'border-[#E2DDD3] bg-[#F6F4EF]/55'
                }`}
              >
                {/* Rail node marker */}
                <span
                  aria-hidden="true"
                  className={`absolute -left-[2.2rem] top-6 flex size-6 items-center justify-center rounded-full border font-mono text-[11px] font-bold tabular-nums sm:-left-[2.7rem] ${
                    featured
                      ? 'border-[#14332D] bg-[#14332D] text-[#F6F4EF]'
                      : 'border-[#C9C2B4] bg-white text-[#14332D]'
                  }`}
                >
                  {stepNumber}
                </span>

                <div className="flex items-center justify-between gap-3">
                  <div className="flex items-center gap-2.5">
                    <span
                      className={`inline-flex size-8 items-center justify-center rounded-[8px] ${
                        featured
                          ? 'bg-[#14332D] text-[#F6F4EF]'
                          : 'border border-[#E2DDD3] bg-white text-[#C87D32]'
                      }`}
                    >
                      <Icon aria-hidden="true" className="size-4" />
                    </span>
                    <h3 className="text-base font-bold text-[#16221F] sm:text-lg">
                      {t(`lifecycle.stages.${key}.title`)}
                    </h3>
                  </div>
                  <span className="font-mono text-xs font-semibold tabular-nums text-[#6E7B77]">
                    {stepNumber}
                  </span>
                </div>

                <ul className="mt-3.5 space-y-2 text-sm leading-relaxed text-[#52605C]">
                  {items.map((item) => (
                    <li key={item} className="flex gap-2.5">
                      <span
                        aria-hidden="true"
                        className="mt-2 size-1.5 shrink-0 rounded-full bg-[#C87D32]"
                      />
                      <span>{item}</span>
                    </li>
                  ))}
                </ul>
              </li>
            );
          })}
        </ol>
      </div>
    </section>
  );
}
