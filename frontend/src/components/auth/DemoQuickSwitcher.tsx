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
  return (
    <div className="bg-white rounded-2xl shadow-xl border border-slate-100 overflow-hidden">
      <div className="px-6 py-5 border-b border-slate-100">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <h2 className="text-lg font-bold text-slate-900">Quick-Login Demo Switcher</h2>
            <span className="inline-flex items-center rounded-full bg-slate-900 px-2.5 py-0.5 text-[11px] font-semibold text-white">
              1-Click Demo
            </span>
          </div>
          {perumahanName && (
            <span className="text-xs font-medium text-slate-500">
              Cluster: <span className="text-slate-800 font-semibold">{perumahanName}</span>
            </span>
          )}
        </div>
        <p className="text-xs text-slate-500 mt-1.5">
          Klik salah satu role di bawah untuk mengisi kredensial demo dan langsung masuk ke dashboard role tersebut.
        </p>
      </div>

      {errorMessage && (
        <div className="px-6 py-3 bg-red-50 border-b border-red-100 text-red-600 text-xs font-medium">
          {errorMessage}
        </div>
      )}

      <div className="divide-y divide-slate-100 max-h-[540px] overflow-y-auto">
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
              className="group flex w-full items-center justify-between gap-3 px-6 py-3 text-left transition-colors hover:bg-slate-50 focus-visible:bg-slate-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-slate-900 disabled:cursor-not-allowed disabled:opacity-60 cursor-pointer"
            >
              <div className="flex min-w-0 items-start gap-3">
                <div className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-slate-200 bg-slate-50 text-slate-700 transition-colors group-hover:border-slate-900 group-hover:bg-slate-900 group-hover:text-white">
                  <Icon className="h-4 w-4" aria-hidden="true" />
                </div>
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-sm font-semibold text-slate-900">{account.label}</span>
                    <span className="rounded-md border border-slate-200 bg-slate-50 px-1.5 py-0.5 text-[10px] font-semibold text-slate-600">
                      {account.role}
                    </span>
                    <span className="text-xs text-slate-400">&bull; {account.name}</span>
                  </div>
                  <p className="mt-0.5 text-xs text-slate-500">{account.scope}</p>
                  <p className="mt-0.5 truncate font-mono text-[11px] text-slate-400">{account.email}</p>
                </div>
              </div>

              <div className="shrink-0 text-slate-400 transition-transform group-hover:translate-x-0.5 group-hover:text-slate-900">
                {isThisLoading ? (
                  <Loader2 className="h-4 w-4 animate-spin text-slate-900" aria-hidden="true" />
                ) : (
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                )}
              </div>
            </button>
          );
        })}
      </div>

      <div className="px-6 py-3.5 bg-slate-50 border-t border-slate-100 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500">
        <span>
          Password semua akun demo:{' '}
          <code className="rounded bg-white border border-slate-200 px-1.5 py-0.5 font-mono text-slate-800">
            {DEMO_PASSWORD}
          </code>
        </span>
      </div>
    </div>
  );
};

export default DemoQuickSwitcher;
