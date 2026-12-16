import { useTranslation } from 'react-i18next';

const PROOF_ITEMS = [
  { key: 'rbacIsolation', code: 'RBAC 9 Role · DB Matrix' },
  { key: 'fourWayLedger', code: '4-Way Ledger · PPh/PPN' },
  { key: 'wibAuditTrail', code: 'Asia/Jakarta · Diff Log' },
] as const;

export function ArchitectureSection() {
  const { t } = useTranslation('landing');

  return (
    <section
      id="arsitektur"
      aria-labelledby="architecture-heading"
      className="scroll-mt-16 border-b border-[#E2DDD3] bg-[#F6F4EF] py-16 sm:py-20"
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

        <div className="mt-10 grid divide-y divide-[#E2DDD3] rounded-[14px] border border-[#E2DDD3] bg-white md:grid-cols-3 md:divide-x md:divide-y-0">
          {PROOF_ITEMS.map(({ key, code }) => (
            <div key={key} className="flex flex-col justify-between gap-4 p-6">
              <div>
                <h3 className="text-base font-bold text-[#16221F]">
                  {t(`architecture.proofs.${key}.title`)}
                </h3>
                <p className="mt-2 text-sm leading-relaxed text-[#52605C]">
                  {t(`architecture.proofs.${key}.desc`)}
                </p>
              </div>
              <p className="font-mono text-xs font-medium text-[#C87D32]">{code}</p>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
