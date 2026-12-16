import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Wallet, ChevronDown, ChevronUp, Filter } from 'lucide-react';
import { useGetDashboardSummary, useGetDashboardDrilldown } from '../../hooks/queries/useDashboard';
import { useGetKeuanganReport } from '../../hooks/queries/useKeuanganReport';
import { reportService, type KeuanganReportParams } from '../../services/report.service';
import Select from '../../components/shared/Select';
import ReportPageLayout, { ReportSectionLabel } from '../../components/laporan/ReportPageLayout';
import ReportMetricCard from '../../components/laporan/ReportMetricCard';
import KeuanganArusKasChart from '../../components/laporan/KeuanganArusKasChart';
import DashboardDrilldownModal from '../../components/dashboard/DashboardDrilldownModal';
import {
  TagihanStatusChart,
  CollectionTrendChart,
  RevenueTrendChart,
} from '../../components/dashboard/DashboardCharts';
import { formatRupiah, formatDate } from '../../utils/formatters';
import { DashboardSkeleton } from '../../components/shared/Skeleton';
import QueryErrorState from '../../components/shared/QueryErrorState';
import { useToast } from '../../context/ToastContext';
import { handleApiError } from '../../utils/errorHandler';
import { useEnumLabel } from '../../utils/enumLabels';

