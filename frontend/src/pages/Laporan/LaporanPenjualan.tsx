import { Fragment, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import {
  ShoppingCart,
  AlertTriangle,
  ChevronDown,
  ChevronUp,
  Filter,
} from 'lucide-react';
import { useGetDashboardSummary, useGetDashboardDrilldown } from '../../hooks/queries/useDashboard';
import type { DashboardDrilldownCategory } from '../../services/dashboard.service';
import { useGetPenjualanReport } from '../../hooks/queries/usePenjualanReport';
import { reportService, type PenjualanReportParams } from '../../services/report.service';
import Select from '../../components/shared/Select';
import ReportPageLayout, { ReportSectionLabel } from '../../components/laporan/ReportPageLayout';
import ReportMetricCard from '../../components/laporan/ReportMetricCard';
import BlokHeatmapTable from '../../components/laporan/BlokHeatmapTable';
import DashboardDrilldownModal from '../../components/dashboard/DashboardDrilldownModal';
import {
  PenjualanStatusChart,
  SalesTrendChart,
  CollectionTrendChart,
} from '../../components/dashboard/DashboardCharts';
import { formatRupiah, formatDate } from '../../utils/formatters';
import { useGetAgents } from '../../hooks/queries/useAgent';
import { useDefaultPerumahanId } from '../../hooks/useDefaultPerumahanId';
import { DashboardSkeleton } from '../../components/shared/Skeleton';
import QueryErrorState from '../../components/shared/QueryErrorState';
import { useToast } from '../../context/ToastContext';
import { useAuth } from '../../context/AuthContext';
import { DEFAULT_PERUMAHAN_NAME } from '../../constants/perumahan';
import { handleApiError } from '../../utils/errorHandler';
import { useEnumLabel } from '../../utils/enumLabels';

type DrilldownState = {
  category: DashboardDrilldownCategory;
  filter?: string;
  title: string;
};

const TAGIHAN_STATUS_STYLE: Record<string, string> = {
  LUNAS: 'bg-[#E8F5EE] text-[#1B6B4F]',
  BELUM_BAYAR: 'bg-[#FEF4E6] text-[#9E5810]',
  MENUNGGU_KONFIRMASI: 'bg-[#EAF2F8] text-[#23537D]',
  OVERDUE: 'bg-[#FCECEB] text-[#B43C32]',
};

function formatFeeStatusText(text: string): string {
  return text.replace(/Rp\s*(\d+)/gi, (_, digits: string) => formatRupiah(Number(digits)));
}

const LaporanPenjualan = () => {
  const { t } = useTranslation(['laporan', 'common']);
  const enumLabel = useEnumLabel();
  const toast = useToast();
  const navigate = useNavigate();

  const [drilldown, setDrilldown] = useState<DrilldownState | null>(null);
  const [filters, setFilters] = useState<PenjualanReportParams>({ status: 'ALL' });
  const [appliedFilters, setAppliedFilters] = useState<PenjualanReportParams>({
    status: 'ALL',
  });
  const [expandedPenjualan, setExpandedPenjualan] = useState<number | null>(null);
  const [isFilterOpen, setIsFilterOpen] = useState(true);
  const [isExporting, setIsExporting] = useState(false);

  const {
    perumahanId: defaultPerumahanId,
    isLoading: loadingPerumahan,
  } = useDefaultPerumahanId();
  const { selectedPerumahan } = useAuth();
  const perumahanName = selectedPerumahan?.nama || DEFAULT_PERUMAHAN_NAME;

  const effectiveFilters = useMemo(
    () =>
      defaultPerumahanId
        ? { ...appliedFilters, perumahanId: defaultPerumahanId }
        : appliedFilters,
    [appliedFilters, defaultPerumahanId],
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
  } = useGetPenjualanReport(effectiveFilters, !!defaultPerumahanId);

  const { data: agents = [] } = useGetAgents();

  const { data: drilldownItems = [], isLoading: drilldownLoading } =
    useGetDashboardDrilldown(
      drilldown?.category ?? null,
      drilldown?.filter,
      undefined,
      drilldown !== null,
    );

  const agentOptions = useMemo(
    () => agents.map((a) => ({ value: String(a.id), label: a.nama })),
    [agents],
  );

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
      { value: 'CASH_KERAS', label: enumLabel('metodeBayar', 'CASH_KERAS') },
      { value: 'CASH_BERTAHAP', label: enumLabel('metodeBayar', 'CASH_BERTAHAP') },
      { value: 'KPR', label: enumLabel('metodeBayar', 'KPR') },
    ],
    [enumLabel],
  );

  const openDrilldown = (
    category: DashboardDrilldownCategory,
    filter: string | undefined,
    title: string,
  ) => {
    setDrilldown({ category, filter, title });
  };

  const handleExportExcel = async () => {
    try {
      setIsExporting(true);
      await reportService.exportPenjualanExcel(effectiveFilters);
    } catch (err) {
      toast.error(handleApiError(err).message || t('common:errors.unexpected'));
    } finally {
      setIsExporting(false);
    }
  };

  if (
    loadingPerumahan ||
    (loadingDashboard && !dashboard) ||
    (loadingReport && !report)
  ) {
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

  const summary = report?.summary;
  const penjualanByStatus = dashboard?.penjualanByStatus ?? [];
  const blokHeatmap = dashboard?.blokHeatmap ?? [];
  const topAgents = dashboard?.topAgents ?? [];
  const collectionTrend = dashboard?.collectionTrend ?? [];
  const salesTrend = dashboard?.salesTrend ?? [];
  const documentAlerts = dashboard?.documentAlerts ?? [];
  const trendMonths = dashboard?.filters.trendMonths ?? 6;

  return (
    <ReportPageLayout
      title={t('laporan:penjualan.title')}
      subtitle={t('laporan:penjualan.subtitle')}
      icon={ShoppingCart}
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
            <p className="text-xs text-[#52605C] mb-3">
              {t('laporan:common.clusterLabel')}:{' '}
              <span className="font-bold text-[#16221F]">{perumahanName || '-'}</span>
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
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
              <Select
                label={t('laporan:common.agent')}
                value={filters.agentId ? String(filters.agentId) : ''}
                onChange={(e) =>
                  setFilters((prev) => ({
                    ...prev,
                    agentId: e.target.value ? Number(e.target.value) : undefined,
                  }))
                }
                options={agentOptions}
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
                  className="w-full px-3 py-2 text-xs border border-[#C9C2B4] rounded-[10px] bg-white text-[#16221F] focus:outline-none focus:border-[#14332D]"
                />
              </div>
              <div>
                <label className="block text-[11px] font-bold text-[#52605C] uppercase tracking-wider mb-1.5">
                  {t('laporan:penjualan.txFrom')}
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
                  {t('laporan:penjualan.txTo')}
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
          <ReportSectionLabel>{t('laporan:penjualan.collectionSummary')}</ReportSectionLabel>
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3">
            <ReportMetricCard
              label={t('laporan:penjualan.sales')}
              value={summary.jumlahPenjualan}
              subValue={formatRupiah(summary.totalNilaiPenjualan)}
              hint={t('laporan:penjualan.salesHint')}
              valueClassName="text-[#16221F] text-xl"
            />
            <ReportMetricCard
              label={t('laporan:penjualan.collected')}
              value={formatRupiah(summary.totalTerbayar)}
              subValue={t('laporan:penjualan.ofInvoices', { percent: summary.persentaseKoleksi })}
              hint={t('laporan:penjualan.collectedHint')}
              valueClassName="text-[#1B6B4F] text-xl"
              tone="success"
            />
            <ReportMetricCard
              label={t('laporan:penjualan.receivables')}
              value={formatRupiah(summary.totalPiutang)}
              hint={t('laporan:penjualan.receivablesHint')}
              valueClassName="text-[#9E5810] text-xl"
              tone="warning"
            />
            <ReportMetricCard
              label={t('laporan:penjualan.overdueConfirm')}
              value={`${summary.tagihanJatuhTempo} / ${summary.tagihanMenungguKonfirmasi}`}
              hint={t('laporan:penjualan.overdueConfirmHint')}
              valueClassName="text-[#9E5810]"
            />
          </div>
        </section>
      )}

      {report && report.aging.some((a) => a.jumlahTagihan > 0) && (
        <section>
          <ReportSectionLabel>{t('laporan:penjualan.agingSection')}</ReportSectionLabel>
          <div className="bg-white rounded-[14px] border border-[#E2DDD3] overflow-hidden print-break-avoid">
            <table className="w-full text-[13px]">
              <thead>
                <tr className="border-b border-[#E2DDD3] bg-[#EFECE5]/60">
                  <th className="text-left py-3 px-5 font-bold text-[#52605C] text-[11px] uppercase tracking-wider">
                    {t('laporan:common.category')}
                  </th>
                  <th className="text-right py-3 px-5 font-bold text-[#52605C] text-[11px] uppercase tracking-wider">
                    {t('laporan:penjualan.invoiceCount')}
                  </th>
                  <th className="text-right py-3 px-5 font-bold text-[#52605C] text-[11px] uppercase tracking-wider">
                    {t('laporan:common.totalAmount')}
                  </th>
                </tr>
              </thead>
              <tbody>
                {report.aging
                  .filter((row) => row.jumlahTagihan > 0)
                  .map((row) => (
                    <tr key={row.bucket} className="border-b border-[#EFECE5]">
                      <td className="py-3 px-5 font-semibold text-[#16221F]">{row.label}</td>
                      <td className="py-3 px-5 text-right text-[#52605C] tabular-nums">
                        {row.jumlahTagihan}
                      </td>
                      <td className="py-3 px-5 text-right font-bold text-[#9E5810] tabular-nums">
                        {formatRupiah(row.totalNominal)}
                      </td>
                    </tr>
                  ))}
              </tbody>
            </table>
          </div>
        </section>
      )}

      <section>
        <ReportSectionLabel>{t('laporan:penjualan.salesAnalysis')}</ReportSectionLabel>
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          <PenjualanStatusChart
            data={penjualanByStatus}
            onSegmentClick={(status, label) =>
              openDrilldown('penjualan', status, `${t('laporan:penjualan.sales')} — ${label}`)
            }
          />
          <SalesTrendChart data={salesTrend} trendMonths={trendMonths} />
        </div>
      </section>

      <section>
        <ReportSectionLabel>{t('laporan:penjualan.customerCollection')}</ReportSectionLabel>
        <CollectionTrendChart data={collectionTrend} />
      </section>

      {blokHeatmap.length > 0 && (
        <section>
          <ReportSectionLabel>{t('laporan:penjualan.salesByBlock')}</ReportSectionLabel>
          <div className="bg-white rounded-[14px] border border-[#E2DDD3] overflow-hidden print-break-avoid">
            <BlokHeatmapTable data={blokHeatmap} />
          </div>
        </section>
      )}

      {topAgents.length > 0 && (
        <section>
          <ReportSectionLabel>{t('laporan:penjualan.agentPerformance')}</ReportSectionLabel>
          <div className="bg-white rounded-[14px] border border-[#E2DDD3] overflow-hidden print-break-avoid">
            <table className="w-full text-[13px]">
              <thead>
                <tr className="border-b border-[#E2DDD3] bg-[#EFECE5]/60">
                  <th className="text-left py-3 px-5 font-bold text-[#52605C] text-[11px] uppercase tracking-wider">
                    {t('laporan:common.agent')}
                  </th>
                  <th className="text-right py-3 px-5 font-bold text-[#52605C] text-[11px] uppercase tracking-wider">
                    {t('laporan:penjualan.closing')}
                  </th>
                  <th className="text-right py-3 px-5 font-bold text-[#52605C] text-[11px] uppercase tracking-wider">
                    {t('laporan:penjualan.fee')}
                  </th>
                </tr>
              </thead>
              <tbody>
                {topAgents.map((agent) => (
                  <tr key={agent.name} className="border-b border-[#EFECE5]">
                    <td className="py-3 px-5 font-semibold text-[#16221F]">{agent.name}</td>
                    <td className="py-3 px-5 text-right font-bold text-[#14332D] tabular-nums">
                      {agent.closing}
                    </td>
                    <td className="py-3 px-5 text-right text-[#52605C] tabular-nums">
                      {formatFeeStatusText(agent.feeStatus)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}

      <section>
        <ReportSectionLabel>{t('laporan:penjualan.detailSection')}</ReportSectionLabel>
        <div className="bg-white rounded-[14px] border border-[#E2DDD3] overflow-x-auto">
          {!report || report.items.length === 0 ? (
            <p className="text-sm text-[#6E7B77] text-center py-8">
              {t('laporan:penjualan.emptyDetail')}
            </p>
          ) : (
            <table className="w-full text-xs min-w-[960px]">
              <thead>
                <tr className="border-b border-[#E2DDD3] bg-[#EFECE5]/60">
                  <th className="w-8 py-2.5 px-3" />
                  <th className="text-left py-2.5 px-3 font-bold text-[#52605C] text-[10px] uppercase tracking-wider">
                    {t('laporan:common.customer')}
                  </th>
                  <th className="text-left py-2.5 px-3 font-bold text-[#52605C] text-[10px] uppercase tracking-wider">
                    {t('laporan:common.plot')}
                  </th>
                  <th className="text-left py-2.5 px-3 font-bold text-[#52605C] text-[10px] uppercase tracking-wider">
                    {t('laporan:common.txNumber')}
                  </th>
                  <th className="text-left py-2.5 px-3 font-bold text-[#52605C] text-[10px] uppercase tracking-wider">
                    {t('laporan:common.date')}
                  </th>
                  <th className="text-left py-2.5 px-3 font-bold text-[#52605C] text-[10px] uppercase tracking-wider">
                    {t('laporan:common.status')}
                  </th>
                  <th className="text-left py-2.5 px-3 font-bold text-[#52605C] text-[10px] uppercase tracking-wider">
                    {t('laporan:common.agent')}
                  </th>
                  <th className="text-right py-2.5 px-3 font-bold text-[#52605C] text-[10px] uppercase tracking-wider">
                    {t('laporan:common.sellingPrice')}
                  </th>
                  <th className="text-right py-2.5 px-3 font-bold text-[#52605C] text-[10px] uppercase tracking-wider">
                    {t('laporan:common.paid')}
                  </th>
                  <th className="text-right py-2.5 px-3 font-bold text-[#52605C] text-[10px] uppercase tracking-wider">
                    {t('laporan:penjualan.receivables')}
                  </th>
                </tr>
              </thead>
              <tbody>
                {report.items.map((item) => {
                  const isExpanded = expandedPenjualan === item.penjualanId;

                  return (
                    <Fragment key={item.penjualanId}>
                      <tr
                        className="border-b border-[#EFECE5] hover:bg-[#EFECE5]/40 cursor-pointer"
                        onClick={() =>
                          setExpandedPenjualan(isExpanded ? null : item.penjualanId)
                        }
                      >
                        <td className="py-2.5 px-3 text-[#6E7B77]">
                          {isExpanded ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
                        </td>
                        <td className="py-2.5 px-3 font-semibold text-[#16221F]">
                          {item.customerNama}
                        </td>
                        <td className="py-2.5 px-3 text-[#52605C]">{item.kavlingLabel}</td>
                        <td className="py-2.5 px-3 font-mono text-[#52605C]">{item.noTransaksi}</td>
                        <td className="py-2.5 px-3 text-[#52605C] whitespace-nowrap tabular-nums">
                          {formatDate(item.tanggal)}
                        </td>
                        <td className="py-2.5 px-3 text-[#52605C]">
                          {enumLabel('penjualanStatus', item.status)}
                        </td>
                        <td className="py-2.5 px-3 text-[#52605C]">{item.agentNama ?? '—'}</td>
                        <td className="py-2.5 px-3 text-right font-semibold text-[#16221F] tabular-nums">
                          {formatRupiah(item.hargaJual)}
                        </td>
                        <td className="py-2.5 px-3 text-right text-[#1B6B4F] font-semibold tabular-nums">
                          {item.persentaseTerbayar}%
                        </td>
                        <td className="py-2.5 px-3 text-right text-[#9E5810] font-semibold tabular-nums">
                          {item.totalPiutang > 0 ? formatRupiah(item.totalPiutang) : '—'}
                        </td>
                      </tr>
                      {isExpanded && (
                        <tr key={`${item.penjualanId}-detail`} className="bg-[#EFECE5]/30">
                          <td colSpan={10} className="py-3 px-4">
                            <div className="flex flex-wrap gap-x-6 gap-y-1 mb-2 text-[11px] text-[#52605C]">
                              <span>
                                {t('laporan:penjualan.totalInvoices')}:{' '}
                                <strong className="text-[#16221F] tabular-nums">
                                  {formatRupiah(item.totalTagihan)}
                                </strong>
                              </span>
                              <span>
                                {t('laporan:common.paid')}:{' '}
                                <strong className="text-[#1B6B4F] tabular-nums">
                                  {formatRupiah(item.totalTerbayar)}
                                </strong>
                              </span>
                              <span>
                                {t('laporan:common.paymentMethod')}:{' '}
                                <strong className="text-[#16221F]">
                                  {enumLabel('metodeBayar', item.caraPembayaran, '—')}
                                </strong>
                              </span>
                            </div>
                            {item.tagihan.length === 0 ? (
                              <p className="text-[11px] text-[#6E7B77] py-1">
                                {t('laporan:penjualan.noInvoices')}
                              </p>
                            ) : (
                              <table className="w-full text-[11px] border border-[#E2DDD3] rounded-[10px] overflow-hidden bg-white">
                                <thead>
                                  <tr className="bg-[#EFECE5]/60 text-[#52605C]">
                                    <th className="text-left py-1.5 px-3 font-semibold">
                                      {t('laporan:penjualan.invoiceNo')}
                                    </th>
                                    <th className="text-left py-1.5 px-3 font-semibold">
                                      {t('laporan:penjualan.purpose')}
                                    </th>
                                    <th className="text-left py-1.5 px-3 font-semibold">
                                      {t('laporan:modal.dueDate')}
                                    </th>
                                    <th className="text-right py-1.5 px-3 font-semibold">
                                      {t('laporan:common.amount')}
                                    </th>
                                    <th className="text-right py-1.5 px-3 font-semibold">
                                      {t('laporan:common.status')}
                                    </th>
                                  </tr>
                                </thead>
                                <tbody>
                                  {item.tagihan.map((tag) => (
                                    <tr key={tag.id} className="border-t border-[#EFECE5]">
                                      <td className="py-1.5 px-3 font-mono text-[#16221F]">
                                        {tag.noTagihan}
                                      </td>
                                      <td className="py-1.5 px-3 text-[#52605C]">{tag.tujuanLabel}</td>
                                      <td className="py-1.5 px-3 text-[#52605C] tabular-nums">
                                        {formatDate(tag.jatuhTempo)}
                                        {tag.hariTerlambat > 0 && (
                                          <span className="ml-1 text-[#B43C32] font-semibold">
                                            (+{tag.hariTerlambat}d)
                                          </span>
                                        )}
                                      </td>
                                      <td className="py-1.5 px-3 text-right font-semibold tabular-nums">
                                        {formatRupiah(tag.nominal)}
                                      </td>
                                      <td className="py-1.5 px-3 text-right">
                                        <span
                                          className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                                            TAGIHAN_STATUS_STYLE[tag.status] ??
                                            'bg-[#EFECE5] text-[#4E5753]'
                                          }`}
                                        >
                                          {enumLabel('tagihanStatus', tag.status)}
                                        </span>
                                      </td>
                                    </tr>
                                  ))}
                                </tbody>
                              </table>
                            )}
                          </td>
                        </tr>
                      )}
                    </Fragment>
                  );
                })}
              </tbody>
            </table>
          )}
        </div>
      </section>

      {documentAlerts.length > 0 && (
        <section>
          <ReportSectionLabel>
            <span className="flex items-center gap-2">
              <AlertTriangle size={12} className="text-[#9E5810]" aria-hidden="true" />
              {t('laporan:penjualan.incompleteDocs')}
            </span>
          </ReportSectionLabel>
          <div className="bg-white rounded-[14px] border border-[#F3D4A8] overflow-hidden print-break-avoid">
            <table className="w-full text-[13px]">
              <thead>
                <tr className="border-b border-[#E2DDD3] bg-[#FEF4E6]">
                  <th className="text-left py-3 px-5 font-bold text-[#52605C] text-[11px] uppercase tracking-wider">
                    {t('laporan:common.customer')}
                  </th>
                  <th className="text-left py-3 px-5 font-bold text-[#52605C] text-[11px] uppercase tracking-wider">
                    {t('laporan:common.plot')}
                  </th>
                  <th className="text-left py-3 px-5 font-bold text-[#52605C] text-[11px] uppercase tracking-wider">
                    {t('laporan:penjualan.missingDocs')}
                  </th>
                </tr>
              </thead>
              <tbody>
                {documentAlerts.map((alertItem) => (
                  <tr key={`${alertItem.customer}-${alertItem.kavling}`} className="border-b border-[#EFECE5]">
                    <td className="py-3 px-5 font-medium text-[#16221F]">{alertItem.customer}</td>
                    <td className="py-3 px-5 text-[#52605C]">{alertItem.kavling}</td>
                    <td className="py-3 px-5 text-[#9E5810] font-medium">
                      {alertItem.missing.join(', ')}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}

      <DashboardDrilldownModal
        isOpen={drilldown !== null}
        onClose={() => setDrilldown(null)}
        title={drilldown?.title ?? t('laporan:common.detail')}
        items={drilldownItems}
        isLoading={drilldownLoading}
        onItemClick={() => {
          navigate('/management/penjualan');
          setDrilldown(null);
        }}
      />
    </ReportPageLayout>
  );
};

export default LaporanPenjualan;
