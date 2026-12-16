import { ArrowRight, ChevronDown } from 'lucide-react';
import { useState } from 'react';
import { Link } from 'react-router-dom';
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
      className="scroll-mt-16 border-b border-[#E2DDD3] bg-[#F6F4EF] py-16 sm:py-20"
    >
      <div className="mx-auto grid max-w-6xl gap-10 px-4 sm:px-6 lg:grid-cols-12 lg:items-start lg:gap-10">
        {/* Left (4/12): FAQ Heading + Integrated Editorial CTA */}
        <div className="space-y-6 lg:col-span-4">
          <div>
            <h2
              id="faq-heading"
              className="text-2xl font-bold tracking-[-0.025em] text-[#16221F] sm:text-3xl"
              style={{ fontFamily: 'var(--font-heading)' }}
            >
              {t('faq.title')}
            </h2>
            <p className="mt-3 text-base leading-relaxed text-[#52605C]">
              {t('faq.subtitle')}
            </p>
          </div>

          <div className="rounded-[14px] bg-[#14332D] p-6 text-[#F6F4EF]">
            <h3
              className="text-lg font-bold tracking-[-0.02em] text-[#F6F4EF]"
              style={{ fontFamily: 'var(--font-heading)' }}
            >
              {t('cta.title')}
            </h3>
            <p className="mt-2 text-sm leading-relaxed text-[#CBD7D3]">
              {t('cta.subtitle')}
            </p>

            <div className="mt-5 flex flex-col gap-2.5">
              <Link
                to="/login"
                className="inline-flex h-10 items-center justify-center gap-2 rounded-[10px] bg-[#C87D32] px-4 text-sm font-semibold text-white transition-colors hover:bg-[#AE6A26] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F6C38A]"
              >
                {t('cta.login')}
                <ArrowRight className="size-4" aria-hidden="true" />
              </Link>
              <div className="grid grid-cols-2 gap-2">
                <Link
                  to="/customer-login"
                  className="inline-flex h-9 items-center justify-center rounded-[10px] border border-white/25 bg-white/10 px-3 text-xs font-semibold text-[#F6F4EF] transition-colors hover:bg-white/20"
                >
                  {t('cta.customerPortal')}
                </Link>
                <Link
                  to="/agent-login"
                  className="inline-flex h-9 items-center justify-center rounded-[10px] border border-white/25 bg-white/10 px-3 text-xs font-semibold text-[#F6F4EF] transition-colors hover:bg-white/20"
                >
                  {t('cta.agentPortal')}
                </Link>
              </div>
            </div>
          </div>
        </div>

        {/* Right (8/12): FAQ Accordion */}
        <div className="divide-y divide-[#E2DDD3] rounded-[14px] border border-[#E2DDD3] bg-white px-5 sm:px-6 lg:col-span-8">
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
