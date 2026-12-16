import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import {
  CheckCircle2,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  Filter,
  Search,
  Wallet,
  XCircle,
} from 'lucide-react';
import { useGetPemasukanPenjualanReport } from '../../hooks/queries/usePemasukanPenjualanReport';
import {
  reportService,
  type PemasukanPenjualanReportItem,
  type PemasukanTerbayarDetail,
} from '../../services/report.service';
import Select from '../../components/shared/Select';
import ReportPageLayout, { ReportSectionLabel } from '../../components/laporan/ReportPageLayout';
import ReportMetricCard from '../../components/laporan/ReportMetricCard';
import {
  PemasukanNominalCell,
  PemasukanTerbayarTd,
} from '../../components/laporan/PemasukanPenjualanCell';
import PembayaranTerbayarModal from '../../components/laporan/PembayaranTerbayarModal';
import CustomerNameActionTd from '../../components/laporan/CustomerNameActionTd';
import { formatRupiah, formatTanpaDesimal } from '../../utils/formatters';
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

/** (nominal DP + nominal cicilan) − total bayar DP − total bayar cicilan */
function calcSisaPembayaran(item: PemasukanPenjualanReportItem): number {
  const totalWajib = item.dp.nominal + item.cicilan.nominal;
  const totalDibayar = item.dp.totalTerbayar + item.cicilan.totalTerbayar;
  return Math.max(0, totalWajib - totalDibayar);
}

function getRowSchemeClass(skema: string | null): string {
  if (skema === 'KPR') return 'bg-[#EAF2F8]/50 hover:bg-[#EAF2F8]';
  if (skema === 'Bertahap') return 'bg-[#FBF0E4]/60 hover:bg-[#FBF0E4]';
  return 'hover:bg-[#EFECE5]/40';
}

