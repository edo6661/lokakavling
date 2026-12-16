import { ArrowRight } from 'lucide-react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';

export function DemoCtaSection() {
  const { t } = useTranslation('landing');

  return (
    <section className="bg-[#14332D] py-16 text-[#F6F4EF] sm:py-20">
      <div className="mx-auto flex max-w-6xl flex-col items-start justify-between gap-8 px-4 sm:px-6 lg:flex-row lg:items-center">
        <div className="max-w-2xl">
          <h2
            className="text-2xl font-bold tracking-[-0.025em] text-[#F6F4EF] sm:text-3xl"
            style={{ fontFamily: 'var(--font-heading)' }}
          >
            {t('cta.title')}
          </h2>
          <p className="mt-3 text-base leading-relaxed text-[#CBD7D3]">
            {t('cta.subtitle')}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <Link
            to="/login"
            className="inline-flex h-11 items-center justify-center gap-2 rounded-[10px] bg-[#C87D32] px-6 text-sm font-semibold text-white transition-colors hover:bg-[#AE6A26] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F6C38A]"
          >
            {t('cta.login')}
            <ArrowRight className="size-4" aria-hidden="true" />
          </Link>
          <Link
            to="/customer-login"
            className="inline-flex h-11 items-center justify-center rounded-[10px] border border-white/25 bg-white/10 px-5 text-sm font-semibold text-[#F6F4EF] transition-colors hover:bg-white/20"
          >
            {t('cta.customerPortal')}
          </Link>
          <Link
            to="/agent-login"
            className="inline-flex h-11 items-center justify-center rounded-[10px] border border-white/25 bg-white/10 px-5 text-sm font-semibold text-[#F6F4EF] transition-colors hover:bg-white/20"
          >
            {t('cta.agentPortal')}
          </Link>
        </div>
      </div>
    </section>
  );
}
