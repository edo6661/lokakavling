import {
  ArrowRight,
  Briefcase,
  Building2,
  ClipboardCheck,
  HardHat,
  Landmark,
  Loader2,
  Megaphone,
  ShieldCheck,
  User,
  Wallet,
  type LucideIcon,
} from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { DEMO_ACCOUNTS, DEMO_PASSWORD, type DemoAccount, type DemoRole } from '../../constants/demoAccounts';

const ROLE_ICONS: Record<DemoRole, LucideIcon> = {
  SUPERADMIN: ShieldCheck,
  ADMIN: Building2,
  FINANCE: Wallet,
  MARKETING: Megaphone,
  MANDOR: HardHat,
  PENGAWAS: ClipboardCheck,
  AGENT: Briefcase,
  BANK: Landmark,
  CUSTOMER: User,
};

export interface DemoQuickSwitcherProps {
  accounts?: DemoAccount[];
  activeAccountId: string | null;
  isDisabled: boolean;
  perumahanName?: string;
  errorMessage?: string;
  onQuickLogin: (account: DemoAccount) => void;
}

const DemoQuickSwitcher = ({
  accounts = DEMO_ACCOUNTS,
  activeAccountId,
  isDisabled,
  perumahanName,
  errorMessage,
  onQuickLogin,
}: DemoQuickSwitcherProps) => {
  const { t } = useTranslation('auth');

  return (
    <div className="overflow-hidden rounded-[14px] border border-[#E2DDD3] bg-white">
      <div className="border-b border-[#E2DDD3] px-5 py-4 sm:px-6 sm:py-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <h2
              className="text-lg font-bold text-[#16221F]"
              style={{ fontFamily: 'var(--font-heading)' }}
            >
              {t('quickSwitcher.title')}
            </h2>
            <span className="inline-flex items-center rounded-full border border-[#F3D4A8] bg-[#FBF0E4] px-2.5 py-0.5 text-[11px] font-semibold text-[#9E5810]">
              {t('quickSwitcher.badge')}
            </span>
          </div>
          {perumahanName && (
            <span className="text-xs font-medium text-[#52605C]">
              {t('quickSwitcher.cluster')}:{' '}
              <span className="font-semibold text-[#14332D]">{perumahanName}</span>
            </span>
          )}
        </div>
        <p className="mt-1.5 text-xs text-[#52605C]">{t('quickSwitcher.subtitle')}</p>
      </div>

      {errorMessage && (
        <div className="border-b border-[#F2C0BC] bg-[#FCECEB] px-6 py-3 text-xs font-medium text-[#B43C32]">
          {errorMessage}
        </div>
      )}

      <div className="max-h-[520px] divide-y divide-[#EFECE5] overflow-y-auto custom-scrollbar">
        {accounts.map((account) => {
          const Icon = ROLE_ICONS[account.role];
          const isThisLoading = activeAccountId === account.id;

          return (
            <button
              key={account.id}
              type="button"
              disabled={isDisabled}
              aria-busy={isThisLoading}
              onClick={() => onQuickLogin(account)}
              className="group flex w-full items-center justify-between gap-3 px-5 py-3 text-left transition-colors hover:bg-[#F6F4EF] focus-visible:bg-[#F6F4EF] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[#14332D] disabled:cursor-not-allowed disabled:opacity-60 sm:px-6 cursor-pointer"
            >
              <div className="flex min-w-0 items-start gap-3">
                <div className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-[10px] border border-[#E2DDD3] bg-[#F6F4EF] text-[#14332D] transition-colors group-hover:border-[#14332D] group-hover:bg-[#14332D] group-hover:text-[#F6F4EF]">
                  <Icon className="h-4 w-4" aria-hidden="true" />
                </div>
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-sm font-semibold text-[#16221F]">{account.label}</span>
                    <span className="rounded border border-[#E2DDD3] bg-[#EFECE5] px-1.5 py-0.5 font-mono text-[10px] font-semibold text-[#14332D]">
                      {account.role}
                    </span>
                    <span className="text-xs text-[#52605C]">&bull; {account.name}</span>
                  </div>
                  <p className="mt-0.5 text-xs text-[#52605C]">
                    {t(`quickSwitcher.roles.${account.role}`)}
                  </p>
                  <p className="mt-0.5 truncate font-mono text-[11px] text-[#6E7B77]">{account.email}</p>
                </div>
              </div>

              <div className="shrink-0 text-[#6E7B77] transition-transform group-hover:translate-x-0.5 group-hover:text-[#14332D]">
                {isThisLoading ? (
                  <Loader2 className="h-4 w-4 animate-spin text-[#14332D]" aria-hidden="true" />
                ) : (
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                )}
              </div>
            </button>
          );
        })}
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#E2DDD3] bg-[#F6F4EF] px-5 py-3.5 text-xs text-[#52605C] sm:px-6">
        <span>
          {t('quickSwitcher.defaultPassword')}{' '}
          <code className="rounded border border-[#E2DDD3] bg-white px-1.5 py-0.5 font-mono text-[#14332D]">
            {DEMO_PASSWORD}
          </code>
        </span>
      </div>
    </div>
  );
};

export default DemoQuickSwitcher;
