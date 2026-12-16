import { ArrowRight, Briefcase, Building2, ShieldCheck } from 'lucide-react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';

const ROLE_GROUPS = [
  {
    groupKey: 'operations',
    roles: ['SUPERADMIN', 'ADMIN', 'FINANCE', 'MARKETING'],
  },
  {
    groupKey: 'field',
    roles: ['MANDOR', 'PENGAWAS'],
  },
  {
    groupKey: 'partners',
    roles: ['AGENT', 'BANK', 'CUSTOMER'],
  },
] as const;

export function PortalsAndRolesSection() {
  const { t } = useTranslation('landing');

  const portals = [
    {
      key: 'internal',
      to: '/login',
      icon: ShieldCheck,
    },
    {
      key: 'customer',
      to: '/customer-login',
      icon: Building2,
    },
    {
      key: 'agent',
      to: '/agent-login',
      icon: Briefcase,
    },
  ] as const;

  return (
    <section id="portal" className="scroll-mt-16 border-b border-[#E2DDD3] bg-[#F6F4EF] py-16 sm:py-20">
      <div className="mx-auto max-w-6xl px-4 sm:px-6">
        <div className="max-w-2xl">
          <h2
            className="text-2xl font-bold tracking-[-0.025em] text-[#16221F] sm:text-3xl"
            style={{ fontFamily: 'var(--font-heading)' }}
          >
            {t('portals.title')}
          </h2>
          <p className="mt-3 text-base leading-relaxed text-[#52605C]">
            {t('portals.subtitle')}
          </p>
        </div>

        {/* Asymmetric 2-Band Layout: Left Portal Entry Stack + Right Grouped 9-Role Matrix */}
        <div className="mt-10 grid gap-8 lg:grid-cols-12 lg:items-start">
          {/* Left: 3 Compact Vertical Portal Entry Cards */}
          <div className="space-y-3.5 lg:col-span-5">
            {portals.map(({ key, to, icon: Icon }) => (
              <div
                key={key}
                className="flex flex-col justify-between rounded-[14px] border border-[#E2DDD3] bg-white p-5 transition-colors hover:border-[#C9C2B4]"
              >
                <div className="flex items-start gap-3.5">
                  <div className="inline-flex size-10 shrink-0 items-center justify-center rounded-[10px] bg-[#14332D] text-[#F6F4EF]">
                    <Icon className="size-5" aria-hidden="true" />
                  </div>
                  <div className="min-w-0">
                    <h3 className="text-base font-bold text-[#16221F]">
                      {t(`portals.portalCards.${key}.title`)}
                    </h3>
                    <p className="mt-1 text-sm leading-relaxed text-[#52605C]">
                      {t(`portals.portalCards.${key}.desc`)}
                    </p>
                  </div>
                </div>

                <div className="mt-4 flex justify-end border-t border-[#EFECE5] pt-3">
                  <Link
                    to={to}
                    className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#14332D] transition-colors hover:text-[#C87D32]"
                  >
                    {t(`portals.portalCards.${key}.cta`)}
                    <ArrowRight className="size-4" aria-hidden="true" />
                  </Link>
                </div>
              </div>
            ))}
          </div>

          {/* Right: 9-Role Matrix Grouped by Domain */}
          <div className="rounded-[14px] border border-[#E2DDD3] bg-white p-5 sm:p-6 lg:col-span-7">
            <p className="text-xs font-bold uppercase tracking-wider text-[#52605C]">
              {t('portals.rolesLabel')}
            </p>

            <div className="mt-5 space-y-5">
              {ROLE_GROUPS.map(({ groupKey, roles }) => (
                <div key={groupKey} className="border-t border-[#EFECE5] pt-4 first:border-t-0 first:pt-0">
                  <h3 className="text-xs font-semibold uppercase tracking-wider text-[#C87D32]">
                    {t(`portals.roleGroups.${groupKey}`)}
                  </h3>
                  <div className="mt-2.5 grid gap-2.5 sm:grid-cols-2">
                    {roles.map((role) => (
                      <div
                        key={role}
                        className="flex items-start gap-2.5 rounded-[10px] border border-[#E2DDD3] bg-[#F6F4EF]/70 px-3 py-2.5"
                      >
                        <span className="shrink-0 rounded-md bg-[#E6EFEA] px-2 py-0.5 font-mono text-[11px] font-bold text-[#14332D]">
                          {role}
                        </span>
                        <span className="text-xs leading-relaxed text-[#52605C]">
                          {t(`portals.roles.${role}`)}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
