import { useTranslation } from 'react-i18next';

const PROOF_ITEMS = [
  { key: 'rbacIsolation', index: '01', code: 'RBAC 9 Role · DB Matrix' },
  { key: 'fourWayLedger', index: '02', code: '4-Way Ledger · PPh/PPN' },
  { key: 'wibAuditTrail', index: '03', code: 'Asia/Jakarta · Diff Log' },
] as const;

export function ArchitectureSection() {
  const { t } = useTranslation('landing');

  return (
    <section
      id="arsitektur"
      aria-labelledby="architecture-heading"
      className="scroll-mt-16 border-b border-[#E2DDD3] bg-white py-16 sm:py-20"
    >
      <div className="mx-auto max-w-6xl px-4 sm:px-6">
        <div className="max-w-2xl">
          <h2
            id="architecture-heading"
            className="text-2xl font-bold tracking-[-0.025em] text-[#16221F] sm:text-3xl"
            style={{ fontFamily: 'var(--font-heading)' }}
          >
            {t('architecture.title')}
          </h2>
          <p className="mt-3 text-base leading-relaxed text-[#52605C]">
            {t('architecture.subtitle')}
          </p>
        </div>

        {/* Editorial Ledger / Horizontal Rule List */}
        <div className="mt-10 divide-y divide-[#E2DDD3] border-y border-[#E2DDD3]">
          {PROOF_ITEMS.map(({ key, index, code }) => (
            <div
              key={key}
              className="grid gap-4 py-6 sm:py-7 lg:grid-cols-12 lg:items-baseline lg:gap-6"
            >
              <div className="flex items-baseline gap-4 lg:col-span-4">
                <span className="font-mono text-xl font-bold tabular-nums text-[#C87D32] sm:text-2xl">
                  {index}
                </span>
                <h3 className="text-base font-bold text-[#16221F] sm:text-lg">
                  {t(`architecture.proofs.${key}.title`)}
                </h3>
              </div>

              <p className="text-sm leading-relaxed text-[#52605C] lg:col-span-5">
                {t(`architecture.proofs.${key}.desc`)}
              </p>

              <div className="lg:col-span-3 lg:text-right">
                <span className="inline-flex rounded-full border border-[#E2DDD3] bg-[#F6F4EF] px-3 py-1 font-mono text-xs font-medium text-[#14332D]">
                  {code}
                </span>
              </div>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
