import { useEffect, useMemo, useState, type FormEvent, type KeyboardEvent } from 'react';
import { useTranslation } from 'react-i18next';
import {
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  Filter,
  Receipt,
  Search,
} from 'lucide-react';
import { useGetRekapPembayaranReport } from '../../hooks/queries/useRekapPembayaranReport';
import { reportService, type RekapPembayaranReportParams } from '../../services/report.service';
import Select from '../../components/shared/Select';
import ReportPageLayout, { ReportSectionLabel } from '../../components/laporan/ReportPageLayout';
import ReportMetricCard from '../../components/laporan/ReportMetricCard';
import RekapPembayaranCell from '../../components/laporan/RekapPembayaranCell';
import {
  REKAP_PEMBAYARAN_COLUMN_GROUPS,
  REKAP_PEMBAYARAN_DATA_COLUMNS,
} from '../../components/laporan/rekapPembayaranColumns';
import { formatRupiah } from '../../utils/formatters';
import { useDefaultPerumahanId } from '../../hooks/useDefaultPerumahanId';
import { DashboardSkeleton } from '../../components/shared/Skeleton';
import QueryErrorState from '../../components/shared/QueryErrorState';
import { useToast } from '../../context/ToastContext';
import { useAuth } from '../../context/AuthContext';
import { DEFAULT_PERUMAHAN_NAME } from '../../constants/perumahan';
import { handleApiError } from '../../utils/errorHandler';
import { useEnumLabel } from '../../utils/enumLabels';

const PAGE_SIZE_OPTIONS = [10, 25, 50, 100] as const;
const DEFAULT_PAGE_SIZE = 10;