const LaporanPemasukanPenjualan = () => {
  const { t } = useTranslation(['laporan', 'common']);
  const enumLabel = useEnumLabel();
  const toast = useToast();

  const [searchParams, setSearchParams] = useSearchParams();
  const page = Number(searchParams.get('page')) || 1;
  const search = searchParams.get('search') || '';
  const limitParam = Number(searchParams.get('limit'));
  const limit = (PAGE_SIZE_OPTIONS as readonly number[]).includes(limitParam)
    ? limitParam
    : DEFAULT_PAGE_SIZE;
  const status = searchParams.get('status') || 'ALL';
  const caraPembayaran = searchParams.get('caraPembayaran') || '';
  const skemaPembayaranParam = searchParams.get('skemaPembayaran') || '';
  const skemaPembayaran: '' | 'Bertahap' | 'KPR' =
    skemaPembayaranParam === 'Bertahap' || skemaPembayaranParam === 'KPR'
      ? skemaPembayaranParam
      : '';
  const blok = searchParams.get('blok') || '';

  const [filterDraft, setFilterDraft] = useState({
    status,
    caraPembayaran,
    blok,
  });

  useEffect(() => {
    setFilterDraft({ status, caraPembayaran, blok });
  }, [status, caraPembayaran, blok]);

  const [isFilterOpen, setIsFilterOpen] = useState(true);
  const [isExporting, setIsExporting] = useState(false);
  const [modalTagihanList, setModalTagihanList] = useState<PemasukanTerbayarDetail[]>([]);
  const [modalContext, setModalContext] = useState<{
    customerNama: string;
    kavlingLabel: string;
    jenisPembayaran: string;
  } | null>(null);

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

  const skemaOptions = useMemo(
    () => [
      { value: '', label: t('laporan:pemasukanPenjualan.allSchemes') },
      { value: 'Bertahap', label: enumLabel('metodeBayar', 'CASH_BERTAHAP') },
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

  const queryParams = useMemo(
    () => ({
      ...(defaultPerumahanId ? { perumahanId: defaultPerumahanId } : {}),
      status,
      ...(caraPembayaran ? { caraPembayaran } : {}),
      ...(skemaPembayaran ? { skemaPembayaran } : {}),
      ...(blok ? { blok } : {}),
      ...(search ? { search } : {}),
      page,
      limit,
    }),
    [defaultPerumahanId, status, caraPembayaran, skemaPembayaran, blok, search, page, limit],
  );

  const {
    data: report,
    isLoading,
    isFetching,
    isError,
    error,
    refetch,
  } = useGetPemasukanPenjualanReport(queryParams, !!defaultPerumahanId);

  const items = report?.items ?? [];
  const meta = report?.meta;
  const totalItems = meta?.totalItems ?? 0;
  const totalPages = meta?.totalPages ?? 1;
  const currentPage = meta?.page ?? page;
  const hasActiveSearch = search.length > 0;
  const hasActiveSkemaFilter = skemaPembayaran.length > 0;
  const hasTableFilters = hasActiveSearch || hasActiveSkemaFilter;
  const hasReportData = totalItems > 0 || hasTableFilters;

  const pageNumbers = useMemo(() => {
    const delta = 1;
    const range: (number | string)[] = [];
    for (
      let i = Math.max(2, currentPage - delta);
      i <= Math.min(totalPages - 1, currentPage + delta);
      i++
    ) {
      range.push(i);
    }
    if (currentPage - delta > 2) range.unshift('...');
    if (currentPage + delta < totalPages - 1) range.push('...');
    range.unshift(1);
    if (totalPages > 1) range.push(totalPages);
    return range;
  }, [currentPage, totalPages]);

  const handlePageChange = (newPage: number) => {
    setSearchParams((prev) => {
      prev.set('page', String(newPage));
      return prev;
    });
  };

  const handlePageSizeChange = (newLimit: number) => {
    setSearchParams((prev) => {
      if (newLimit === DEFAULT_PAGE_SIZE) prev.delete('limit');
      else prev.set('limit', String(newLimit));
      prev.set('page', '1');
      return prev;
    });
  };

  const handleSearchChange = (newSearch: string) => {
    setSearchParams((prev) => {
      if (newSearch) prev.set('search', newSearch);
      else prev.delete('search');
      prev.set('page', '1');
      return prev;
    });
  };

  const handleSkemaPembayaranChange = (value: string) => {
    setSearchParams((prev) => {
      if (value === 'Bertahap' || value === 'KPR') prev.set('skemaPembayaran', value);
      else prev.delete('skemaPembayaran');
      prev.set('page', '1');
      return prev;
    });
  };

  const handleTerbayarTdOpen = (
    terbayar: PemasukanTerbayarDetail[],
    customerNama: string,
    kavlingLabel: string,
    jenisPembayaran: string,
  ) => {
    if (terbayar.length === 0) return;
    setModalTagihanList(terbayar);
    setModalContext({ customerNama, kavlingLabel, jenisPembayaran });
  };

  const handleCloseModal = () => {
    setModalTagihanList([]);
    setModalContext(null);
  };

  const handleFilterSubmit = (e: FormEvent) => {
    e.preventDefault();
    setSearchParams((prev) => {
      if (filterDraft.status && filterDraft.status !== 'ALL') {
        prev.set('status', filterDraft.status);
      } else {
        prev.delete('status');
      }
      if (filterDraft.caraPembayaran) {
        prev.set('caraPembayaran', filterDraft.caraPembayaran);
      } else {
        prev.delete('caraPembayaran');
      }
      if (filterDraft.blok.trim()) {
        prev.set('blok', filterDraft.blok.trim());
      } else {
        prev.delete('blok');
      }
      prev.delete('search');
      prev.set('page', '1');
      return prev;
    });
  };

  const handleExportExcel = async () => {
    try {
      setIsExporting(true);
      await reportService.exportPemasukanPenjualanExcel(queryParams);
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
  const dpSubColumns = [t('laporan:common.amount'), t('laporan:common.paid')];
  const cicilanSubColumns = [t('laporan:pemasukanPenjualan.installment'), t('laporan:common.paid')];

  return (
    <ReportPageLayout
      title={t('laporan:pemasukanPenjualan.title')}
      subtitle={t('laporan:pemasukanPenjualan.subtitle')}
      icon={Wallet}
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
                value={filterDraft.status}
                onChange={(e) =>
                  setFilterDraft((prev) => ({ ...prev, status: e.target.value }))
                }
                options={statusOptions}
              />
              <Select
                label={t('laporan:common.paymentMethod')}
                value={filterDraft.caraPembayaran}
                onChange={(e) =>
                  setFilterDraft((prev) => ({
                    ...prev,
                    caraPembayaran: e.target.value,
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
                  value={filterDraft.blok}
                  onChange={(e) =>
                    setFilterDraft((prev) => ({ ...prev, blok: e.target.value }))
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
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <ReportMetricCard
              label={t('laporan:rekapPembayaran.salesCount')}
              value={String(summary.jumlahPenjualan)}
              hint={t('laporan:rekapPembayaran.salesCountHint')}
            />
            <ReportMetricCard
              label={t('laporan:pemasukanPenjualan.bookingFeePaid')}
              value={formatRupiah(summary.totalBookingTerbayar)}
              hint={t('laporan:pemasukanPenjualan.ofAmount', {
                amount: formatRupiah(summary.totalBookingNominal),
              })}
              valueClassName="text-[#1B6B4F]"
              tone="success"
            />
            <ReportMetricCard
              label={t('laporan:rekapPembayaran.dpPaid')}
              value={formatRupiah(summary.totalDpTerbayar)}
              hint={t('laporan:pemasukanPenjualan.ofAmount', {
                amount: formatRupiah(summary.totalDpNominal),
              })}
              valueClassName="text-[#23537D]"
            />
            <ReportMetricCard
              label={t('laporan:pemasukanPenjualan.installmentPaid')}
              value={formatRupiah(summary.totalCicilanTerbayar)}
              hint={t('laporan:pemasukanPenjualan.ofAmount', {
                amount: formatRupiah(summary.totalCicilanNominal),
              })}
              valueClassName="text-[#14332D]"
            />
          </div>
        </section>
      )}

      <section>
        <ReportSectionLabel>{t('laporan:common.detailPerCustomer')}</ReportSectionLabel>
        <div className="bg-white rounded-[14px] border border-[#E2DDD3] overflow-hidden">
          {!report || !hasReportData ? (
            <p className="text-sm text-[#6E7B77] text-center py-8">
              {hasTableFilters
                ? t('laporan:common.noSearchResults')
                : t('laporan:penjualan.emptyDetail')}
            </p>
          ) : (
            <>
              <div className="p-4 border-b border-[#E2DDD3] no-print">
                <div className="flex flex-col sm:flex-row sm:items-center gap-3">
                  <div className="relative flex-1 sm:max-w-md group">
                    <Search
                      size={16}
                      className="absolute left-3.5 top-1/2 -translate-y-1/2 text-[#6E7B77] group-focus-within:text-[#14332D] transition-colors"
                      aria-hidden="true"
                    />
                    <input
                      type="text"
                      value={search}
                      onChange={(e) => handleSearchChange(e.target.value)}
                      placeholder={t('laporan:common.searchCustomerOrBlock')}
                      className="w-full pl-10 pr-4 py-2 bg-white border border-[#C9C2B4] rounded-[10px] text-xs focus:outline-none focus:border-[#14332D] transition-all text-[#16221F] placeholder:text-[#6E7B77]"
                    />
                  </div>
                  <div className="relative sm:w-52 shrink-0">
                    <label htmlFor="skema-pembayaran-filter" className="sr-only">
                      {t('laporan:pemasukanPenjualan.schemeFilter')}
                    </label>
                    <select
                      id="skema-pembayaran-filter"
                      value={skemaPembayaran}
                      onChange={(e) => handleSkemaPembayaranChange(e.target.value)}
                      className="w-full appearance-none px-4 py-2 pr-10 bg-white border border-[#C9C2B4] rounded-[10px] text-xs text-[#16221F] cursor-pointer focus:outline-none focus:border-[#14332D] transition-all"
                      aria-label={t('laporan:pemasukanPenjualan.schemeFilter')}
                    >
                      {skemaOptions.map((opt) => (
                        <option key={opt.value || 'all'} value={opt.value}>
                          {opt.label}
                        </option>
                      ))}
                    </select>
                    <ChevronDown
                      size={16}
                      className="absolute right-3.5 top-1/2 -translate-y-1/2 text-[#6E7B77] pointer-events-none"
                    />
                  </div>
                </div>
                <div className="flex flex-wrap items-center gap-x-5 gap-y-1.5 mt-2.5">
                  <p className="text-[11px] text-[#6E7B77]">
                    {t('laporan:pemasukanPenjualan.tableHint')}
                  </p>
                  <div className="flex flex-wrap items-center gap-4 text-[11px] text-[#52605C]">
                    <span className="inline-flex items-center gap-1.5 font-medium">
                      <span className="w-3 h-3 rounded-sm bg-[#EAF2F8] border border-[#BDD6EA] shrink-0" />
                      {t('laporan:pemasukanPenjualan.legendKpr')}
                    </span>
                    <span className="inline-flex items-center gap-1.5 font-medium">
                      <span className="w-3 h-3 rounded-sm bg-[#FBF0E4] border border-[#F3D4A8] shrink-0" />
                      {t('laporan:pemasukanPenjualan.legendInstallment')}
                    </span>
                  </div>
                </div>
              </div>

              {items.length === 0 ? (
                <p className="text-sm text-[#6E7B77] text-center py-8">
                  {t('laporan:common.noSearchResults')}
                </p>
              ) : (
                <div className="overflow-auto custom-scrollbar max-h-[65vh]">
                  <table className="w-full text-xs min-w-[900px] border-collapse">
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
                          {t('laporan:common.block')}
                        </th>
                        <th
                          rowSpan={2}
                          className="text-center py-3 px-3 font-bold text-[10px] uppercase tracking-wider bg-[#E8F5EE] text-[#1B6B4F] border-r border-[#E2DDD3] min-w-[72px]"
                        >
                          {t('laporan:penjualan.booking')}
                        </th>
                        <th
                          rowSpan={2}
                          className="text-right py-3 px-3 font-bold text-[#52605C] text-[10px] uppercase tracking-wider bg-[#EFECE5]/95 border-r border-[#E2DDD3] min-w-[100px]"
                        >
                          {t('laporan:common.sellingPrice')}
                        </th>
                        <th
                          colSpan={dpSubColumns.length}
                          className="text-center py-2 px-3 font-bold text-[10px] uppercase tracking-wider bg-[#EAF2F8] text-[#23537D] border-r border-[#E2DDD3]"
                        >
                          {t('laporan:common.dp')}
                        </th>
                        <th
                          colSpan={cicilanSubColumns.length}
                          className="text-center py-2 px-3 font-bold text-[10px] uppercase tracking-wider bg-[#FBF0E4] text-[#9E5810] border-r border-[#E2DDD3]"
                        >
                          {t('laporan:common.amount')}
                        </th>
                        <th
                          rowSpan={2}
                          className="text-right py-3 px-3 font-bold text-[10px] uppercase tracking-wider bg-[#FCECEB] text-[#B43C32] border-r border-[#E2DDD3] min-w-[100px]"
                        >
                          {t('laporan:biayaProyek.remaining')}
                        </th>
                      </tr>
                      <tr className="border-b border-[#E2DDD3] bg-[#EFECE5]/95">
                        {dpSubColumns.map((label, colIdx) => (
                          <th
                            key={`dp-${label}`}
                            className={`text-right py-2 px-3 font-bold text-[#52605C] text-[10px] uppercase tracking-wider min-w-[110px] bg-[#EAF2F8] ${
                              colIdx === dpSubColumns.length - 1
                                ? 'border-r border-[#E2DDD3]'
                                : ''
                            }`}
                          >
                            {label}
                          </th>
                        ))}
                        {cicilanSubColumns.map((label, colIdx) => (
                          <th
                            key={`cicilan-${label}`}
                            className={`text-right py-2 px-3 font-bold text-[#52605C] text-[10px] uppercase tracking-wider min-w-[110px] bg-[#FBF0E4] ${
                              colIdx === cicilanSubColumns.length - 1
                                ? 'border-r border-[#E2DDD3]'
                                : ''
                            }`}
                          >
                            {label}
                          </th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      {items.map((item) => {
                        const sisaPembayaran = calcSisaPembayaran(item);
                        return (
                          <tr
                            key={item.penjualanId}
                            className={`border-b border-[#EFECE5] align-top transition-colors ${getRowSchemeClass(item.cicilan.skemaPembayaran)}`}
                          >
                            <CustomerNameActionTd customerNama={item.customerNama} />
                            <td className="py-3 px-4 text-[#52605C] border-r border-[#E2DDD3]">
                              <p className="font-medium">{item.kavlingLabel}</p>
                            </td>

                            <td className="py-3 px-3 text-center border-r border-[#E2DDD3]">
                              {item.bookingLunas === null ? (
                                <span className="text-[#6E7B77] text-[11px]">-</span>
                              ) : item.bookingLunas ? (
                                <CheckCircle2
                                  size={18}
                                  className="inline text-[#1B6B4F]"
                                  aria-label={t('laporan:pemasukanPenjualan.bookingPaid')}
                                />
                              ) : (
                                <XCircle
                                  size={18}
                                  className="inline text-[#B43C32]"
                                  aria-label={t('laporan:pemasukanPenjualan.bookingUnpaid')}
                                />
                              )}
                            </td>

                            <td className="py-3 px-3 text-right font-semibold text-[#16221F] border-r border-[#E2DDD3] tabular-nums">
                              {formatTanpaDesimal(item.hargaJual)}
                            </td>

                            <td className="py-3 px-3 text-right border-r border-[#EFECE5]">
                              <PemasukanNominalCell nominal={item.dp.nominal} />
                            </td>
                            <PemasukanTerbayarTd
                              bucket={item.dp}
                              variant="dp"
                              className="border-r border-[#E2DDD3]"
                              onOpen={() =>
                                handleTerbayarTdOpen(
                                  item.dp.terbayar,
                                  item.customerNama,
                                  item.kavlingLabel,
                                  t('laporan:common.dp'),
                                )
                              }
                            />

                            <td className="py-3 px-3 text-right border-r border-[#EFECE5]">
                              {item.cicilan.skemaPembayaran ? (
                                <PemasukanNominalCell nominal={item.cicilan.nominal} />
                              ) : (
                                <span className="text-[#6E7B77] text-[11px]">-</span>
                              )}
                            </td>
                            {item.cicilan.skemaPembayaran ? (
                              <PemasukanTerbayarTd
                                bucket={item.cicilan}
                                variant={
                                  item.cicilan.skemaPembayaran === 'KPR' ? 'kpr' : 'bertahap'
                                }
                                className="border-r border-[#E2DDD3]"
                                onOpen={() =>
                                  handleTerbayarTdOpen(
                                    item.cicilan.terbayar,
                                    item.customerNama,
                                    item.kavlingLabel,
                                    `${t('laporan:pemasukanPenjualan.installment')} ${item.cicilan.skemaPembayaran}`,
                                  )
                                }
                              />
                            ) : (
                              <td className="py-3 px-3 border-r border-[#E2DDD3]">
                                <span className="text-right block text-[#6E7B77] text-[11px]">-</span>
                              </td>
                            )}
                            <td className="py-3 px-3 text-right border-r border-[#E2DDD3]">
                              <p
                                className={`font-bold tabular-nums ${
                                  sisaPembayaran > 0 ? 'text-[#B43C32]' : 'text-[#6E7B77]'
                                }`}
                              >
                                {formatTanpaDesimal(sisaPembayaran)}
                              </p>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}

              {totalItems > 0 && (
                <div className="flex flex-col sm:flex-row items-center justify-between gap-4 px-5 py-3 border-t border-[#E2DDD3] bg-white no-print">
                  <div className="flex flex-wrap items-center gap-4">
                    <span className="text-xs font-semibold text-[#52605C] tabular-nums">
                      {t('common:table.pageOf', { page: currentPage, totalPages })}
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
                        onClick={() => handlePageChange(currentPage - 1)}
                        disabled={currentPage === 1}
                        className="p-1.5 rounded-lg border border-[#C9C2B4] text-[#52605C] hover:bg-[#EFECE5] hover:text-[#16221F] disabled:opacity-50 disabled:cursor-not-allowed transition-colors cursor-pointer"
                        aria-label={t('common:actions.previous')}
                      >
                        <ChevronLeft size={16} />
                      </button>
                      {pageNumbers.map((num, idx) =>
                        num === '...' ? (
                          <span
                            key={`ellipsis-${idx}`}
                            className="px-2 text-[#6E7B77] font-bold"
                          >
                            ...
                          </span>
                        ) : (
                          <button
                            key={num}
                            type="button"
                            onClick={() => handlePageChange(num as number)}
                            className={`min-w-[32px] h-8 flex items-center justify-center rounded-lg text-xs font-semibold transition-all cursor-pointer tabular-nums ${
                              currentPage === num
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
                        onClick={() => handlePageChange(currentPage + 1)}
                        disabled={currentPage === totalPages}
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

      <PembayaranTerbayarModal
        isOpen={modalTagihanList.length > 0}
        onClose={handleCloseModal}
        details={modalTagihanList}
        customerNama={modalContext?.customerNama}
        kavlingLabel={modalContext?.kavlingLabel}
        jenisPembayaran={modalContext?.jenisPembayaran}
      />
    </ReportPageLayout>
  );
};

export default LaporanPemasukanPenjualan;
