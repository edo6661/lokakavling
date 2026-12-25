import { Fragment, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import {
  HardHat,
  ChevronDown,
  ChevronUp,
  Filter,
  CheckCircle2,
  AlertCircle,
  BarChart3,
} from 'lucide-react';
import PageSummaryCard from '../../components/shared/PageSummaryCard';
import Select from '../../components/shared/Select';
import ReportPageLayout, { ReportSectionLabel } from '../../components/laporan/ReportPageLayout';
import ReportMetricCard from '../../components/laporan/ReportMetricCard';
import { ProgressBreakdownChart } from '../../components/dashboard/DashboardCharts';
import { useGetProgressProyekReport } from '../../hooks/queries/useProgressProyekReport';
import { reportService, type ProgressProyekReportParams } from '../../services/report.service';
import { usePermission } from '../../hooks/usePermission';
import { useGetSpk } from '../../hooks/queries/useSpk';
import { useDefaultPerumahanId } from '../../hooks/useDefaultPerumahanId';
import { formatDate } from '../../utils/formatters';
import {
  groupByKategori,
  type PekerjaanInfraKategori,
} from '../../constants/pekerjaanInfra';
import { DashboardSkeleton } from '../../components/shared/Skeleton';
import QueryErrorState from '../../components/shared/QueryErrorState';
import { useToast } from '../../context/ToastContext';
import { useAuth } from '../../context/AuthContext';
import { DEFAULT_PERUMAHAN_NAME } from '../../constants/perumahan';
import { handleApiError } from '../../utils/errorHandler';

function progressToRange(progress: number): string {
  if (progress >= 100) return '100%';
  if (progress >= 75) return '75–99%';
  if (progress >= 50) return '50–74%';
  if (progress >= 25) return '25–49%';
  return '0–24%';
}

const LaporanProgressProyek = () => {
  const { t } = useTranslation(['laporan', 'common']);
  const toast = useToast();
  const navigate = useNavigate();

  const [filters, setFilters] = useState<ProgressProyekReportParams>({});
  const [appliedFilters, setAppliedFilters] = useState<ProgressProyekReportParams>({});
  const [expandedUnit, setExpandedUnit] = useState<number | null>(null);
  const [expandedInfraSpk, setExpandedInfraSpk] = useState<number | null>(null);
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

  const { canRead: canReadSpk } = usePermission('SPK');
  const { data: spkList = [] } = useGetSpk({ limit: 500 }, { enabled: canReadSpk });
  const {
    data: report,
    isLoading,
    isFetching,
    isError,
    error,
    refetch,
  } = useGetProgressProyekReport(effectiveFilters, !!defaultPerumahanId);

  const spkOptions = useMemo(
    () =>
      spkList.map((s) => ({
        value: String(s.id),
        label: `${s.noSpk} — ${s.judulPekerjaan}`,
      })),
    [spkList],
  );

  const progressBreakdown = useMemo(() => {
    if (!report?.items.length) return [];
    const order = ['0–24%', '25–49%', '50–74%', '75–99%', '100%'];
    const map = new Map<string, number>();
    for (const item of report.items) {
      const range = progressToRange(item.progress);
      map.set(range, (map.get(range) ?? 0) + 1);
    }
    return order
      .filter((r) => map.has(r))
      .map((range) => ({ range, count: map.get(range)! }));
  }, [report?.items]);

  const handleExportExcel = async () => {
    try {
      setIsExporting(true);
      await reportService.exportProgressProyekExcel(effectiveFilters);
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
      title={t('laporan:progressProyek.title')}
      subtitle={t('laporan:progressProyek.subtitle')}
      icon={HardHat}
      onExportExcel={handleExportExcel}
      isExporting={isExporting}
      actions={
        <button
          type="button"
          onClick={() => navigate('/proyek/progress')}
          className="px-3.5 py-2 text-xs font-semibold text-[#14332D] bg-[#E6EFEA] hover:bg-[#D5E6DD] rounded-[10px] transition-colors cursor-pointer"
        >
          {t('laporan:progressProyek.openFieldProgress')}
        </button>
      }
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
                label="SPK"
                value={filters.spkId ? String(filters.spkId) : ''}
                onChange={(e) =>
                  setFilters((prev) => ({
                    ...prev,
                    spkId: e.target.value ? Number(e.target.value) : undefined,
                    mandorId: undefined,
                  }))
                }
                options={[{ value: '', label: t('laporan:progressProyek.allSpk') }, ...spkOptions]}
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
                  {t('laporan:progressProyek.reportFrom')}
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
                  {t('laporan:progressProyek.reportTo')}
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
            <p className="text-[11px] text-[#6E7B77] mt-2">
              {t('laporan:progressProyek.dateFilterHint')}
            </p>
            <div className="flex justify-end mt-4">
              <button
                type="button"
                onClick={() => {
                  const next = { ...filters };
                  delete next.mandorId;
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
        <PageSummaryCard
          title={t('laporan:progressProyek.summaryTitle')}
          subtitle={t('laporan:progressProyek.summarySubtitle')}
          headerIcon={HardHat}
          columnsClassName="grid-cols-2 sm:grid-cols-3 lg:grid-cols-6"
          items={[
            {
              value: summary.totalUnit,
              label: t('laporan:progressProyek.totalUnits'),
              icon: BarChart3,
            },
            {
              value: `${summary.rataRataProgress}%`,
              label: t('laporan:progressProyek.average'),
              icon: HardHat,
            },
            {
              value: summary.unitSelesai,
              label: t('laporan:progressProyek.completed'),
              icon: CheckCircle2,
            },
            {
              value: summary.unitProses,
              label: t('laporan:progressProyek.inProgress'),
              icon: HardHat,
            },
            {
              value: summary.unitBelumMulai,
              label: t('laporan:progressProyek.notStarted'),
              icon: BarChart3,
            },
            {
              value: summary.unitTerlambat,
              label: t('laporan:progressProyek.late'),
              icon: AlertCircle,
            },
          ]}
        />
      )}

      {progressBreakdown.length > 0 && (
        <section>
          <ReportSectionLabel>{t('laporan:progressProyek.distribution')}</ReportSectionLabel>
          <ProgressBreakdownChart data={progressBreakdown} />
        </section>
      )}

      {report && report.byBlok.length > 0 && (
        <section>
          <ReportSectionLabel>{t('laporan:progressProyek.byBlock')}</ReportSectionLabel>
          <div className="bg-white rounded-[14px] border border-[#E2DDD3] overflow-hidden print-break-avoid">
            <table className="w-full text-[13px]">
              <thead>
                <tr className="border-b border-[#E2DDD3] bg-[#EFECE5]/60">
                  <th className="text-left py-3 px-5 font-bold text-[#52605C] text-[11px] uppercase tracking-wider">
                    {t('laporan:common.block')}
                  </th>
                  <th className="text-right py-3 px-5 font-bold text-[#52605C] text-[11px] uppercase tracking-wider">
                    {t('laporan:biayaProyek.unit')}
                  </th>
                  <th className="text-right py-3 px-5 font-bold text-[#52605C] text-[11px] uppercase tracking-wider">
                    {t('laporan:progressProyek.average')}
                  </th>
                  <th className="text-right py-3 px-5 font-bold text-[#52605C] text-[11px] uppercase tracking-wider">
                    {t('laporan:progressProyek.completed')}
                  </th>
                  <th className="text-right py-3 px-5 font-bold text-[#52605C] text-[11px] uppercase tracking-wider">
                    {t('laporan:progressProyek.inProgress')}
                  </th>
                  <th className="text-right py-3 px-5 font-bold text-[#52605C] text-[11px] uppercase tracking-wider">
                    {t('laporan:progressProyek.notStartedShort')}
                  </th>
                </tr>
              </thead>
              <tbody>
                {report.byBlok.map((row) => (
                  <tr key={row.blok} className="border-b border-[#EFECE5] hover:bg-[#EFECE5]/40">
                    <td className="py-3 px-5 font-bold text-[#16221F]">
                      {t('laporan:common.block')} {row.blok}
                    </td>
                    <td className="py-3 px-5 text-right text-[#52605C] tabular-nums">{row.totalUnit}</td>
                    <td className="py-3 px-5 text-right font-bold text-[#14332D] tabular-nums">
                      {row.rataRataProgress}%
                    </td>
                    <td className="py-3 px-5 text-right text-[#1B6B4F] font-semibold tabular-nums">{row.selesai}</td>
                    <td className="py-3 px-5 text-right text-[#23537D] tabular-nums">{row.proses}</td>
                    <td className="py-3 px-5 text-right text-[#6E7B77] tabular-nums">{row.belumMulai}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {report && report.bySpk.length > 0 && (
        <section>
          <ReportSectionLabel>{t('laporan:progressProyek.bySpk')}</ReportSectionLabel>
          <div className="bg-white rounded-[14px] border border-[#E2DDD3] overflow-hidden print-break-avoid">
            <table className="w-full text-[13px]">
              <thead>
                <tr className="border-b border-[#E2DDD3] bg-[#EFECE5]/60">
                  <th className="text-left py-3 px-5 font-bold text-[#52605C] text-[11px] uppercase tracking-wider">
                    SPK
                  </th>
                  <th className="text-left py-3 px-5 font-bold text-[#52605C] text-[11px] uppercase tracking-wider">
                    Mandor
                  </th>
                  <th className="text-right py-3 px-5 font-bold text-[#52605C] text-[11px] uppercase tracking-wider">
                    {t('laporan:biayaProyek.unit')}
                  </th>
                  <th className="text-right py-3 px-5 font-bold text-[#52605C] text-[11px] uppercase tracking-wider">
                    {t('laporan:progressProyek.average')}
                  </th>
                  <th className="text-right py-3 px-5 font-bold text-[#52605C] text-[11px] uppercase tracking-wider">
                    {t('laporan:progressProyek.completed')}
                  </th>
                  <th className="text-right py-3 px-5 font-bold text-[#52605C] text-[11px] uppercase tracking-wider">
                    {t('laporan:progressProyek.inProgress')}
                  </th>
                </tr>
              </thead>
              <tbody>
                {report.bySpk.map((row) => (
                  <tr key={row.spkId} className="border-b border-[#EFECE5] hover:bg-[#EFECE5]/40">
                    <td className="py-3 px-5">
                      <p className="font-mono font-bold text-[#16221F]">{row.noSpk}</p>
                      <p className="text-[11px] text-[#6E7B77] truncate max-w-[200px]">
                        {row.judulPekerjaan}
                      </p>
                    </td>
                    <td className="py-3 px-5 text-[#52605C]">{row.mandor.username}</td>
                    <td className="py-3 px-5 text-right text-[#52605C] tabular-nums">{row.totalUnit}</td>
                    <td className="py-3 px-5 text-right font-bold text-[#14332D] tabular-nums">
                      {row.rataRataProgress}%
                    </td>
                    <td className="py-3 px-5 text-right text-[#1B6B4F] font-semibold tabular-nums">{row.selesai}</td>
                    <td className="py-3 px-5 text-right text-[#23537D] tabular-nums">{row.proses}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}

      <section>
        <ReportSectionLabel>{t('laporan:progressProyek.detailByUnit')}</ReportSectionLabel>
        <div className="bg-white rounded-[14px] border border-[#E2DDD3] overflow-x-auto">
          {!report || report.items.length === 0 ? (
            <p className="text-sm text-[#6E7B77] text-center py-8">
              {t('laporan:progressProyek.emptyUnit')}
            </p>
          ) : (
            <table className="w-full text-xs min-w-[900px]">
              <thead>
                <tr className="border-b border-[#E2DDD3] bg-[#EFECE5]/60">
                  <th className="w-8 py-2.5 px-3" />
                  <th className="text-left py-2.5 px-3 font-bold text-[#52605C] text-[10px] uppercase tracking-wider">
                    {t('laporan:biayaProyek.unit')}
                  </th>
                  <th className="text-left py-2.5 px-3 font-bold text-[#52605C] text-[10px] uppercase tracking-wider">
                    {t('laporan:common.customer')}
                  </th>
                  <th className="text-left py-2.5 px-3 font-bold text-[#52605C] text-[10px] uppercase tracking-wider">
                    {t('laporan:common.clusterLabel')}
                  </th>
                  <th className="text-left py-2.5 px-3 font-bold text-[#52605C] text-[10px] uppercase tracking-wider">
                    SPK
                  </th>
                  <th className="text-left py-2.5 px-3 font-bold text-[#52605C] text-[10px] uppercase tracking-wider">
                    Mandor
                  </th>
                  <th className="text-left py-2.5 px-3 font-bold text-[#52605C] text-[10px] uppercase tracking-wider">
                    {t('laporan:progressProyek.lastStage')}
                  </th>
                  <th className="text-right py-2.5 px-3 font-bold text-[#52605C] text-[10px] uppercase tracking-wider">
                    Progress
                  </th>
                  <th className="text-right py-2.5 px-3 font-bold text-[#52605C] text-[10px] uppercase tracking-wider">
                    {t('laporan:progressProyek.stages')}
                  </th>
                </tr>
              </thead>
              <tbody>
                {report.items.map((unit) => {
                  const isExpanded = expandedUnit === unit.kavlingId;
                  const kavlingLabel = `${t('laporan:common.block')} ${unit.blok} No. ${unit.nomorUnit}`;

                  return (
                    <Fragment key={unit.kavlingId}>
                      <tr
                        className={`border-b border-[#EFECE5] hover:bg-[#EFECE5]/40 cursor-pointer ${
                          unit.isLate ? 'bg-[#FEF4E6]/40' : ''
                        }`}
                        onClick={() =>
                          setExpandedUnit(isExpanded ? null : unit.kavlingId)
                        }
                      >
                        <td className="py-2.5 px-3 text-[#6E7B77]">
                          {isExpanded ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
                        </td>
                        <td className="py-2.5 px-3 font-semibold text-[#16221F]">{kavlingLabel}</td>
                        <td className="py-2.5 px-3 text-[#52605C]">{unit.customerNama}</td>
                        <td className="py-2.5 px-3 text-[#52605C]">{unit.perumahanNama}</td>
                        <td className="py-2.5 px-3 font-mono text-[#52605C]">{unit.noSpk ?? '—'}</td>
                        <td className="py-2.5 px-3 text-[#52605C]">
                          {unit.mandor?.username ?? '—'}
                        </td>
                        <td className="py-2.5 px-3 text-[#52605C]">{unit.tahapTerakhir}</td>
                        <td
                          className={`py-2.5 px-3 text-right font-bold tabular-nums ${
                            unit.isLate ? 'text-[#9E5810]' : 'text-[#14332D]'
                          }`}
                        >
                          {unit.progress}%
                        </td>
                        <td className="py-2.5 px-3 text-right text-[#52605C] tabular-nums">
                          {unit.jumlahTahapan}
                        </td>
                      </tr>
                      {isExpanded && (
                        <tr key={`${unit.kavlingId}-detail`} className="bg-[#EFECE5]/30">
                          <td colSpan={9} className="py-3 px-4">
                            {unit.tahapan.length === 0 ? (
                              <p className="text-[11px] text-[#6E7B77] py-1">
                                {t('laporan:progressProyek.noStageReports')}
                              </p>
                            ) : (
                              <table className="w-full text-[11px] border border-[#E2DDD3] rounded-[10px] overflow-hidden bg-white">
                                <thead>
                                  <tr className="bg-[#EFECE5]/60 text-[#52605C]">
                                    <th className="text-left py-1.5 px-3 font-semibold">
                                      {t('laporan:progressProyek.stage')}
                                    </th>
                                    <th className="text-right py-1.5 px-3 font-semibold">%</th>
                                    <th className="text-left py-1.5 px-3 font-semibold">
                                      {t('laporan:common.date')}
                                    </th>
                                    <th className="text-left py-1.5 px-3 font-semibold">
                                      {t('laporan:progressProyek.reporter')}
                                    </th>
                                    <th className="text-left py-1.5 px-3 font-semibold">
                                      {t('laporan:progressProyek.description')}
                                    </th>
                                  </tr>
                                </thead>
                                <tbody>
                                  {unit.tahapan.map((stage) => (
                                    <tr key={stage.id} className="border-t border-[#EFECE5]">
                                      <td className="py-1.5 px-3 font-semibold text-[#16221F]">
                                        {stage.namaTahapan}
                                      </td>
                                      <td className="py-1.5 px-3 text-right text-[#14332D] font-semibold tabular-nums">
                                        {stage.persentase}%
                                      </td>
                                      <td className="py-1.5 px-3 text-[#52605C] whitespace-nowrap tabular-nums">
                                        {formatDate(stage.tanggal)}
                                      </td>
                                      <td className="py-1.5 px-3 text-[#52605C]">
                                        {stage.reportedBy ?? '—'}
                                      </td>
                                      <td className="py-1.5 px-3 text-[#52605C]">
                                        {stage.deskripsi ?? '—'}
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

      {report?.infraSummary && report.infraItems && report.infraItems.length > 0 && (
        <section>
          <ReportSectionLabel>{t('laporan:progressProyek.infraSection')}</ReportSectionLabel>
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3 mb-4">
            <ReportMetricCard
              label={t('laporan:progressProyek.totalInfraSpk')}
              value={report.infraSummary.totalSpk}
              hint={t('laporan:progressProyek.activeInfraSpk')}
              valueClassName="text-[#16221F] text-xl"
            />
            <ReportMetricCard
              label={t('laporan:progressProyek.average')}
              value={`${report.infraSummary.rataRataProgress}%`}
              hint={t('laporan:progressProyek.avgInfraHint')}
              valueClassName="text-[#14332D] text-xl"
            />
            <ReportMetricCard
              label={t('laporan:progressProyek.completed')}
              value={report.infraSummary.spkSelesai}
              hint="100%"
              valueClassName="text-[#1B6B4F] text-xl"
              tone="success"
            />
            <ReportMetricCard
              label={t('laporan:progressProyek.inProgress')}
              value={report.infraSummary.spkProses}
              valueClassName="text-[#23537D] text-xl"
            />
            <ReportMetricCard
              label={t('laporan:progressProyek.notStarted')}
              value={report.infraSummary.spkBelumMulai}
              valueClassName="text-[#6E7B77] text-xl"
            />
            <ReportMetricCard
              label={t('laporan:progressProyek.late')}
              value={report.infraSummary.spkTerlambat}
              valueClassName="text-[#9E5810] text-xl"
              tone="warning"
            />
          </div>

          <div className="bg-white rounded-[14px] border border-[#E2DDD3] overflow-x-auto">
            <table className="w-full text-[13px] min-w-[700px]">
              <thead>
                <tr className="border-b border-[#E2DDD3] bg-[#EFECE5]/60">
                  <th className="w-8" />
                  <th className="text-left py-2.5 px-3 font-bold text-[#52605C] text-[10px] uppercase tracking-wider">
                    SPK
                  </th>
                  <th className="text-left py-2.5 px-3 font-bold text-[#52605C] text-[10px] uppercase tracking-wider">
                    {t('laporan:progressProyek.zone')}
                  </th>
                  <th className="text-left py-2.5 px-3 font-bold text-[#52605C] text-[10px] uppercase tracking-wider">
                    Mandor
                  </th>
                  <th className="text-right py-2.5 px-3 font-bold text-[#52605C] text-[10px] uppercase tracking-wider">
                    {t('laporan:progressProyek.itemsDone')}
                  </th>
                  <th className="text-right py-2.5 px-3 font-bold text-[#52605C] text-[10px] uppercase tracking-wider">
                    Progress
                  </th>
                </tr>
              </thead>
              <tbody>
                {report.infraItems.map((item) => {
                  const isExpanded = expandedInfraSpk === item.spkId;
                  return (
                    <Fragment key={item.spkId}>
                      <tr
                        className={`border-b border-[#EFECE5] hover:bg-[#EFECE5]/40 cursor-pointer ${
                          item.isLate ? 'bg-[#FEF4E6]/40' : ''
                        }`}
                        onClick={() =>
                          setExpandedInfraSpk(isExpanded ? null : item.spkId)
                        }
                      >
                        <td className="py-2.5 px-3 text-[#6E7B77]">
                          {isExpanded ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
                        </td>
                        <td className="py-2.5 px-3">
                          <span className="font-mono font-semibold text-[#16221F] block">{item.noSpk}</span>
                          <span className="text-[11px] text-[#52605C]">{item.judulPekerjaan}</span>
                        </td>
                        <td className="py-2.5 px-3 text-[#52605C]">{item.zonaNama ?? '—'}</td>
                        <td className="py-2.5 px-3 text-[#52605C]">{item.mandor.username}</td>
                        <td className="py-2.5 px-3 text-right text-[#52605C] tabular-nums">
                          {item.pekerjaanSelesai}/{item.jumlahPekerjaan}
                        </td>
                        <td
                          className={`py-2.5 px-3 text-right font-bold tabular-nums ${
                            item.isLate ? 'text-[#9E5810]' : 'text-[#14332D]'
                          }`}
                        >
                          {item.progress}%
                        </td>
                      </tr>
                      {isExpanded && (
                        <tr className="bg-[#EFECE5]/30">
                          <td colSpan={6} className="py-3 px-4">
                            {item.tahapan.length === 0 ? (
                              <p className="text-[11px] text-[#6E7B77] py-1">
                                {t('laporan:progressProyek.noWorkReports')}
                              </p>
                            ) : (
                              <div className="space-y-3">
                                {groupByKategori(
                                  item.tahapan,
                                  (th) => (th.kategori as PekerjaanInfraKategori) ?? 'LAINNYA',
                                  (a, b) => a.namaTahapan.localeCompare(b.namaTahapan),
                                ).map((group) => (
                                  <div
                                    key={group.kategori}
                                    className="border border-[#E2DDD3] rounded-[10px] overflow-hidden bg-white"
                                  >
                                    <div className="px-3 py-1.5 bg-[#EFECE5]/60 border-b border-[#E2DDD3]">
                                      <p className="text-[10px] font-bold text-[#52605C] uppercase tracking-wider">
                                        {group.label}
                                      </p>
                                    </div>
                                    <table className="w-full text-[11px]">
                                      <thead>
                                        <tr className="bg-[#EFECE5]/30 text-[#52605C]">
                                          <th className="text-left py-1.5 px-3 font-semibold">
                                            {t('laporan:biayaProyek.job')}
                                          </th>
                                          <th className="text-right py-1.5 px-3 font-semibold">
                                            %
                                          </th>
                                          <th className="text-left py-1.5 px-3 font-semibold">
                                            {t('laporan:common.date')}
                                          </th>
                                          <th className="text-left py-1.5 px-3 font-semibold">
                                            {t('laporan:progressProyek.reporter')}
                                          </th>
                                        </tr>
                                      </thead>
                                      <tbody>
                                        {group.items.map((th) => (
                                          <tr key={th.id} className="border-t border-[#EFECE5]">
                                            <td className="py-1.5 px-3 font-semibold text-[#16221F]">
                                              {th.namaTahapan}
                                            </td>
                                            <td className="py-1.5 px-3 text-right text-[#14332D] font-semibold tabular-nums">
                                              {th.persentase}%
                                            </td>
                                            <td className="py-1.5 px-3 text-[#52605C] whitespace-nowrap tabular-nums">
                                              {formatDate(th.tanggal)}
                                            </td>
                                            <td className="py-1.5 px-3 text-[#52605C]">
                                              {th.reportedBy ?? '—'}
                                            </td>
                                          </tr>
                                        ))}
                                      </tbody>
                                    </table>
                                  </div>
                                ))}
                              </div>
                            )}
                          </td>
                        </tr>
                      )}
                    </Fragment>
                  );
                })}
              </tbody>
            </table>
          </div>
        </section>
      )}
    </ReportPageLayout>
  );
};

export default LaporanProgressProyek;
