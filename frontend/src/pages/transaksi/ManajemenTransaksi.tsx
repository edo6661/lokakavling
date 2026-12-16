import { useMemo } from 'react';
import { useSearchParams } from 'react-router-dom';
import { ShoppingCart, Receipt, TrendingUp, XCircle } from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { useAuth } from '../../context/AuthContext';
import { canReadResource } from '../../utils/permissions';

import Penjualan from '../Management/Penjualan';
import Tagihan from '../Customer/Tagihan';
import LaporanPemasukanPenjualan from '../Laporan/LaporanPemasukanPenjualan';

type TabId = 'penjualan' | 'tagihan' | 'laporan';

const TABS: { id: TabId; labelKey: string; icon: LucideIcon; resource: string }[] = [
  { id: 'penjualan', labelKey: 'management:transaksi.tabs.penjualan', icon: ShoppingCart, resource: 'PENJUALAN' },
  { id: 'tagihan', labelKey: 'management:transaksi.tabs.tagihan', icon: Receipt, resource: 'TAGIHAN' },
  { id: 'laporan', labelKey: 'management:transaksi.tabs.laporan', icon: TrendingUp, resource: 'LAPORAN' },
];

const ManajemenTransaksi = () => {
  const { t } = useTranslation(['management', 'common']);
  const { user } = useAuth();
  const [searchParams, setSearchParams] = useSearchParams();

  const availableTabs = useMemo(
    () => TABS.filter((tab) => canReadResource(user, tab.resource)),
    [user],
  );

  const tabParam = searchParams.get('tab') as TabId | null;
  const activeTab: TabId =
    tabParam && availableTabs.some((tab) => tab.id === tabParam)
      ? tabParam
      : (availableTabs[0]?.id ?? 'penjualan');

  const filterCustomerName = searchParams.get('filterCustomerName') || '';

  const handleTabChange = (tabId: TabId) => {
    setSearchParams((prev) => {
      prev.set('tab', tabId);
      return prev;
    });
  };

  const clearGlobalFilter = () => {
    setSearchParams((prev) => {
      prev.delete('filterCustomerName');
      prev.delete('filterKavling');
      return prev;
    });
  };

  const showTabs = availableTabs.length > 1;

  return (
    <div className="space-y-6">
      <div className="mx-auto max-w-[1600px] space-y-6">
        <div
          className="overflow-hidden rounded-[14px] border bg-[var(--lk-surface)]"
          style={{ borderColor: 'var(--lk-border)' }}
        >
          <div className="px-6 pt-5 pb-0">
            <h1 className="mb-3 text-[26px] font-bold tracking-[-0.025em] text-[var(--lk-ink)] leading-tight">
              {t('management:transaksi.title')}
            </h1>

            {filterCustomerName && (
              <div
                className="mb-4 inline-flex items-center gap-2 rounded-lg border px-3 py-1.5 text-xs font-semibold"
                style={{
                  backgroundColor: 'var(--lk-primary-soft)',
                  borderColor: 'var(--lk-border)',
                  color: 'var(--lk-primary)',
                }}
              >
                <span>
                  {t('management:transaksi.activeFilter')}{' '}
                  <strong>{filterCustomerName}</strong>
                </span>
                <button
                  type="button"
                  onClick={clearGlobalFilter}
                  className="rounded-md p-0.5 transition-colors hover:bg-black/5"
                  title={t('management:transaksi.clearFilter')}
                  aria-label={t('management:transaksi.clearFilter')}
                >
                  <XCircle size={14} />
                </button>
              </div>
            )}

            {showTabs && (
              <div
                className="flex items-center gap-6 overflow-x-auto border-b custom-scrollbar"
                style={{ borderColor: 'var(--lk-border)' }}
              >
                {availableTabs.map((tab) => {
                  const Icon = tab.icon;
                  const isActive = activeTab === tab.id;
                  return (
                    <button
                      type="button"
                      key={tab.id}
                      onClick={() => handleTabChange(tab.id)}
                      className={`flex items-center gap-2 whitespace-nowrap border-b-[2px] pb-3.5 text-sm font-semibold transition-colors ${
                        isActive
                          ? 'border-[var(--lk-primary)] text-[var(--lk-primary)]'
                          : 'border-transparent text-[var(--lk-ink-muted)] hover:border-[var(--lk-border-strong)] hover:text-[var(--lk-ink)]'
                      }`}
                    >
                      <Icon
                        size={16}
                        className={isActive ? 'text-[var(--lk-primary)]' : 'text-[var(--lk-ink-subtle)]'}
                      />
                      {t(tab.labelKey)}
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        </div>

        <div className="min-h-[60vh]">
          {activeTab === 'penjualan' && <Penjualan />}
          {activeTab === 'tagihan' && <Tagihan />}
          {activeTab === 'laporan' && <LaporanPemasukanPenjualan />}
        </div>
      </div>
    </div>
  );
};

export default ManajemenTransaksi;
