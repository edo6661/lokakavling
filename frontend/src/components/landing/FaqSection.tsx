import { ChevronDown } from 'lucide-react';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';

const FAQ_KEYS = ['roles', 'schemes', 'spkFlow', 'qrVerify', 'offlineAssets'] as const;
type FaqKey = (typeof FAQ_KEYS)[number];

export function FaqSection() {
  const { t } = useTranslation('landing');
  const [openKey, setOpenKey] = useState<FaqKey | null>('roles');

  const toggleItem = (key: FaqKey) => {
    setOpenKey((prev) => (prev === key ? null : key));
  };

  return (
    <section
      id="faq"
      aria-labelledby="faq-heading"
      className="scroll-mt-16 border-b border-[#E2DDD3] bg-white py-16 sm:py-20"
    >
      <div className="mx-auto grid max-w-6xl gap-10 px-4 sm:px-6 lg:grid-cols-[1fr_1.4fr]">
        <div>
          <h2
            id="faq-heading"
            className="text-2xl font-bold tracking-[-0.025em] text-[#16221F] sm:text-3xl"
            style={{ fontFamily: 'var(--font-heading)' }}
          >
            {t('faq.title')}
          </h2>
          <p className="mt-3 max-w-md text-base leading-relaxed text-[#52605C]">
            {t('faq.subtitle')}
          </p>
        </div>

        <div className="divide-y divide-[#E2DDD3] rounded-[14px] border border-[#E2DDD3] bg-[#F6F4EF] px-5 sm:px-6">
          {FAQ_KEYS.map((key) => {
            const isOpen = openKey === key;
            const triggerId = `faq-trigger-${key}`;
            const panelId = `faq-panel-${key}`;

            return (
              <div key={key}>
                <h3>
                  <button
                    id={triggerId}
                    type="button"
                    aria-expanded={isOpen}
                    aria-controls={panelId}
                    onClick={() => toggleItem(key)}
                    className="flex w-full cursor-pointer items-center justify-between gap-4 py-4 text-left text-base font-semibold text-[#16221F] transition-colors hover:text-[#14332D] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#14332D] sm:py-5"
                  >
                    <span>{t(`faq.items.${key}.question`)}</span>
                    <ChevronDown
                      aria-hidden="true"
                      className={`size-4 shrink-0 text-[#52605C] transition-transform duration-150 ${
                        isOpen ? 'rotate-180 text-[#14332D]' : ''
                      }`}
                    />
                  </button>
                </h3>
                <div
                  id={panelId}
                  role="region"
                  aria-labelledby={triggerId}
                  hidden={!isOpen}
                  className="pb-4 pr-8 text-sm leading-relaxed text-[#52605C] sm:pb-5"
                >
                  {t(`faq.items.${key}.answer`)}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}