const LaporanKeuangan = () => {
  const { t } = useTranslation(['laporan', 'common']);
  const enumLabel = useEnumLabel();
  const toast = useToast();
  const navigate = useNavigate();

  const [drilldownFilter, setDrilldownFilter] = useState<string | null>(null);
  const [filters, setFilters] = useState<KeuanganReportParams>({
    kategori: 'ALL',
    bsiCms: 'ALL',
    status: 'ALL',
  });
  const [appliedFilters, setAppliedFilters] = useState<KeuanganReportParams>({
    kategori: 'ALL',
    bsiCms: 'ALL',
    status: 'ALL',
  });
  const [isFilterOpen, setIsFilterOpen] = useState(true);
  const [activeTab, setActiveTab] = useState<'keluar' | 'masuk'>('keluar');
  const [isExporting, setIsExporting] = useState(false);

  const kategoriOptions = useMemo(
    () => [
      { value: 'ALL', label: t('laporan:common.all') },
      { value: 'MASUK', label: t('laporan:keuangan.catInflow') },
      { value: 'SPK', label: t('laporan:keuangan.catSpk') },
      { value: 'NOTARIS', label: t('laporan:keuangan.catNotaris') },
      { value: 'KPR', label: t('laporan:keuangan.catKpr') },
    ],
    [t],
  );

  const bsiOptions = useMemo(
    () => [
      { value: 'ALL', label: t('laporan:keuangan.bsiAll') },
      { value: 'SUDAH', label: t('laporan:keuangan.bsiReported') },
      { value: 'BELUM', label: t('laporan:keuangan.bsiUnreported') },
    ],
    [t],
  );

  const statusOptions = useMemo(
    () => [
      { value: 'ALL', label: t('laporan:keuangan.statusAll') },
      { value: 'SUDAH_DIBAYAR', label: enumLabel('spkStatus', 'SUDAH_DIBAYAR') },
      { value: 'MENUNGGU_PEMBAYARAN', label: t('laporan:keuangan.statusWaitingPayment') },
    ],
    [t, enumLabel],
  );

  const {
    data: dashboard,
    isLoading: loadingDashboard,
    isError: isDashboardError,
    error: dashboardError,
    refetch: refetchDashboard,
  } = useGetDashboardSummary();

  const {
    data: report,
    isLoading: loadingReport,
    isFetching,
    isError: isReportError,
    error: reportError,
    refetch: refetchReport,
  } = useGetKeuanganReport(appliedFilters);

  const { data: drilldownItems = [], isLoading: drilldownLoading } =
    useGetDashboardDrilldown(
      drilldownFilter ? 'tagihan' : null,
      drilldownFilter ?? undefined,
      undefined,
      drilldownFilter !== null,
    );

  const handleExportExcel = async () => {
    try {
      setIsExporting(true);
      await reportService.exportKeuanganExcel(appliedFilters);
    } catch (err) {
      toast.error(handleApiError(err).message || t('common:errors.unexpected'));
    } finally {
      setIsExporting(false);
    }
  };

  if ((loadingDashboard && !dashboard) || (loadingReport && !report)) {
    return (
      <div className="max-w-[1600px] mx-auto">
        <DashboardSkeleton />
      </div>
    );
  }

  if (isDashboardError || isReportError) {
    return (
      <QueryErrorState
        error={reportError || dashboardError}
        onRetry={() => {
          refetchDashboard();
          refetchReport();
        }}
      />
    );
  }

  const stats = dashboard?.stats;
  const tagihanByStatus = dashboard?.tagihanByStatus ?? [];
  const collectionTrend = dashboard?.collectionTrend ?? [];
  const revenueTrend = dashboard?.revenueTrend ?? [];
  const trendMonths = dashboard?.filters.trendMonths ?? 6;
  const summary = report?.summary;

  const showKeluar =
    appliedFilters.kategori !== 'MASUK' && (report?.pengeluaran.length ?? 0) > 0;
  const showMasuk =
    appliedFilters.kategori === 'ALL' ||
    appliedFilters.kategori === 'MASUK';

  return (
    <ReportPageLayout
      title={t('laporan:keuangan.title')}
      subtitle={t('laporan:keuangan.subtitle')}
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
          <div className="bg-white rounded-[14px] border border-[#E2DDD3] p-5 mb-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              <Select
                label={t('laporan:common.category')}
                value={filters.kategori ?? 'ALL'}
                onChange={(e) =>
                  setFilters((prev) => ({ ...prev, kategori: e.target.value }))
                }
                options={kategoriOptions}
              />
              <Select
                label={t('laporan:keuangan.paymentStatus')}
                value={filters.status ?? 'ALL'}
                onChange={(e) =>
                  setFilters((prev) => ({ ...prev, status: e.target.value }))
                }
                options={statusOptions}
              />
              <Select
                label="BSI CMS"
                value={filters.bsiCms ?? 'ALL'}
                onChange={(e) =>
                  setFilters((prev) => ({ ...prev, bsiCms: e.target.value }))
                }
                options={bsiOptions}
              />
              <div>
                <label className="block text-[11px] font-bold text-[#52605C] uppercase tracking-wider mb-1.5">
                  {t('laporan:common.startDate')}
                </label>
                <input
                  type="date"
                  value={filters.startDate ?? ''}
                  onChange={(e) =>
                    setFilters((prev) => ({
                      ...prev,
                      startDate: e.target.value || undefined,
                    }))
                  }
                  className="w-full px-3 py-2 text-xs border border-[#C9C2B4] rounded-[10px] bg-white text-[#16221F] focus:outline-none focus:border-[#14332D]"
                />
              </div>
              <div>
                <label className="block text-[11px] font-bold text-[#52605C] uppercase tracking-wider mb-1.5">
                  {t('laporan:common.endDate')}
                </label>
                <input
                  type="date"
                  value={filters.endDate ?? ''}
                  onChange={(e) =>
                    setFilters((prev) => ({
                      ...prev,
                      endDate: e.target.value || undefined,
                    }))
                  }
                  className="w-full px-3 py-2 text-xs border border-[#C9C2B4] rounded-[10px] bg-white text-[#16221F] focus:outline-none focus:border-[#14332D]"
                />
              </div>
            </div>
            <div className="flex justify-end mt-4">
              <button
                type="button"
                onClick={() => setAppliedFilters({ ...filters })}
                disabled={isFetching}
                className="px-5 py-2 text-xs font-semibold text-white bg-[#14332D] hover:bg-[#1D473F] disabled:opacity-60 rounded-[10px] transition-colors cursor-pointer"
              >
                {isFetching ? t('common:status.loading') : t('laporan:common.applyFilter')}
              </button>
            </div>
          </div>
        )}
      </section>

      {summary && (
        <section>
          <ReportSectionLabel>{t('laporan:keuangan.cashflowSummary')}</ReportSectionLabel>
          <p className="text-xs text-[#6E7B77] mb-3 -mt-1">
            {t('laporan:keuangan.cashflowSummaryNote')}
          </p>
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3">
            <ReportMetricCard
              label={t('laporan:keuangan.cashIn')}
              value={formatRupiah(summary.totalMasuk)}
              hint={t('laporan:keuangan.cashInHint')}
              valueClassName="text-[#1B6B4F]"
              tone="success"
            />
            <ReportMetricCard
              label={t('laporan:keuangan.cashOut')}
              value={formatRupiah(summary.totalKeluar)}
              hint={t('laporan:keuangan.cashOutHint')}
              valueClassName="text-[#9E5810]"
              tone="warning"
            />
            <ReportMetricCard
              label={t('laporan:keuangan.waitingPayment')}
              value={formatRupiah(summary.totalMenungguKeluar)}
              hint={t('laporan:keuangan.waitingPaymentHint')}
              valueClassName="text-[#23537D]"
            />
            <ReportMetricCard
              label={t('laporan:keuangan.netCashflow')}
              value={formatRupiah(summary.arusKasBersih)}
              hint={t('laporan:keuangan.netCashflowHint')}
              valueClassName={
                summary.arusKasBersih >= 0 ? 'text-[#1B6B4F]' : 'text-[#B43C32]'
              }
            />
          </div>

          <div className="mt-4 pt-4 border-t border-[#E2DDD3]">
            <p className="text-[11px] font-bold text-[#52605C] uppercase tracking-wider mb-3">
              {t('laporan:keuangan.outflowBreakdown')}
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
              <ReportMetricCard
                label="SPK"
                value={formatRupiah(summary.spkKeluar)}
                hint={t('laporan:keuangan.spkHint')}
                valueClassName="text-[#16221F] text-base sm:text-lg"
              />
              <ReportMetricCard
                label={t('laporan:keuangan.notaris')}
                value={formatRupiah(summary.notarisKeluar)}
                hint={t('laporan:keuangan.notarisHint')}
                valueClassName="text-[#16221F] text-base sm:text-lg"
              />
              <ReportMetricCard
                label="KPR"
                value={formatRupiah(summary.kprKeluar)}
                hint={t('laporan:keuangan.kprHint')}
                valueClassName="text-[#16221F] text-base sm:text-lg"
              />
              <ReportMetricCard
                tone="success"
                label={t('laporan:keuangan.bsiReportedLabel')}
                value={summary.bsiCmsSudahDilaporkan}
                hint={t('laporan:keuangan.bsiReportedHint')}
                valueClassName="text-[#1B6B4F]"
              />
              <ReportMetricCard
                tone="warning"
                label={t('laporan:keuangan.bsiUnreportedLabel')}
                value={summary.bsiCmsBelumDilaporkan}
                hint={t('laporan:keuangan.bsiUnreportedHint')}
                valueClassName="text-[#9E5810]"
              />
            </div>
          </div>
        </section>
      )}

      {report && report.arusKasBulanan.length > 0 && (
        <section>
          <ReportSectionLabel>{t('laporan:keuangan.monthlyCashflow')}</ReportSectionLabel>
          <p className="text-xs text-[#6E7B77] mb-3 -mt-1">
            {t('laporan:keuangan.monthlyCashflowNote')}
          </p>
          <KeuanganArusKasChart data={report.arusKasBulanan} />
        </section>
      )}

      {report && report.byKategori.length > 0 && (
        <section>
          <ReportSectionLabel>{t('laporan:keuangan.expenseByCategory')}</ReportSectionLabel>
          <div className="bg-white rounded-[14px] border border-[#E2DDD3] overflow-hidden print-break-avoid">
            <table className="w-full text-[13px]">
              <thead>
                <tr className="border-b border-[#E2DDD3] bg-[#EFECE5]/60">
                  <th className="text-left py-3 px-5 font-bold text-[#52605C] text-[11px] uppercase tracking-wider">
                    {t('laporan:common.category')}
                  </th>
                  <th className="text-right py-3 px-5 font-bold text-[#52605C] text-[11px] uppercase tracking-wider">
                    {t('laporan:keuangan.paid')}
                  </th>
                  <th className="text-right py-3 px-5 font-bold text-[#52605C] text-[11px] uppercase tracking-wider">
                    {t('laporan:keuangan.waiting')}
                  </th>
                  <th className="text-right py-3 px-5 font-bold text-[#52605C] text-[11px] uppercase tracking-wider">
                    {t('laporan:keuangan.bsiPending')}
                  </th>
                </tr>
              </thead>
              <tbody>
                {report.byKategori.map((row) => (
                  <tr key={row.kategori} className="border-b border-[#EFECE5]">
                    <td className="py-3 px-5 font-semibold text-[#16221F]">{row.label}</td>
                    <td className="py-3 px-5 text-right font-bold text-[#1B6B4F] tabular-nums">
                      {formatRupiah(row.sudahDibayar)}
                    </td>
                    <td className="py-3 px-5 text-right text-[#23537D] tabular-nums">
                      {formatRupiah(row.menungguPembayaran)}
                    </td>
                    <td className="py-3 px-5 text-right text-[#9E5810] tabular-nums">
                      {t('laporan:keuangan.itemCount', { count: row.bsiBelumDilaporkan })}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {stats && (
        <section>
          <ReportSectionLabel>{t('laporan:keuangan.dashboardCollection')}</ReportSectionLabel>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <ReportMetricCard
              label={t('laporan:keuangan.totalRevenue')}
              value={formatRupiah(stats.totalPendapatan)}
              hint={t('laporan:keuangan.totalRevenueHint')}
              valueClassName="text-[#1B6B4F] text-xl"
            />
            <ReportMetricCard
              label={t('laporan:keuangan.monthRevenue')}
              value={formatRupiah(stats.pendapatanBulanIni)}
              hint={t('laporan:keuangan.monthRevenueHint')}
              valueClassName="text-[#16221F] text-xl"
            />
            <ReportMetricCard
              label={t('laporan:keuangan.overdueInvoices')}
              value={formatRupiah(stats.tagihanJatuhTempo)}
              hint={t('laporan:keuangan.overdueInvoicesHint')}
              valueClassName="text-[#9E5810] text-xl"
            />
            <ReportMetricCard
              label={t('laporan:keuangan.waitingConfirm')}
              value={formatRupiah(stats.tagihanMenungguKonfirmasiNominal)}
              hint={t('laporan:keuangan.waitingConfirmHint')}
              valueClassName="text-[#23537D] text-xl"
            />
          </div>
        </section>
      )}

      <section>
        <ReportSectionLabel>{t('laporan:keuangan.collectionAnalysis')}</ReportSectionLabel>
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          <TagihanStatusChart
            data={tagihanByStatus}
            onSegmentClick={(status) => setDrilldownFilter(status)}
          />
          <CollectionTrendChart data={collectionTrend} />
        </div>
      </section>

      <section>
        <ReportSectionLabel>{t('laporan:keuangan.revenueTrend')}</ReportSectionLabel>
        <RevenueTrendChart data={revenueTrend} trendMonths={trendMonths} />
      </section>

      {report && (showKeluar || showMasuk) && (
        <section>
          <ReportSectionLabel>{t('laporan:keuangan.txDetail')}</ReportSectionLabel>
          <div className="flex gap-2 mb-4 no-print">
            {showKeluar && (
              <button
                type="button"
                onClick={() => setActiveTab('keluar')}
                className={`px-4 py-2 text-xs font-bold rounded-[10px] transition-colors cursor-pointer ${
                  activeTab === 'keluar'
                    ? 'bg-[#14332D] text-white'
                    : 'bg-[#EFECE5] text-[#52605C] hover:bg-[#E2DDD3]'
                }`}
              >
                {t('laporan:keuangan.tabOutflow', { count: report.pengeluaran.length })}
              </button>
            )}
            {showMasuk && (
              <button
                type="button"
                onClick={() => setActiveTab('masuk')}
                className={`px-4 py-2 text-xs font-bold rounded-[10px] transition-colors cursor-pointer ${
                  activeTab === 'masuk'
                    ? 'bg-[#14332D] text-white'
                    : 'bg-[#EFECE5] text-[#52605C] hover:bg-[#E2DDD3]'
                }`}
              >
                {t('laporan:keuangan.tabInflow', { count: report.pemasukan.length })}
              </button>
            )}
          </div>

          <div className="bg-white rounded-[14px] border border-[#E2DDD3] overflow-x-auto">
            {activeTab === 'keluar' && showKeluar ? (
              report.pengeluaran.length === 0 ? (
                <p className="text-sm text-[#6E7B77] text-center py-8">{t('laporan:keuangan.emptyOutflow')}</p>
              ) : (
                <table className="w-full text-[13px] min-w-[600px]">
                  <thead>
                    <tr className="border-b border-[#E2DDD3] bg-[#EFECE5]/60">
                      <th className="text-left py-3 px-5 font-bold text-[#52605C] text-[11px] uppercase tracking-wider">
                        {t('laporan:common.category')}
                      </th>
                      <th className="text-left py-3 px-5 font-bold text-[#52605C] text-[11px] uppercase tracking-wider">
                        {t('laporan:keuangan.reference')}
                      </th>
                      <th className="text-right py-3 px-5 font-bold text-[#52605C] text-[11px] uppercase tracking-wider">
                        {t('laporan:common.amount')}
                      </th>
                      <th className="text-right py-3 px-5 font-bold text-[#52605C] text-[11px] uppercase tracking-wider">
                        BSI CMS
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {report.pengeluaran.map((row) => (
                      <tr key={`${row.kategori}-${row.id}`} className="border-b border-[#EFECE5]">
                        <td className="py-3 px-5">
                          <p className="font-semibold text-[#16221F]">{row.jenisLabel}</p>
                          <p className="text-[11px] text-[#6E7B77]">{row.kategori}</p>
                        </td>
                        <td className="py-3 px-5">
                          <p className="text-[#16221F]">{row.referensi}</p>
                          <p className="text-[11px] text-[#6E7B77] truncate max-w-[240px]">
                            {row.sublabel}
                          </p>
                          {row.tanggalPembayaran && (
                            <p className="text-[10px] text-[#6E7B77] tabular-nums">
                              {formatDate(row.tanggalPembayaran)}
                            </p>
                          )}
                        </td>
                        <td className="py-3 px-5 text-right font-bold text-[#16221F] tabular-nums">
                          {formatRupiah(row.nominal)}
                        </td>
                        <td className="py-3 px-5 text-right">
                          {row.status === 'SUDAH_DIBAYAR' ? (
                            <span
                              className={`text-[10px] font-bold px-2.5 py-0.5 rounded-full ${
                                row.bsiCmsDilaporkan
                                  ? 'bg-[#E8F5EE] text-[#1B6B4F]'
                                  : 'bg-[#FEF4E6] text-[#9E5810]'
                              }`}
                            >
                              {row.bsiCmsDilaporkan ? t('laporan:keuangan.reported') : t('laporan:keuangan.unreported')}
                            </span>
                          ) : (
                            <span className="text-[10px] text-[#6E7B77]">
                              {enumLabel('spkStatus', row.status)}
                            </span>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )
            ) : report.pemasukan.length === 0 ? (
              <p className="text-sm text-[#6E7B77] text-center py-8">{t('laporan:keuangan.emptyInflow')}</p>
            ) : (
              <table className="w-full text-[13px] min-w-[600px]">
                <thead>
                  <tr className="border-b border-[#E2DDD3] bg-[#EFECE5]/60">
                    <th className="text-left py-3 px-5 font-bold text-[#52605C] text-[11px] uppercase tracking-wider">
                      {t('laporan:common.customer')}
                    </th>
                    <th className="text-left py-3 px-5 font-bold text-[#52605C] text-[11px] uppercase tracking-wider">
                      {t('laporan:keuangan.invoice')}
                    </th>
                    <th className="text-right py-3 px-5 font-bold text-[#52605C] text-[11px] uppercase tracking-wider">
                      {t('laporan:common.amount')}
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {report.pemasukan.map((row) => (
                    <tr
                      key={row.id}
                      className="border-b border-[#EFECE5] hover:bg-[#EFECE5]/40 cursor-pointer"
                      onClick={() => navigate('/customer/tagihan')}
                    >
                      <td className="py-3 px-5">
                        <p className="font-semibold text-[#16221F]">{row.customerNama}</p>
                        <p className="text-[11px] text-[#6E7B77]">{row.kavlingLabel}</p>
                      </td>
                      <td className="py-3 px-5 text-[#52605C]">
                        <span className="font-mono">{row.noTagihan}</span>
                        <span className="ml-2 text-[10px] text-[#6E7B77]">{row.tujuanLabel}</span>
                        <p className="text-[10px] text-[#6E7B77] tabular-nums">
                          {formatDate(row.tanggalLunas)}
                        </p>
                      </td>
                      <td className="py-3 px-5 text-right font-bold text-[#1B6B4F] tabular-nums">
                        {formatRupiah(row.nominal)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        </section>
      )}

      <DashboardDrilldownModal
        isOpen={drilldownFilter !== null}
        onClose={() => setDrilldownFilter(null)}
        title={t('laporan:keuangan.invoiceDetailTitle')}
        items={drilldownItems}
        isLoading={drilldownLoading}
        onItemClick={() => {
          navigate('/customer/tagihan');
          setDrilldownFilter(null);
        }}
      />
    </ReportPageLayout>
  );
};

export default LaporanKeuangan;
