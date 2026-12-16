import { ArrowRight, Briefcase, Building2, ShieldCheck } from 'lucide-react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';

const ROLE_CODES = [
  'SUPERADMIN',
  'ADMIN',
  'FINANCE',
  'MARKETING',
  'MANDOR',
  'PENGAWAS',
  'AGENT',
  'BANK',
  'CUSTOMER',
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
    <section id="portal" className="border-b border-[#E2DDD3] bg-white py-16 sm:py-20">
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

        <div className="mt-10 grid gap-5 md:grid-cols-3">
          {portals.map(({ key, to, icon: Icon }) => (
            <div
              key={key}
              className="flex flex-col justify-between rounded-[14px] border border-[#E2DDD3] bg-[#F6F4EF] p-6"
            >
              <div>
                <div className="inline-flex size-10 items-center justify-center rounded-[10px] bg-[#14332D] text-[#F6F4EF]">
                  <Icon className="size-5" aria-hidden="true" />
                </div>
                <h3 className="mt-4 text-lg font-bold text-[#16221F]">
                  {t(`portals.portalCards.${key}.title`)}
                </h3>
                <p className="mt-2 text-sm leading-relaxed text-[#52605C]">
                  {t(`portals.portalCards.${key}.desc`)}
                </p>
              </div>

              <div className="mt-6 pt-4 border-t border-[#E2DDD3]">
                <Link
                  to={to}
                  className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#14332D] hover:text-[#C87D32]"
                >
                  {t(`portals.portalCards.${key}.cta`)}
                  <ArrowRight className="size-4" aria-hidden="true" />
                </Link>
              </div>
            </div>
          ))}
        </div>

        <div className="mt-10 rounded-[14px] border border-[#E2DDD3] bg-[#F6F4EF] p-6">
          <p className="text-xs font-bold uppercase tracking-wider text-[#52605C]">
            {t('portals.rolesLabel')}
          </p>
          <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {ROLE_CODES.map((role) => (
              <div
                key={role}
                className="flex items-start gap-3 rounded-[10px] border border-[#E2DDD3] bg-white px-3.5 py-3"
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
      </div>
    </section>
  );
}
