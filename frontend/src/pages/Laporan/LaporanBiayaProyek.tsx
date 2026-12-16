import { Fragment, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import {
  Receipt,
  ChevronDown,
  ChevronUp,
  Filter,
} from 'lucide-react';
import ReportPageLayout, { ReportSectionLabel } from '../../components/laporan/ReportPageLayout';
import ReportMetricCard from '../../components/laporan/ReportMetricCard';
import Select from '../../components/shared/Select';
import { useGetBiayaProyekReport } from '../../hooks/queries/useBiayaProyekReport';
import type { BiayaProyekReportParams } from '../../services/report.service';
import { useGetSpk } from '../../hooks/queries/useSpk';
import { useDefaultPerumahanId } from '../../hooks/useDefaultPerumahanId';
import { kavlingService } from '../../services/kavling.service';
import { handleApiError } from '../../utils/errorHandler';
import { formatRupiah, formatDate } from '../../utils/formatters';
import { SPK_PEMBAYARAN_JENIS_LABEL } from '../../utils/spkPembayaran';
import { DashboardSkeleton } from '../../components/shared/Skeleton';
import QueryErrorState from '../../components/shared/QueryErrorState';
import { useToast } from '../../context/ToastContext';
import { useAuth } from '../../context/AuthContext';
import { DEFAULT_PERUMAHAN_NAME } from '../../constants/perumahan';
import { useEnumLabel } from '../../utils/enumLabels';

function jenisLabel(jenis: string): string {
  return SPK_PEMBAYARAN_JENIS_LABEL[jenis as keyof typeof SPK_PEMBAYARAN_JENIS_LABEL] ?? jenis;
}

const LaporanBiayaProyek = () => {
  const { t } = useTranslation(['laporan', 'common']);
  const enumLabel = useEnumLabel();
  const toast = useToast();

  const [filters, setFilters] = useState<BiayaProyekReportParams>({
    pembayaranStatus: 'ALL',
  });
  const [appliedFilters, setAppliedFilters] = useState<BiayaProyekReportParams>({
    pembayaranStatus: 'ALL',
  });
  const [expandedSpk, setExpandedSpk] = useState<number | null>(null);
  const [isExporting, setIsExporting] = useState(false);
  const [isFilterOpen, setIsFilterOpen] = useState(true);

  const statusOptions = useMemo(
    () => [
      { value: 'ALL', label: t('laporan:biayaProyek.statusAllNonDraft') },
      { value: 'SUDAH_DIBAYAR', label: enumLabel('spkStatus', 'SUDAH_DIBAYAR') },
      { value: 'MENUNGGU_PEMBAYARAN', label: t('laporan:keuangan.statusWaitingPayment') },
      { value: 'MENUNGGU_PERSETUJUAN', label: enumLabel('spkStatus', 'MENUNGGU_PERSETUJUAN') },
      { value: 'MENUNGGU_APPROVAL_ADMIN', label: enumLabel('spkStatus', 'MENUNGGU_APPROVAL_ADMIN') },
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
    () =>
      defaultPerumahanId
        ? { ...appliedFilters, perumahanId: defaultPerumahanId }
        : appliedFilters,
    [appliedFilters, defaultPerumahanId],
  );

  const { data: spkList = [] } = useGetSpk({ limit: 500 });
  const {
    data: report,
    isLoading,
    isFetching,
    isError,
    error,
    refetch,
  } = useGetBiayaProyekReport(effectiveFilters, !!defaultPerumahanId);

  const spkOptions = useMemo(
    () =>
      spkList.map((s) => ({
        value: String(s.id),
        label: `${s.noSpk} — ${s.judulPekerjaan}`,
      })),
    [spkList],
  );

  const handleApplyFilter = () => {
    setAppliedFilters({ ...filters });
  };

  const handleExportPengeluaran = async () => {
    setIsExporting(true);
    try {
      await kavlingService.exportPengeluaranExcel({
        perumahanId: defaultPerumahanId,
        search: appliedFilters.blok ? appliedFilters.blok : undefined,
      });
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
      title={t('laporan:biayaProyek.title')}
      subtitle={t('laporan:biayaProyek.subtitle')}
      icon={Receipt}
      onExportExcel={handleExportPengeluaran}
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
                label="SPK"
                value={filters.spkId ? String(filters.spkId) : ''}
                onChange={(e) =>
                  setFilters((prev) => ({
                    ...prev,
                    spkId: e.target.value ? Number(e.target.value) : undefined,
                  }))
                }
                options={spkOptions}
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
              <Select
                label={t('laporan:keuangan.paymentStatus')}
                value={filters.pembayaranStatus ?? 'ALL'}
                onChange={(e) =>
                  setFilters((prev) => ({
                    ...prev,
                    pembayaranStatus: e.target.value as BiayaProyekReportParams['pembayaranStatus'],
                  }))
                }
                options={statusOptions}
              />
            </div>
            <div className="flex justify-end mt-4">
              <button
                type="button"
                onClick={handleApplyFilter}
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
          <ReportSectionLabel>{t('laporan:common.summary')}</ReportSectionLabel>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <ReportMetricCard
              label={t('laporan:biayaProyek.spkCount')}
              value={summary.jumlahSpk}
              hint={t('laporan:biayaProyek.spkCountHint')}
              valueClassName="text-[#16221F] text-2xl"
            />
            <ReportMetricCard
              label={t('laporan:biayaProyek.contractValue')}
              value={formatRupiah(summary.totalNilaiKontrak)}
              hint={t('laporan:biayaProyek.contractValueHint')}
              valueClassName="text-[#16221F] text-xl"
            />
            <ReportMetricCard
              label={t('laporan:keuangan.paid')}
              value={formatRupiah(summary.totalSudahDibayar)}
              hint={t('laporan:biayaProyek.paidHint')}
              valueClassName="text-[#1B6B4F] text-xl"
              tone="success"
            />
            <ReportMetricCard
              label={t('laporan:biayaProyek.remainingContract')}
              value={formatRupiah(summary.totalSisa)}
              hint={t('laporan:biayaProyek.remainingContractHint')}
              valueClassName="text-[#9E5810] text-xl"
              tone="warning"
            />
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3 mt-4">
            {Object.entries(summary.byJenis).map(([jenis, nominal]) => (
              <ReportMetricCard
                key={jenis}
                compact
                className="bg-white"
                label={jenisLabel(jenis)}
                value={formatRupiah(nominal)}
                hint={t('laporan:biayaProyek.byTypeHint')}
              />
            ))}
          </div>
        </section>
      )}

      {report && report.bySupplier.length > 0 && (
        <section>
          <ReportSectionLabel>{t('laporan:biayaProyek.kasbonBySupplier')}</ReportSectionLabel>
          <div className="bg-white rounded-[14px] border border-[#E2DDD3] overflow-hidden print-break-avoid">
            <table className="w-full text-[13px]">
              <thead>
                <tr className="border-b border-[#E2DDD3] bg-[#EFECE5]/60">
                  <th className="text-left py-3 px-5 font-bold text-[#52605C] text-[11px] uppercase tracking-wider">
                    {t('laporan:biayaProyek.supplier')}
                  </th>
                  <th className="text-right py-3 px-5 font-bold text-[#52605C] text-[11px] uppercase tracking-wider">
                    {t('laporan:biayaProyek.transactions')}
                  </th>
                  <th className="text-right py-3 px-5 font-bold text-[#52605C] text-[11px] uppercase tracking-wider">
                    {t('laporan:common.total')}
                  </th>
                </tr>
              </thead>
              <tbody>
                {report.bySupplier.map((row) => (
                  <tr key={row.namaSupplier} className="border-b border-[#EFECE5]">
                    <td className="py-3 px-5 font-semibold text-[#16221F]">{row.namaSupplier}</td>
                    <td className="py-3 px-5 text-right text-[#52605C] tabular-nums">{row.jumlahTransaksi}</td>
                    <td className="py-3 px-5 text-right font-bold text-[#14332D] tabular-nums">
                      {formatRupiah(row.totalNominal)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {report && report.byTukang.length > 0 && (
        <section>
          <ReportSectionLabel>{t('laporan:biayaProyek.wagesByWorker')}</ReportSectionLabel>
          <div className="bg-white rounded-[14px] border border-[#E2DDD3] overflow-hidden print-break-avoid">
            <table className="w-full text-[13px]">
              <thead>
                <tr className="border-b border-[#E2DDD3] bg-[#EFECE5]/60">
                  <th className="text-left py-3 px-5 font-bold text-[#52605C] text-[11px] uppercase tracking-wider">
                    {t('laporan:biayaProyek.name')}
                  </th>
                  <th className="text-left py-3 px-5 font-bold text-[#52605C] text-[11px] uppercase tracking-wider">
                    NIK
                  </th>
                  <th className="text-right py-3 px-5 font-bold text-[#52605C] text-[11px] uppercase tracking-wider">
                    {t('laporan:biayaProyek.transactions')}
                  </th>
                  <th className="text-right py-3 px-5 font-bold text-[#52605C] text-[11px] uppercase tracking-wider">
                    {t('laporan:biayaProyek.totalWage')}
                  </th>
                </tr>
              </thead>
              <tbody>
                {report.byTukang.map((row) => (
                  <tr key={`${row.nik}-${row.nama}`} className="border-b border-[#EFECE5]">
                    <td className="py-3 px-5 font-semibold text-[#16221F]">{row.nama}</td>
                    <td className="py-3 px-5 font-mono text-[#52605C]">{row.nik}</td>
                    <td className="py-3 px-5 text-right text-[#52605C] tabular-nums">{row.jumlahTransaksi}</td>
                    <td className="py-3 px-5 text-right font-bold text-[#1B6B4F] tabular-nums">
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
        <ReportSectionLabel>{t('laporan:biayaProyek.detailBySpk')}</ReportSectionLabel>
        <div className="bg-white rounded-[14px] border border-[#E2DDD3] overflow-x-auto">
          {!report || report.items.length === 0 ? (
            <p className="text-sm text-[#6E7B77] text-center py-8">
              {t('laporan:biayaProyek.emptySpk')}
            </p>
          ) : (
            <table className="w-full text-xs min-w-[960px]">
              <thead>
                <tr className="border-b border-[#E2DDD3] bg-[#EFECE5]/60">
                  <th className="w-8 py-2.5 px-3" />
                  <th className="text-left py-2.5 px-3 font-bold text-[#52605C] text-[10px] uppercase tracking-wider">
                    {t('laporan:biayaProyek.spkNo')}
                  </th>
                  <th className="text-left py-2.5 px-3 font-bold text-[#52605C] text-[10px] uppercase tracking-wider">
                    {t('laporan:biayaProyek.job')}
                  </th>
                  <th className="text-left py-2.5 px-3 font-bold text-[#52605C] text-[10px] uppercase tracking-wider">
                    Mandor
                  </th>
                  <th className="text-left py-2.5 px-3 font-bold text-[#52605C] text-[10px] uppercase tracking-wider">
                    {t('laporan:biayaProyek.unit')}
                  </th>
                  <th className="text-right py-2.5 px-3 font-bold text-[#52605C] text-[10px] uppercase tracking-wider">
                    {t('laporan:biayaProyek.contract')}
                  </th>
                  <th className="text-right py-2.5 px-3 font-bold text-[#52605C] text-[10px] uppercase tracking-wider">
                    {t('laporan:common.paid')}
                  </th>
                  <th className="text-right py-2.5 px-3 font-bold text-[#52605C] text-[10px] uppercase tracking-wider">
                    {t('laporan:biayaProyek.remaining')}
                  </th>
                  <th className="text-right py-2.5 px-3 font-bold text-[#52605C] text-[10px] uppercase tracking-wider">
                    Kasbon
                  </th>
                  <th className="text-right py-2.5 px-3 font-bold text-[#52605C] text-[10px] uppercase tracking-wider">
                    {t('laporan:biayaProyek.wage')}
                  </th>
                </tr>
              </thead>
              <tbody>
                {report.items.map((spk) => {
                  const isExpanded = expandedSpk === spk.spkId;
                  const unitsLabel = spk.kavlingUnits
                    .map((u) => `${u.blok}-${u.nomorUnit}`)
                    .join(', ');

                  return (
                    <Fragment key={spk.spkId}>
                      <tr
                        className="border-b border-[#EFECE5] hover:bg-[#EFECE5]/40 cursor-pointer"
                        onClick={() => setExpandedSpk(isExpanded ? null : spk.spkId)}
                      >
                        <td className="py-2.5 px-3 text-[#6E7B77]">
                          {isExpanded ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
                        </td>
                        <td className="py-2.5 px-3 font-mono font-semibold text-[#16221F] whitespace-nowrap">
                          {spk.noSpk}
                        </td>
                        <td className="py-2.5 px-3 text-[#52605C] max-w-[200px] truncate">
                          {spk.judulPekerjaan}
                        </td>
                        <td className="py-2.5 px-3 text-[#52605C]">{spk.mandor.username}</td>
                        <td className="py-2.5 px-3 text-[#52605C] max-w-[140px] truncate">
                          {unitsLabel || '—'}
                        </td>
                        <td className="py-2.5 px-3 text-right font-semibold text-[#16221F] tabular-nums">
                          {formatRupiah(spk.nilaiKontrak)}
                        </td>
                        <td className="py-2.5 px-3 text-right text-[#1B6B4F] font-semibold tabular-nums">
                          {formatRupiah(spk.nilaiSudahDibayarkan)}
                        </td>
                        <td className="py-2.5 px-3 text-right text-[#9E5810] font-semibold tabular-nums">
                          {formatRupiah(spk.sisaNilaiKontrak)}
                        </td>
                        <td className="py-2.5 px-3 text-right text-[#23537D] tabular-nums">
                          {formatRupiah(spk.totalKasbon)}
                        </td>
                        <td className="py-2.5 px-3 text-right text-[#52605C] tabular-nums">
                          {formatRupiah(spk.totalUpah)}
                        </td>
                      </tr>
                      {isExpanded && (
                        <tr key={`${spk.spkId}-detail`} className="bg-[#EFECE5]/30">
                          <td colSpan={10} className="py-3 px-4">
                            {spk.pembayaran.length === 0 ? (
                              <p className="text-[11px] text-[#6E7B77] py-1">
                                {t('laporan:biayaProyek.noPayments')}
                              </p>
                            ) : (
                              <table className="w-full text-[11px] border border-[#E2DDD3] rounded-[10px] overflow-hidden bg-white">
                                <thead>
                                  <tr className="bg-[#EFECE5]/60 text-[#52605C]">
                                    <th className="text-left py-1.5 px-3 font-semibold">
                                      {t('laporan:biayaProyek.type')}
                                    </th>
                                    <th className="text-left py-1.5 px-3 font-semibold">
                                      {t('laporan:common.status')}
                                    </th>
                                    <th className="text-left py-1.5 px-3 font-semibold">
                                      {t('laporan:modal.paidDate')}
                                    </th>
                                    <th className="text-right py-1.5 px-3 font-semibold">
                                      {t('laporan:common.amount')}
                                    </th>
                                    <th className="text-left py-1.5 px-3 font-semibold">
                                      {t('laporan:biayaProyek.breakdown')}
                                    </th>
                                  </tr>
                                </thead>
                                <tbody>
                                  {spk.pembayaran.map((p) => (
                                    <tr key={p.id} className="border-t border-[#EFECE5] align-top">
                                      <td className="py-1.5 px-3 font-semibold text-[#16221F]">
                                        {p.jenisLabel}
                                      </td>
                                      <td className="py-1.5 px-3 text-[#52605C]">
                                        {enumLabel('spkStatus', p.status)}
                                      </td>
                                      <td className="py-1.5 px-3 text-[#52605C] whitespace-nowrap tabular-nums">
                                        {p.tanggalPembayaran ? formatDate(p.tanggalPembayaran) : '—'}
                                      </td>
                                      <td className="py-1.5 px-3 text-right font-semibold tabular-nums">
                                        {formatRupiah(p.nominal)}
                                      </td>
                                      <td className="py-1.5 px-3 text-[#52605C]">
                                        {p.kasbonBaris.length > 0 &&
                                          p.kasbonBaris.map((b) => (
                                            <div key={b.id} className="leading-snug tabular-nums">
                                              {b.namaSupplier} · {formatRupiah(b.nominal)}
                                              {b.keterangan ? ` · ${b.keterangan}` : ''}
                                            </div>
                                          ))}
                                        {p.upahBaris.length > 0 &&
                                          p.upahBaris.map((b) => (
                                            <div key={b.id} className="leading-snug tabular-nums">
                                              {b.nama} ({b.nik}) ·{' '}
                                              {b.nominal > 0 ? formatRupiah(b.nominal) : '—'}
                                            </div>
                                          ))}
                                        {p.kasbonBaris.length === 0 && p.upahBaris.length === 0 && '—'}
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
    </ReportPageLayout>
  );
};

export default LaporanBiayaProyek;