const LaporanRekapPembayaran = () => {
  const { t } = useTranslation(['laporan', 'common']);
  const enumLabel = useEnumLabel();
  const toast = useToast();

  const [filters, setFilters] = useState<RekapPembayaranReportParams>({ status: 'ALL' });
  const [appliedFilters, setAppliedFilters] = useState<RekapPembayaranReportParams>({
    status: 'ALL',
  });
  const [isFilterOpen, setIsFilterOpen] = useState(true);
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(DEFAULT_PAGE_SIZE);
  const [searchInput, setSearchInput] = useState('');
  const [appliedSearch, setAppliedSearch] = useState('');
  const [isExporting, setIsExporting] = useState(false);

  const statusOptions = useMemo(
    () => [
      { value: 'ALL', label: t('laporan:penjualan.statusAllNonCancel') },
      { value: 'BOOKED', label: enumLabel('penjualanStatus', 'BOOKED') },
      { value: 'PROSES', label: enumLabel('penjualanStatus', 'PROSES') },
      { value: 'LUNAS', label: enumLabel('penjualanStatus', 'LUNAS') },
    ],
    [t, enumLabel],
  );

  const caraBayarOptions = useMemo(
    () => [
      { value: '', label: t('laporan:common.all') },
      { value: 'CASH_KERAS', label: enumLabel('metodeBayar', 'CASH_KERAS') },
      { value: 'CASH_BERTAHAP', label: enumLabel('metodeBayar', 'CASH_BERTAHAP') },
      { value: 'KPR', label: enumLabel('metodeBayar', 'KPR') },
    ],
    [t, enumLabel],
  );

  const {
    perumahanId: defaultPerumahanId,
    isLoading: loadingPerumahan,
  } = useDefaultPerumahanId();
  const { selectedPerumahan } = useAuth();
  const perumahanName = selectedPerumahan?.nama || DEFAULT_PERUMAHAN_NAME;

  const effectiveFilters = useMemo(
    () => ({
      ...(defaultPerumahanId
        ? { ...appliedFilters, perumahanId: defaultPerumahanId }
        : appliedFilters),
      ...(appliedSearch ? { search: appliedSearch } : {}),
      page,
      limit,
    }),
    [appliedFilters, defaultPerumahanId, appliedSearch, page, limit],
  );

  const {
    data: report,
    isLoading,
    isFetching,
    isError,
    error,
    refetch,
  } = useGetRekapPembayaranReport(effectiveFilters, !!defaultPerumahanId);

  const items = report?.items ?? [];
  const meta = report?.meta;
  const totalItems = meta?.totalItems ?? 0;
  const totalPages = meta?.totalPages ?? 1;
  const hasActiveSearch = appliedSearch.length > 0;
  const hasReportData = totalItems > 0 || hasActiveSearch;

  const pageNumbers = useMemo(() => {
    const delta = 1;
    const range: (number | string)[] = [];
    for (let i = Math.max(2, page - delta); i <= Math.min(totalPages - 1, page + delta); i++) {
      range.push(i);
    }
    if (page - delta > 2) range.unshift('...');
    if (page + delta < totalPages - 1) range.push('...');
    range.unshift(1);
    if (totalPages > 1) range.push(totalPages);
    return range;
  }, [page, totalPages]);

  useEffect(() => {
    if (page > totalPages) {
      setPage(totalPages);
    }
  }, [page, totalPages]);

  useEffect(() => {
    const timeoutId = setTimeout(() => {
      const nextSearch = searchInput.trim();
      setAppliedSearch((prev) => (prev === nextSearch ? prev : nextSearch));
    }, 500);
    return () => clearTimeout(timeoutId);
  }, [searchInput]);

  useEffect(() => {
    setPage(1);
  }, [appliedSearch]);

  const handlePageChange = (newPage: number) => {
    setPage(newPage);
  };

  const handlePageSizeChange = (newLimit: number) => {
    setLimit(newLimit);
    setPage(1);
  };

  const handleApplyFilters = () => {
    setAppliedFilters({ ...filters });
    setPage(1);
    setSearchInput('');
    setAppliedSearch('');
  };

  const handleFilterSubmit = (e: FormEvent) => {
    e.preventDefault();
    handleApplyFilters();
  };

  const handleSearchSubmit = () => {
    const nextSearch = searchInput.trim();
    setAppliedSearch(nextSearch);
  };

  const handleSearchKeyDown = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      handleSearchSubmit();
    }
  };

  const handleExportExcel = async () => {
    try {
      setIsExporting(true);
      await reportService.exportRekapPembayaranExcel(effectiveFilters);
    } catch (err) {
      toast.error(handleApiError(err).message || t('common:errors.unexpected'));
    } finally {
      setIsExporting(false);
    }
  };

  if (loadingPerumahan || (isLoading && !report)) {
    return (
      <div className="max-w-[1600px] mx-auto">
        <DashboardSkeleton />
      </div>
    );
  }

  if (isError) {
    return <QueryErrorState error={error} onRetry={() => refetch()} />;
  }

  const summary = report?.summary;

  return (
    <ReportPageLayout
      title={t('laporan:rekapPembayaran.title')}
      subtitle={t('laporan:rekapPembayaran.subtitle')}
      icon={Receipt}
      onExportExcel={handleExportExcel}
      isExporting={isExporting}
    >
      <section className="no-print">
        <button
          type="button"
          onClick={() => setIsFilterOpen((v) => !v)}
          className="flex items-center gap-2 text-xs font-bold text-[#52605C] hover:text-[#16221F] mb-3 cursor-pointer"
        >
          <Filter size={14} aria-hidden="true" />
          {t('laporan:common.filterReport')}
          {isFilterOpen ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
        </button>

        {isFilterOpen && (
          <form
            onSubmit={handleFilterSubmit}
            className="bg-white rounded-[14px] border border-[#E2DDD3] p-5 mb-4"
          >
            <p className="text-xs text-[#52605C] mb-3">
              {t('laporan:common.clusterLabel')}:{' '}
              <span className="font-bold text-[#16221F]">{perumahanName || '-'}</span>
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 items-end">
              <Select
                label={t('laporan:penjualan.salesStatus')}
                value={filters.status ?? 'ALL'}
                onChange={(e) =>
                  setFilters((prev) => ({ ...prev, status: e.target.value }))
                }
                options={statusOptions}
              />
              <Select
                label={t('laporan:common.paymentMethod')}
                value={filters.caraPembayaran ?? ''}
                onChange={(e) =>
                  setFilters((prev) => ({
                    ...prev,
                    caraPembayaran: e.target.value || undefined,
                  }))
                }
                options={caraBayarOptions}
              />
              <div>
                <label className="block text-[11px] font-bold text-[#52605C] uppercase tracking-wider mb-1.5">
                  {t('laporan:common.block')}
                </label>
                <input
                  type="text"
                  value={filters.blok ?? ''}
                  onChange={(e) =>
                    setFilters((prev) => ({
                      ...prev,
                      blok: e.target.value || undefined,
                    }))
                  }
                  placeholder={t('laporan:common.blockPlaceholder')}
                  className="w-full rounded-[10px] border border-[#C9C2B4] bg-white px-3 py-2 text-xs text-[#16221F] focus:outline-none focus:border-[#14332D]"
                />
              </div>
              <div>
                <button
                  type="submit"
                  disabled={isFetching}
                  className="w-full rounded-[10px] bg-[#14332D] text-white text-xs font-semibold py-2.5 hover:bg-[#1D473F] disabled:opacity-60 transition-colors cursor-pointer"
                >
                  {isFetching ? t('common:status.loading') : t('laporan:common.applyFilter')}
                </button>
              </div>
            </div>
          </form>
        )}
      </section>

      {summary && (
        <section>
          <ReportSectionLabel>{t('laporan:common.summary')}</ReportSectionLabel>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            <ReportMetricCard
              label={t('laporan:rekapPembayaran.salesCount')}
              value={String(summary.jumlahPenjualan)}
              hint={t('laporan:rekapPembayaran.salesCountHint')}
            />
            <ReportMetricCard
              label={t('laporan:rekapPembayaran.totalSellingPrice')}
              value={formatRupiah(summary.totalHargaJual)}
              valueClassName="text-[#16221F]"
            />
            <ReportMetricCard
              label={t('laporan:rekapPembayaran.totalDp')}
              value={formatRupiah(summary.totalDp)}
              valueClassName="text-[#23537D]"
            />
            <ReportMetricCard
              label={t('laporan:rekapPembayaran.totalRemaining')}
              value={formatRupiah(summary.totalSisaPembayaran)}
              hint={t('laporan:rekapPembayaran.totalRemainingHint')}
              valueClassName="text-[#9E5810]"
              tone="warning"
            />
            <ReportMetricCard
              label={t('laporan:rekapPembayaran.dpPaid')}
              value={formatRupiah(summary.totalDpTerbayar)}
              valueClassName="text-[#1B6B4F]"
              tone="success"
            />
            <ReportMetricCard
              label={t('laporan:rekapPembayaran.installmentPaid')}
              value={formatRupiah(summary.totalCicilanTerbayar)}
              valueClassName="text-[#1B6B4F]"
              tone="success"
            />
          </div>
        </section>
      )}

      <section>
        <ReportSectionLabel>{t('laporan:common.detailPerCustomer')}</ReportSectionLabel>
        <div className="bg-white rounded-[14px] border border-[#E2DDD3] overflow-hidden">
          {!report || !hasReportData ? (
            <p className="text-sm text-[#6E7B77] text-center py-8">
              {hasActiveSearch
                ? t('laporan:common.noSearchResults')
                : t('laporan:penjualan.emptyDetail')}
            </p>
          ) : (
            <>
              <div className="p-4 border-b border-[#E2DDD3] no-print">
                <div className="relative max-w-sm group">
                  <Search
                    size={16}
                    className="absolute left-3.5 top-1/2 -translate-y-1/2 text-[#6E7B77] group-focus-within:text-[#14332D] transition-colors"
                    aria-hidden="true"
                  />
                  <input
                    type="text"
                    value={searchInput}
                    onChange={(e) => setSearchInput(e.target.value)}
                    onKeyDown={handleSearchKeyDown}
                    placeholder={t('laporan:common.searchCustomerOrBlock')}
                    className="w-full pl-10 pr-4 py-2 bg-white border border-[#C9C2B4] rounded-[10px] text-xs focus:outline-none focus:border-[#14332D] transition-all text-[#16221F] placeholder:text-[#6E7B77]"
                  />
                </div>
              </div>

              {items.length === 0 ? (
                <p className="text-sm text-[#6E7B77] text-center py-8">
                  {t('laporan:common.noSearchResults')}
                </p>
              ) : (
                <div className="overflow-auto custom-scrollbar max-h-[65vh]">
                  <table className="w-full text-xs min-w-[2200px] border-collapse">
                    <thead className="sticky top-0 z-10 ring-1 ring-[#E2DDD3]">
                      <tr className="border-b border-[#E2DDD3]">
                        <th
                          rowSpan={2}
                          className="text-left py-3 px-4 font-bold text-[#52605C] text-[10px] uppercase tracking-wider bg-[#EFECE5]/95 border-r border-[#E2DDD3]"
                        >
                          {t('laporan:biayaProyek.name')}
                        </th>
                        <th
                          rowSpan={2}
                          className="text-left py-3 px-4 font-bold text-[#52605C] text-[10px] uppercase tracking-wider bg-[#EFECE5]/95 border-r border-[#E2DDD3]"
                        >
                          {t('laporan:common.plot')}
                        </th>
                        <th
                          rowSpan={2}
                          className="text-right py-3 px-4 font-bold text-[#52605C] text-[10px] uppercase tracking-wider bg-[#EFECE5]/95 border-r border-[#E2DDD3]"
                        >
                          {t('laporan:common.sellingPrice')}
                        </th>
                        {REKAP_PEMBAYARAN_COLUMN_GROUPS.map((group) => (
                          <th
                            key={group.key}
                            colSpan={group.columns.length}
                            className={`text-center py-2 px-3 font-bold text-[10px] uppercase tracking-wider border-r border-[#E2DDD3] ${group.headerClassName}`}
                          >
                            {group.label}
                          </th>
                        ))}
                      </tr>
                      <tr className="border-b border-[#E2DDD3] bg-[#EFECE5]/95">
                        {REKAP_PEMBAYARAN_COLUMN_GROUPS.map((group) =>
                          group.columns.map((col, colIdx) => (
                            <th
                              key={`${group.key}-${col.key}`}
                              className={`text-right py-2 px-3 font-bold text-[#52605C] text-[10px] uppercase tracking-wider min-w-[130px] ${group.headerClassName} ${
                                colIdx === group.columns.length - 1
                                  ? 'border-r border-[#E2DDD3]'
                                  : ''
                              }`}
                            >
                              {col.label}
                            </th>
                          )),
                        )}
                      </tr>
                    </thead>
                    <tbody>
                      {items.map((item) => (
                        <tr
                          key={item.penjualanId}
                          className="border-b border-[#EFECE5] hover:bg-[#EFECE5]/40 align-top"
                        >
                          <td className="py-3 px-4 font-semibold text-[#16221F] border-r border-[#EFECE5]">
                            {item.customerNama}
                          </td>
                          <td className="py-3 px-4 text-[#52605C] border-r border-[#EFECE5]">
                            <p className="font-medium">{item.kavlingLabel}</p>
                            <p className="text-[10px] text-[#6E7B77] mt-0.5">
                              {t('laporan:common.block')} {item.blok} · No. {item.nomorUnit}
                            </p>
                          </td>
                          <td className="py-3 px-4 text-right font-semibold text-[#16221F] border-r border-[#E2DDD3] tabular-nums">
                            {formatRupiah(item.hargaJual)}
                          </td>
                          {REKAP_PEMBAYARAN_DATA_COLUMNS.map((col) => {
                            const bucket = col.getValue(item);
                            const isGroupEnd =
                              REKAP_PEMBAYARAN_COLUMN_GROUPS.some(
                                (g) => g.columns[g.columns.length - 1]?.key === col.key,
                              );
                            return (
                              <td
                                key={col.key}
                                className={`py-3 px-3 ${isGroupEnd ? 'border-r border-[#E2DDD3]' : ''}`}
                              >
                                <RekapPembayaranCell
                                  utama={bucket.utama}
                                  terbayar={bucket.terbayar}
                                />
                              </td>
                            );
                          })}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}

              {totalItems > 0 && (
                <div className="flex flex-col sm:flex-row items-center justify-between gap-4 px-5 py-3 border-t border-[#E2DDD3] bg-white no-print">
                  <div className="flex flex-wrap items-center gap-4">
                    <span className="text-xs font-semibold text-[#52605C] tabular-nums">
                      {t('common:table.pageOf', { page, totalPages })}
                      <span className="text-[#6E7B77] font-normal">
                        {' '}
                        · {totalItems} {t('laporan:common.customer').toLowerCase()}
                      </span>
                    </span>
                    <label className="flex items-center gap-2 text-xs font-medium text-[#52605C]">
                      <span className="whitespace-nowrap">{t('common:table.rowsPerPage')}</span>
                      <select
                        value={limit}
                        onChange={(e) => handlePageSizeChange(Number(e.target.value))}
                        className="px-2.5 py-1.5 bg-white border border-[#C9C2B4] rounded-lg text-xs font-semibold text-[#16221F] focus:outline-none focus:border-[#14332D] cursor-pointer"
                        aria-label={t('common:table.rowsPerPage')}
                      >
                        {PAGE_SIZE_OPTIONS.map((size) => (
                          <option key={size} value={size}>
                            {size}
                          </option>
                        ))}
                      </select>
                    </label>
                  </div>
                  {totalPages > 1 && (
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => handlePageChange(page - 1)}
                        disabled={page === 1}
                        className="p-1.5 rounded-lg border border-[#C9C2B4] text-[#52605C] hover:bg-[#EFECE5] hover:text-[#16221F] disabled:opacity-50 disabled:cursor-not-allowed transition-colors cursor-pointer"
                        aria-label={t('common:actions.previous')}
                      >
                        <ChevronLeft size={16} />
                      </button>
                      {pageNumbers.map((num, idx) =>
                        num === '...' ? (
                          <span key={`ellipsis-${idx}`} className="px-2 text-[#6E7B77] font-bold">
                            ...
                          </span>
                        ) : (
                          <button
                            key={num}
                            type="button"
                            onClick={() => handlePageChange(num as number)}
                            className={`min-w-[32px] h-8 flex items-center justify-center rounded-lg text-xs font-semibold transition-all cursor-pointer tabular-nums ${
                              page === num
                                ? 'bg-[#14332D] text-white'
                                : 'text-[#52605C] hover:bg-[#EFECE5]'
                            }`}
                          >
                            {num}
                          </button>
                        ),
                      )}
                      <button
                        type="button"
                        onClick={() => handlePageChange(page + 1)}
                        disabled={page === totalPages}
                        className="p-1.5 rounded-lg border border-[#C9C2B4] text-[#52605C] hover:bg-[#EFECE5] hover:text-[#16221F] disabled:opacity-50 disabled:cursor-not-allowed transition-colors cursor-pointer"
                        aria-label={t('common:actions.next')}
                      >
                        <ChevronRight size={16} />
                      </button>
                    </div>
                  )}
                </div>
              )}
            </>
          )}
        </div>
      </section>
    </ReportPageLayout>
  );
};

export default LaporanRekapPembayaran;
