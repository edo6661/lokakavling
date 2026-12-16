import { useMemo } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Ban, ClipboardList, Users } from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { useAuth } from '../../context/AuthContext';
import { canReadResource } from '../../utils/permissions';
import Administrasi from './Administrasi';
import ProgressPenjualan from '../Management/ProgressPenjualan';

type TabId = 'administrasi' | 'progress-penjualan';

const TABS: { id: TabId; labelKey: string; resource: string; icon: LucideIcon }[] = [
  { id: 'administrasi', labelKey: 'customer:tabs.administrasi', resource: 'CUSTOMER', icon: Users },
  { id: 'progress-penjualan', labelKey: 'customer:tabs.progressPenjualan', resource: 'PROGRESS_PENJUALAN', icon: ClipboardList },
];

const AdministrasiProgress = () => {
  const { t } = useTranslation(['customer', 'common']);
  const { user } = useAuth();
  const [searchParams, setSearchParams] = useSearchParams();

  const availableTabs = useMemo(
    () => TABS.filter((tab) => canReadResource(user, tab.resource)),
    [user],
  );

  const canAdmin = canReadResource(user, 'CUSTOMER');
  const canProgressPenjualan = canReadResource(user, 'PROGRESS_PENJUALAN');

  const tabParam = searchParams.get('tab') as TabId | null;
  const fallbackTab: TabId = !canAdmin && canProgressPenjualan ? 'progress-penjualan' : 'administrasi';
  const activeTab: TabId =
    tabParam && availableTabs.some((tab) => tab.id === tabParam)
      ? tabParam
      : availableTabs.some((tab) => tab.id === fallbackTab)
        ? fallbackTab
        : (availableTabs[0]?.id ?? 'administrasi');

  const setActiveTab = (tab: TabId) => {
    setSearchParams((prev) => {
      if (tab === 'administrasi') prev.delete('tab');
      else prev.set('tab', tab);
      prev.delete('page');
      prev.delete('search');
      prev.delete('limit');
      prev.delete('orderBy');
      return prev;
    });
  };

  if (availableTabs.length === 0) {
    return (
      <div className="flex min-h-[60vh] flex-col items-center justify-center text-center">
        <div className="mb-4 flex h-20 w-20 items-center justify-center rounded-full border border-[#F2C0BC] bg-[#FCECEB]">
          <Ban size={40} className="text-[#B43C32]" />
        </div>
        <h2 className="mb-2 text-2xl font-bold tracking-tight text-[var(--lk-ink)]">
          {t('common:accessDenied.title')}
        </h2>
        <p className="max-w-md text-sm font-medium text-[var(--lk-ink-muted)]">
          {t('customer:tabs.noPermission')}
        </p>
      </div>
    );
  }

  const showTabs = availableTabs.length > 1;

  return (
    <div className="space-y-6">
      {showTabs && (
        <div
          className="flex gap-1 overflow-x-auto rounded-[14px] border bg-[var(--lk-surface)] p-2 hide-scrollbar"
          style={{ borderColor: 'var(--lk-border)' }}
        >
          {availableTabs.map((tab) => {
            const Icon = tab.icon;
            const isActive = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`flex cursor-pointer items-center gap-2 whitespace-nowrap border-b-2 px-5 py-3 text-sm font-semibold tracking-wide transition-colors ${
                  isActive
                    ? 'border-[var(--lk-primary)] text-[var(--lk-primary)]'
                    : 'border-transparent text-[var(--lk-ink-muted)] hover:text-[var(--lk-ink)]'
                }`}
              >
                <Icon size={16} strokeWidth={1.75} />
                {t(tab.labelKey)}
              </button>
            );
          })}
        </div>
      )}

      {activeTab === 'administrasi' && <Administrasi />}
      {activeTab === 'progress-penjualan' && <ProgressPenjualan />}
    </div>
  );
};

export default AdministrasiProgress;
