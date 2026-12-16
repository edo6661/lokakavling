import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import {
  Megaphone,
  ChevronDown,
  ChevronUp,
  Filter,
} from 'lucide-react';
import { useGetMarketingReport } from '../../hooks/queries/useMarketingReport';
import type { MarketingReportParams } from '../../services/report.service';
import { reportService } from '../../services/report.service';
import Select from '../../components/shared/Select';
import ReportPageLayout, { ReportSectionLabel } from '../../components/laporan/ReportPageLayout';
import ReportMetricCard from '../../components/laporan/ReportMetricCard';
import { PenjualanStatusChart, SalesTrendChart } from '../../components/dashboard/DashboardCharts';
import { useGetAgents } from '../../hooks/queries/useAgent';
import { useDefaultPerumahanId } from '../../hooks/useDefaultPerumahanId';
import { handleApiError } from '../../utils/errorHandler';
import { formatRupiah, formatDate } from '../../utils/formatters';
import { DashboardSkeleton } from '../../components/shared/Skeleton';
import QueryErrorState from '../../components/shared/QueryErrorState';
import { useToast } from '../../context/ToastContext';
import { useAuth } from '../../context/AuthContext';
import { DEFAULT_PERUMAHAN_NAME } from '../../constants/perumahan';

const LaporanMarketing = () => {
  const { t } = useTranslation(['laporan', 'common']);
  const toast = useToast();
  const navigate = useNavigate();

  const [filters, setFilters] = useState<MarketingReportParams>({});
  const [appliedFilters, setAppliedFilters] = useState<MarketingReportParams>({});
  const [isFilterOpen, setIsFilterOpen] = useState(true);
  const [isExporting, setIsExporting] = useState(false);
  const [activeTab, setActiveTab] = useState<'agent' | 'perusahaan' | 'fee'>('agent');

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
    data: report,
    isLoading,
    isFetching,
    isError,
    error,
    refetch,
  } = useGetMarketingReport(effectiveFilters, !!defaultPerumahanId);

  const { data: agents = [] } = useGetAgents();

  const agentOptions = useMemo(
    () => agents.map((a) => ({ value: String(a.id), label: a.nama })),
    [agents],
  );

  const salesTrend = useMemo(
    () =>
      (report?.penjualanBulanan ?? []).map((m) => ({
        label: m.bulanLabel,
        value: m.count,
      })),
    [report?.penjualanBulanan],
  );

  const handleExport = async () => {
    setIsExporting(true);
    try {
      await reportService.exportMarketingExcel(effectiveFilters);
    } catch (err: unknown) {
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
      title={t('laporan:marketing.title')}
      subtitle={t('laporan:marketing.subtitle')}
      icon={Megaphone}
      onExportExcel={handleExport}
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
                label={t('laporan:common.agent')}
                value={filters.agentId ? String(filters.agentId) : ''}
                onChange={(e) =>
                  setFilters((prev) => ({
                    ...prev,
                    agentId: e.target.value ? Number(e.target.value) : undefined,
                    perusahaanAgentId: undefined,
                  }))
                }
                options={[{ value: '', label: t('laporan:marketing.allAgents') }, ...agentOptions]}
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
                onClick={() => {
                  const next = { ...filters };
                  delete next.perusahaanAgentId;
                  setAppliedFilters(next);
                }}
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
          <ReportSectionLabel>{t('laporan:marketing.summarySection')}</ReportSectionLabel>
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3">
            <ReportMetricCard
              label={t('laporan:marketing.plotsSold')}
              value={`${summary.kavlingTerjual} / ${summary.totalKavling}`}
              hint={t('laporan:marketing.plotsSoldHint')}
            />
            <ReportMetricCard
              label={t('laporan:marketing.salesThisMonth')}
              value={t('laporan:eksekutif.unitCount', { count: summary.penjualanPeriode })}
              hint={t('laporan:marketing.salesThisMonthHint')}
              valueClassName="text-[#14332D]"
            />
            <ReportMetricCard
              label={t('laporan:marketing.activeAgents')}
              value={summary.totalAgentAktif}
              hint={t('laporan:marketing.activeAgentsHint')}
            />
            <ReportMetricCard
              label={t('laporan:marketing.filteredSales')}
              value={summary.jumlahPenjualan}
              hint={t('laporan:marketing.filteredSalesHint')}
            />
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mt-3">
            <ReportMetricCard
              compact
              label={t('laporan:marketing.feeBooking')}
              value={formatRupiah(summary.totalFeeBooking)}
              hint={t('laporan:marketing.feeBookingHint')}
            />
            <ReportMetricCard
              compact
              label={t('laporan:marketing.feeClosing')}
              value={formatRupiah(summary.totalFeeClosing)}
              hint={t('laporan:marketing.feeClosingHint')}
            />
            <ReportMetricCard
              compact
              label={t('laporan:marketing.feeMarketing')}
              value={formatRupiah(summary.totalFeeMarketing)}
              hint={t('laporan:marketing.feeMarketingHint')}
            />
            <ReportMetricCard
              compact
              tone="warning"
              label={t('laporan:marketing.unpaidFee')}
              value={formatRupiah(summary.feeBelumDibayar)}
              hint={t('laporan:marketing.unpaidFeeHint')}
              valueClassName="text-[#9E5810]"
            />
          </div>
        </section>
      )}

      {report && report.byStatus.length > 0 && (
        <section>
          <ReportSectionLabel>{t('laporan:marketing.pipelineSection')}</ReportSectionLabel>
          <PenjualanStatusChart data={report.byStatus} />
        </section>
      )}

      {salesTrend.length > 0 && (
        <section>
          <ReportSectionLabel>{t('laporan:marketing.salesTrendSection')}</ReportSectionLabel>
          <SalesTrendChart data={salesTrend} trendMonths={salesTrend.length} />
        </section>
      )}

      {report && (
        <section>
          <ReportSectionLabel>{t('laporan:marketing.performanceDetail')}</ReportSectionLabel>
          <div className="flex flex-wrap gap-2 mb-4 no-print">
            <button
              type="button"
              onClick={() => setActiveTab('agent')}
              className={`px-4 py-2 text-xs font-bold rounded-[10px] transition-colors cursor-pointer ${
                activeTab === 'agent'
                  ? 'bg-[#14332D] text-white'
                  : 'bg-[#EFECE5] text-[#52605C] hover:bg-[#E2DDD3]'
              }`}
            >
              {t('laporan:marketing.tabAgent', { count: report.byAgent.length })}
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('perusahaan')}
              className={`px-4 py-2 text-xs font-bold rounded-[10px] transition-colors cursor-pointer ${
                activeTab === 'perusahaan'
                  ? 'bg-[#14332D] text-white'
                  : 'bg-[#EFECE5] text-[#52605C] hover:bg-[#E2DDD3]'
              }`}
            >
              {t('laporan:marketing.tabCompany', { count: report.byPerusahaan.length })}
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('fee')}
              className={`px-4 py-2 text-xs font-bold rounded-[10px] transition-colors cursor-pointer ${
                activeTab === 'fee'
                  ? 'bg-[#14332D] text-white'
                  : 'bg-[#EFECE5] text-[#52605C] hover:bg-[#E2DDD3]'
              }`}
            >
              {t('laporan:marketing.tabFee', { count: report.feeItems.length })}
            </button>
          </div>

          <div className="bg-white rounded-[14px] border border-[#E2DDD3] overflow-x-auto">
            {activeTab === 'agent' && (
              report.byAgent.length === 0 ? (
                <p className="text-sm text-[#6E7B77] text-center py-8">{t('laporan:marketing.emptyAgent')}</p>
              ) : (
                <table className="w-full text-[13px] min-w-[700px]">
                  <thead>
                    <tr className="border-b border-[#E2DDD3] bg-[#EFECE5]/60">
                      <th className="text-left py-3 px-5 font-bold text-[#52605C] text-[11px] uppercase tracking-wider w-12">
                        #
                      </th>
                      <th className="text-left py-3 px-5 font-bold text-[#52605C] text-[11px] uppercase tracking-wider">
                        {t('laporan:common.agent')}
                      </th>
                      <th className="text-right py-3 px-5 font-bold text-[#52605C] text-[11px] uppercase tracking-wider">
                        {t('laporan:marketing.booked')}
                      </th>
                      <th className="text-right py-3 px-5 font-bold text-[#52605C] text-[11px] uppercase tracking-wider">
                        {t('laporan:marketing.inProgress')}
                      </th>
                      <th className="text-right py-3 px-5 font-bold text-[#52605C] text-[11px] uppercase tracking-wider">
                        {t('laporan:marketing.paidOff')}
                      </th>
                      <th className="text-right py-3 px-5 font-bold text-[#52605C] text-[11px] uppercase tracking-wider">
                        {t('laporan:marketing.conversion')}
                      </th>
                      <th className="text-right py-3 px-5 font-bold text-[#52605C] text-[11px] uppercase tracking-wider">
                        {t('laporan:marketing.totalFee')}
                      </th>
                      <th className="text-right py-3 px-5 font-bold text-[#52605C] text-[11px] uppercase tracking-wider">
                        {t('laporan:marketing.unpaid')}
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {report.byAgent.map((agent, idx) => (
                      <tr
                        key={agent.agentId}
                        className="border-b border-[#EFECE5] hover:bg-[#EFECE5]/40 cursor-pointer"
                        onClick={() => navigate('/marketing/fee-agent')}
                      >
                        <td className="py-3 px-5 font-bold text-[#6E7B77] tabular-nums">{idx + 1}</td>
                        <td className="py-3 px-5">
                          <p className="font-semibold text-[#16221F]">{agent.nama}</p>
                          {agent.perusahaanNama && (
                            <p className="text-[11px] text-[#6E7B77]">{agent.perusahaanNama}</p>
                          )}
                        </td>
                        <td className="py-3 px-5 text-right text-[#52605C] tabular-nums">{agent.booked}</td>
                        <td className="py-3 px-5 text-right text-[#23537D] tabular-nums">{agent.proses}</td>
                        <td className="py-3 px-5 text-right font-bold text-[#1B6B4F] tabular-nums">
                          {agent.lunas}
                        </td>
                        <td className="py-3 px-5 text-right text-[#52605C] tabular-nums">
                          {agent.konversiRate}%
                        </td>
                        <td className="py-3 px-5 text-right font-bold text-[#16221F] tabular-nums">
                          {formatRupiah(
                            agent.totalFeeBooking +
                              agent.totalFeeClosing +
                              agent.totalFeeMarketing,
                          )}
                        </td>
                        <td className="py-3 px-5 text-right text-[#9E5810] tabular-nums">
                          {formatRupiah(agent.feeBelumDibayar)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )
            )}

            {activeTab === 'perusahaan' && (
              report.byPerusahaan.length === 0 ? (
                <p className="text-sm text-[#6E7B77] text-center py-8">
                  {t('laporan:marketing.emptyCompany')}
                </p>
              ) : (
                <table className="w-full text-[13px] min-w-[600px]">
                  <thead>
                    <tr className="border-b border-[#E2DDD3] bg-[#EFECE5]/60">
                      <th className="text-left py-3 px-5 font-bold text-[#52605C] text-[11px] uppercase tracking-wider">
                        {t('laporan:marketing.company')}
                      </th>
                      <th className="text-right py-3 px-5 font-bold text-[#52605C] text-[11px] uppercase tracking-wider">
                        {t('laporan:common.agent')}
                      </th>
                      <th className="text-right py-3 px-5 font-bold text-[#52605C] text-[11px] uppercase tracking-wider">
                        {t('laporan:penjualan.closing')}
                      </th>
                      <th className="text-right py-3 px-5 font-bold text-[#52605C] text-[11px] uppercase tracking-wider">
                        {t('laporan:marketing.totalFee')}
                      </th>
                      <th className="text-right py-3 px-5 font-bold text-[#52605C] text-[11px] uppercase tracking-wider">
                        {t('laporan:marketing.paid')}
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {report.byPerusahaan.map((row) => (
                      <tr key={row.perusahaanAgentId} className="border-b border-[#EFECE5]">
                        <td className="py-3 px-5 font-semibold text-[#16221F]">{row.nama}</td>
                        <td className="py-3 px-5 text-right text-[#52605C] tabular-nums">{row.jumlahAgent}</td>
                        <td className="py-3 px-5 text-right font-bold text-[#14332D] tabular-nums">
                          {row.totalClosing}
                        </td>
                        <td className="py-3 px-5 text-right text-[#16221F] tabular-nums">
                          {formatRupiah(row.totalFee)}
                        </td>
                        <td className="py-3 px-5 text-right text-[#1B6B4F] font-semibold tabular-nums">
                          {formatRupiah(row.feeSudahDibayar)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )
            )}

            {activeTab === 'fee' && (
              report.feeItems.length === 0 ? (
                <p className="text-sm text-[#6E7B77] text-center py-8">{t('laporan:marketing.emptyFee')}</p>
              ) : (
                <table className="w-full text-[13px] min-w-[700px]">
                  <thead>
                    <tr className="border-b border-[#E2DDD3] bg-[#EFECE5]/60">
                      <th className="text-left py-3 px-5 font-bold text-[#52605C] text-[11px] uppercase tracking-wider">
                        {t('laporan:marketing.transaction')}
                      </th>
                      <th className="text-left py-3 px-5 font-bold text-[#52605C] text-[11px] uppercase tracking-wider">
                        {t('laporan:common.agent')}
                      </th>
                      <th className="text-right py-3 px-5 font-bold text-[#52605C] text-[11px] uppercase tracking-wider">
                        {t('laporan:penjualan.booking')}
                      </th>
                      <th className="text-right py-3 px-5 font-bold text-[#52605C] text-[11px] uppercase tracking-wider">
                        {t('laporan:penjualan.closing')}
                      </th>
                      <th className="text-right py-3 px-5 font-bold text-[#52605C] text-[11px] uppercase tracking-wider">
                        {t('laporan:marketing.marketingLabel')}
                      </th>
                      <th className="text-right py-3 px-5 font-bold text-[#52605C] text-[11px] uppercase tracking-wider">
                        {t('laporan:common.total')}
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {report.feeItems.map((row) => (
                      <tr
                        key={row.feeId}
                        className="border-b border-[#EFECE5] hover:bg-[#EFECE5]/40 cursor-pointer"
                        onClick={() => navigate('/marketing/fee-agent')}
                      >
                        <td className="py-3 px-5">
                          <p className="font-mono font-semibold text-[#16221F]">{row.noTransaksi}</p>
                          <p className="text-[11px] text-[#52605C]">{row.customerNama}</p>
                          <p className="text-[10px] text-[#6E7B77] tabular-nums">
                            {row.kavlingLabel} · {formatDate(row.tanggal)}
                          </p>
                        </td>
                        <td className="py-3 px-5 text-[#52605C]">{row.agentNama}</td>
                        <td className="py-3 px-5 text-right tabular-nums">
                          <span className={row.bookingSudahDibayar ? 'text-[#1B6B4F] font-semibold' : 'text-[#9E5810]'}>
                            {formatRupiah(row.bookingNominal)}
                          </span>
                        </td>
                        <td className="py-3 px-5 text-right tabular-nums">
                          <span className={row.closingSudahDibayar ? 'text-[#1B6B4F] font-semibold' : 'text-[#9E5810]'}>
                            {formatRupiah(row.closingNominal)}
                          </span>
                        </td>
                        <td className="py-3 px-5 text-right tabular-nums">
                          <span className={row.marketingSudahDibayar ? 'text-[#1B6B4F] font-semibold' : 'text-[#9E5810]'}>
                            {formatRupiah(row.marketingNominal)}
                          </span>
                        </td>
                        <td className="py-3 px-5 text-right font-bold text-[#16221F] tabular-nums">
                          {formatRupiah(row.totalFee)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )
            )}
          </div>
        </section>
      )}
    </ReportPageLayout>
  );
};

export default LaporanMarketing;
