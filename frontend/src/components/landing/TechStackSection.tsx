import { Database, Globe, Layers, Server } from 'lucide-react';
import { useTranslation } from 'react-i18next';

export function TechStackSection() {
  const { t } = useTranslation('landing');

  const stacks = [
    { key: 'frontend', icon: Layers },
    { key: 'backend', icon: Server },
    { key: 'database', icon: Database },
    { key: 'realtime', icon: Globe },
  ] as const;

  return (
    <section id="tech-stack" className="border-b border-[#E2DDD3] bg-[#F6F4EF] py-16 sm:py-20">
      <div className="mx-auto max-w-6xl px-4 sm:px-6">
        <div className="max-w-2xl">
          <h2
            className="text-2xl font-bold tracking-[-0.025em] text-[#16221F] sm:text-3xl"
            style={{ fontFamily: 'var(--font-heading)' }}
          >
            {t('tech.title')}
          </h2>
          <p className="mt-3 text-base leading-relaxed text-[#52605C]">
            {t('tech.subtitle')}
          </p>
        </div>

        <div className="mt-10 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
          {stacks.map(({ key, icon: Icon }) => (
            <div
              key={key}
              className="rounded-[14px] border border-[#E2DDD3] bg-white p-5"
            >
              <div className="inline-flex size-9 items-center justify-center rounded-[10px] bg-[#FBF0E4] text-[#C87D32]">
                <Icon className="size-4" aria-hidden="true" />
              </div>
              <h3 className="mt-3.5 text-sm font-bold text-[#16221F]">
                {t(`tech.items.${key}.title`)}
              </h3>
              <p className="mt-1.5 text-xs leading-relaxed text-[#52605C]">
                {t(`tech.items.${key}.value`)}
              </p>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
