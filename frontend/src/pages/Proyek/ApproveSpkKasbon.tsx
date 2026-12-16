import { Fragment, useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import Modal from '../../components/shared/Modal';
import FilePreviewModal from '../../components/shared/FilePreviewModal';
import EmptyState from '../../components/shared/EmptyState';
import QueryErrorState from '../../components/shared/QueryErrorState';
import { TableSkeleton } from '../../components/shared/Skeleton';
import { formatDate, formatRupiah } from '../../utils/formatters';
import {
  CheckCircle2,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  Clock,
  FileText,
  Filter,
  Search,
  X,
  XCircle,
} from 'lucide-react';
import {
  useApproveSpkPembayaran,
  useGetSpkPembayaranList,
  useRejectSpkPembayaran,
} from '../../hooks/queries/useSpkPembayaran';
import { handleApiError } from '../../utils/errorHandler';
import {
  SPK_KASBON_TARGET_LABEL,
  SPK_PEMBAYARAN_JENIS_LABEL,
  buildSpkKasbonTargetLabel,
  buildSpkPembayaranJenisLabel,
  getJenisUiColor,
  type SpkPembayaranStatus,
} from '../../utils/spkPembayaran';
import KasbonGroupedTable from '../../components/proyek/KasbonGroupedTable';
import SpkPembayaranDokumenCell from '../../components/proyek/SpkPembayaranDokumenCell';
import SpkPembayaranDokumenPanel from '../../components/proyek/SpkPembayaranDokumenPanel';
import type { SpkPembayaranData } from '../../services/spkPembayaran.service';
import { useToast } from '../../context/ToastContext';
import { useConfirm } from '../../context/ConfirmContext';

type ApprovalStep = 'pengawas' | 'admin';

const STEP_STATUS: Record<ApprovalStep, SpkPembayaranStatus> = {
  pengawas: 'MENUNGGU_PERSETUJUAN',
  admin: 'MENUNGGU_APPROVAL_ADMIN',
};

interface SpkGroup {
  spkId: number;
  noSpk: string;
  judulPekerjaan: string;
  mandorUsername: string;
  nilaiKontrak: number;
  items: SpkPembayaranData[];
}

const thClass =
  'px-4 py-2.5 text-left text-[10px] font-bold text-[var(--lk-ink-muted)] uppercase tracking-wide bg-[var(--lk-surface-muted)] border-b border-[var(--lk-border)] whitespace-nowrap';
const tdClass =
  'px-4 py-3 text-sm text-[var(--lk-ink)] align-middle border-b border-[var(--lk-border)]/60';

const getItemLabel = (row: SpkPembayaranData) => {
  const targetLabel =
    row.mengurangiTermin && row.spk
      ? (buildSpkKasbonTargetLabel(row.spk as Parameters<typeof buildSpkKasbonTargetLabel>[0])[row.mengurangiTermin] ?? SPK_KASBON_TARGET_LABEL[row.mengurangiTermin])
      : row.mengurangiTermin
        ? SPK_KASBON_TARGET_LABEL[row.mengurangiTermin]
        : '';

  if (row.jenis === 'KASBON') {
    const target = targetLabel ? ` → ${targetLabel}` : '';
    const itemCount = row.kasbonBaris?.length ?? 0;
    if (itemCount > 0) return `Kasbon ${itemCount} item${target}`;
    return `${row.keterangan ?? 'Kasbon'}${target}`;
  }
  if (row.jenis === 'UPAH') {
    const target = targetLabel ? ` → ${targetLabel}` : '';
    const periode =
      row.tanggalDari && row.tanggalSampai
        ? ` · ${formatDate(row.tanggalDari)}–${formatDate(row.tanggalSampai)}`
        : '';
    const tukangCount = row.upahBaris?.length ?? 0;
    return `Upah ${tukangCount} tukang${periode}${target}`;
  }
  if (row.spk) {
    const labels = buildSpkPembayaranJenisLabel(row.spk as Parameters<typeof buildSpkPembayaranJenisLabel>[0]);
    if (labels[row.jenis]) return labels[row.jenis];
  }
  return SPK_PEMBAYARAN_JENIS_LABEL[row.jenis] || row.jenis;
};

export const ApproveSpkPembayaranReview = ({ step }: { step: ApprovalStep }) => {
  const { t } = useTranslation(['proyek', 'enums', 'common']);
  const toast = useToast();
  const confirm = useConfirm();
  const stepKey = step === 'pengawas' ? 'pengawas' : 'admin';
  const targetStatus = STEP_STATUS[step];
  const [searchParams, setSearchParams] = useSearchParams();
  const [isFilterExpanded, setIsFilterExpanded] = useState(true);
  const [expandedSpkIds, setExpandedSpkIds] = useState<Set<number>>(new Set());
  const [detailRow, setDetailRow] = useState<SpkPembayaranData | null>(null);
  const [rejectRow, setRejectRow] = useState<SpkPembayaranData | null>(null);
  const [catatanPenolakan, setCatatanPenolakan] = useState('');
  const [filePreview, setFilePreview] = useState<{ url: string; title: string } | null>(null);

  const page = Number(searchParams.get('page')) || 1;
  const search = searchParams.get('search') || '';
  const [searchInput, setSearchInput] = useState(search);
  const limit = 25;

  useEffect(() => {
    setSearchInput(search);
  }, [search]);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      if (searchInput.trim() !== search) {
        setSearchParams((prev) => {
          const next = new URLSearchParams(prev);
          if (searchInput.trim()) next.set('search', searchInput.trim());
          else next.delete('search');
          next.set('page', '1');
          return next;
        });
      }
    }, 350);
    return () => window.clearTimeout(timer);
  }, [searchInput, search, setSearchParams]);

  const { data: response, isLoading, isError, refetch } = useGetSpkPembayaranList({
    page,
    limit,
    search: search || undefined,
    status: targetStatus,
  });

  const approveMutation = useApproveSpkPembayaran();
  const rejectMutation = useRejectSpkPembayaran();

  const items = useMemo(
    () => (response?.items ?? []).filter((row) => row.status === targetStatus),
    [response?.items, targetStatus],
  );
  const meta = response?.meta;

  const spkGroups = useMemo((): SpkGroup[] => {
    const map = new Map<number, SpkGroup>();
    for (const row of items) {
      const existing = map.get(row.spkId);
      if (existing) {
        existing.items.push(row);
      } else {
        map.set(row.spkId, {
          spkId: row.spkId,
          noSpk: row.spk?.noSpk ?? `#${row.spkId}`,
          judulPekerjaan: row.spk?.judulPekerjaan ?? '-',
          mandorUsername: row.spk?.mandor?.username ?? '-',
          nilaiKontrak: row.spk?.nilaiKontrak ?? 0,
          items: [row],
        });
      }
    }
    return Array.from(map.values()).sort((a, b) => a.noSpk.localeCompare(b.noSpk));
  }, [items]);

  const toggleExpand = (spkId: number) => {
    setExpandedSpkIds((prev) => {
      const next = new Set(prev);
      if (next.has(spkId)) next.delete(spkId);
      else next.add(spkId);
      return next;
    });
  };

  const handleSearchChange = (newSearch: string) => {
    const trimmed = newSearch.trim();
    setSearchInput(trimmed);
    setSearchParams((prev) => {
      const next = new URLSearchParams(prev);
      if (trimmed) next.set('search', trimmed);
      else next.delete('search');
      next.set('page', '1');
      return next;
    });
  };

  const handlePageChange = (newPage: number) => {
    setSearchParams((prev) => {
      const next = new URLSearchParams(prev);
      next.set('page', String(newPage));
      return next;
    });
  };

  const handleApprove = async (row: SpkPembayaranData) => {
    const confirmed = await confirm({
      title: t(`proyek:approveKasbon.${stepKey}.confirmApproveTitle`),
      message: `${t('proyek:approveKasbon.confirmApproveAmount', {
        item: getItemLabel(row),
        amount: formatRupiah(row.nominal),
      })} ${t(`proyek:approveKasbon.${stepKey}.confirmForward`)}`,
      confirmLabel: t('common:action.approve'),
      variant: 'default',
    });
    if (!confirmed) return;
    try {
      await approveMutation.mutateAsync({ id: row.id });
      toast.success(t(`proyek:approveKasbon.${stepKey}.successMessage`));
      if (detailRow?.id === row.id) setDetailRow(null);
    } catch (error) {
      toast.error(handleApiError(error).message ?? 'Terjadi kesalahan.');
    }
  };

  const handleReject = async () => {
    if (!rejectRow) return;
    const reason = catatanPenolakan.trim();
    if (reason.length < 3) {
      toast.error(t('proyek:approveKasbon.rejectReasonMin'));
      return;
    }
    try {
      await rejectMutation.mutateAsync({
        id: rejectRow.id,
        spkId: rejectRow.spkId,
        catatanPenolakan: reason,
      });
      toast.success(t('proyek:approveKasbon.rejectSuccess'));
      setRejectRow(null);
      setCatatanPenolakan('');
      if (detailRow?.id === rejectRow.id) setDetailRow(null);
    } catch (error) {
      toast.error(handleApiError(error).message ?? 'Terjadi kesalahan.');
    }
  };

  const renderItemRow = (row: SpkPembayaranData) => {
    const colors = getJenisUiColor(row.jenis);
    return (
      <tr key={row.id} className={`border-t border-[var(--lk-border)]/60 ${colors.row}`}>
        <td className={`px-4 py-2.5 text-sm font-bold ${colors.text} whitespace-nowrap`}>
          {SPK_PEMBAYARAN_JENIS_LABEL[row.jenis]}
        </td>
        <td className="px-4 py-2.5 text-xs text-[var(--lk-ink-muted)]">{getItemLabel(row)}</td>
        <td className={`px-4 py-2.5 text-sm font-bold tabular-nums ${colors.text}`}>
          {formatRupiah(row.nominal)}
        </td>
        <td className="px-4 py-2.5 text-xs tabular-nums text-[var(--lk-ink-muted)]">
          {formatDate(row.createdAt)}
        </td>
        <td className="px-4 py-2.5 text-xs text-[var(--lk-ink-muted)]">
          {row.diajukanOleh.username}
        </td>
        <td className="px-4 py-2.5">
          <SpkPembayaranDokumenCell
            row={row}
            onPreview={(item) =>
              setFilePreview({
                url: item.url,
                title: `${t('proyek:approveKasbon.submissionDoc')} — ${item.label}`,
              })
            }
          />
        </td>
        <td className="px-4 py-2.5">
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => setDetailRow(row)}
              className="px-2.5 py-1 text-[10px] font-bold uppercase border border-[var(--lk-border-strong)] rounded-[10px] hover:bg-[var(--lk-surface-muted)] cursor-pointer"
            >
              {t('common:action.detail')}
            </button>
            <button
              type="button"
              onClick={() => void handleApprove(row)}
              disabled={approveMutation.isPending}
              className="inline-flex items-center gap-1 px-2.5 py-1 text-[10px] font-bold uppercase bg-[#1B6B4F] text-white rounded-[10px] hover:bg-[#14533D] disabled:opacity-50 cursor-pointer"
            >
              <CheckCircle2 size={11} />
              {t('common:action.approve')}
            </button>
            <button
              type="button"
              onClick={() => {
                setRejectRow(row);
                setCatatanPenolakan('');
              }}
              disabled={rejectMutation.isPending}
              className="inline-flex items-center gap-1 px-2.5 py-1 text-[10px] font-bold uppercase bg-[#B43C32] text-white rounded-[10px] hover:bg-[#962E25] disabled:opacity-50 cursor-pointer"
            >
              <XCircle size={11} />
              {t('common:action.reject')}
            </button>
          </div>
        </td>
      </tr>
    );
  };

  if (isError) {
    return (
      <QueryErrorState
        description={t('proyek:approveKasbon.loadError')}
        onRetry={() => void refetch()}
      />
    );
  }

  return (
    <div className="space-y-6">
      <div className="bg-[var(--lk-surface)] border border-[var(--lk-border)] rounded-[14px] overflow-hidden">
        <div className="px-5 py-4 border-b border-[var(--lk-border)]">
          <h2 className="text-lg font-bold text-[var(--lk-ink)]">
            {t(`proyek:approveKasbon.${stepKey}.title`)}
          </h2>
          <p className="text-xs text-[var(--lk-ink-muted)] mt-0.5">
            {t(`proyek:approveKasbon.${stepKey}.subtitle`)}
          </p>
        </div>

        <div className="border-b border-[var(--lk-border)]">
          <button
            type="button"
            onClick={() => setIsFilterExpanded(!isFilterExpanded)}
            className="w-full flex items-center justify-between px-5 py-3 bg-[var(--lk-surface-muted)]/60 hover:bg-[var(--lk-surface-muted)] transition-colors cursor-pointer"
          >
            <span className="flex items-center gap-2 text-sm font-semibold text-[var(--lk-ink)]">
              <Filter size={16} /> {t('common:label.filter')}
            </span>
            {isFilterExpanded ? <ChevronUp size={16} /> : <ChevronDown size={16} />}
          </button>
          {isFilterExpanded && (
            <div className="p-4 flex flex-col sm:flex-row sm:items-end gap-3">
              <div className="flex-1 max-w-md">
                <label className="text-[10px] font-bold text-[var(--lk-ink-muted)] uppercase block mb-1">
                  {t('proyek:approveKasbon.searchLabel')}
                </label>
                <div className="relative">
                  <Search
                    size={15}
                    className="absolute left-3 top-1/2 -translate-y-1/2 text-[var(--lk-ink-subtle)] pointer-events-none"
                  />
                  <input
                    type="text"
                    value={searchInput}
                    onChange={(e) => setSearchInput(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') handleSearchChange(searchInput);
                    }}
                    placeholder={t('proyek:approveKasbon.searchPlaceholder')}
                    className="w-full pl-9 pr-8 py-2 bg-[var(--lk-surface)] border border-[var(--lk-border)] rounded-[10px] text-sm text-[var(--lk-ink)] focus:outline-none focus:ring-2 focus:ring-[var(--lk-primary)]/20 focus:border-[var(--lk-primary)]"
                  />
                  {searchInput && (
                    <button
                      type="button"
                      onClick={() => handleSearchChange('')}
                      aria-label={t('common:action.reset')}
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[var(--lk-ink-subtle)] hover:text-[var(--lk-ink)] cursor-pointer"
                    >
                      <X size={14} />
                    </button>
                  )}
                </div>
              </div>
              <button
                type="button"
                onClick={() => handleSearchChange(searchInput)}
                className="px-4 py-2 text-xs font-semibold bg-[var(--lk-primary)] text-white rounded-[10px] hover:bg-[var(--lk-primary-hover)] transition cursor-pointer"
              >
                {t('common:action.search')}
              </button>
            </div>
          )}
        </div>

        {isLoading ? (
          <div className="p-5">
            <TableSkeleton rows={5} cols={6} />
          </div>
        ) : spkGroups.length === 0 ? (
          <EmptyState
            icon={FileText}
            title={t('proyek:approveKasbon.emptyTitle')}
            description={t(`proyek:approveKasbon.${stepKey}.emptyMessage`)}
          />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[900px] border-collapse">
              <thead>
                <tr>
                  <th className={`${thClass} w-10`} aria-label={t('common:action.detail')} />
                  <th className={thClass}>{t('proyek:approveSpk.columns.noSpk')}</th>
                  <th className={thClass}>{t('proyek:approveSpk.columns.jobTitle')}</th>
                  <th className={thClass}>{t('proyek:approveSpk.columns.mandor')}</th>
                  <th className={thClass}>{t('proyek:approveSpk.columns.contractValue')}</th>
                  <th className={`${thClass} text-center`}>
                    {t('proyek:approveKasbon.waitingApproveCount')}
                  </th>
                </tr>
              </thead>
              <tbody>
                {spkGroups.map((group) => {
                  const expanded = expandedSpkIds.has(group.spkId);
                  return (
                    <Fragment key={group.spkId}>
                      <tr
                        className={`cursor-pointer transition-colors ${
                          expanded
                            ? 'bg-[var(--lk-primary-soft)]/50'
                            : 'bg-[var(--lk-surface)] hover:bg-[var(--lk-surface-muted)]/40'
                        }`}
                        onClick={() => toggleExpand(group.spkId)}
                      >
                        <td className={tdClass}>
                          <ChevronRight
                            size={18}
                            className={`text-[var(--lk-ink-subtle)] transition-transform ${
                              expanded ? 'rotate-90 text-[var(--lk-primary)]' : ''
                            }`}
                          />
                        </td>
                        <td className={`${tdClass} font-mono font-bold text-[var(--lk-ink)]`}>
                          {group.noSpk}
                        </td>
                        <td className={`${tdClass} text-xs text-[var(--lk-ink-muted)] max-w-[200px]`}>
                          <span className="line-clamp-2">{group.judulPekerjaan}</span>
                        </td>
                        <td className={`${tdClass} font-medium`}>{group.mandorUsername}</td>
                        <td className={`${tdClass} font-bold tabular-nums`}>
                          {formatRupiah(group.nilaiKontrak)}
                        </td>
                        <td className={`${tdClass} text-center`}>
                          <span className="inline-flex px-2.5 py-0.5 text-[10px] font-bold uppercase bg-[#FEF4E6] text-[#9E5810] border border-[#F3D4A8] rounded-full tabular-nums">
                            {group.items.length}
                          </span>
                        </td>
                      </tr>
                      {expanded && (
                        <tr className="bg-[var(--lk-surface-muted)]/30">
                          <td colSpan={6} className="px-4 py-3 border-b border-[var(--lk-border)]">
                            <div className="overflow-x-auto rounded-[10px] border border-[var(--lk-border)] bg-[var(--lk-surface)]">
                              <table className="w-full min-w-[640px]">
                                <thead>
                                  <tr className="bg-[var(--lk-surface-muted)] text-[10px] font-bold text-[var(--lk-ink-muted)] uppercase">
                                    <th className="px-4 py-2 text-left">
                                      {t('proyek:approveSpk.columns.type')}
                                    </th>
                                    <th className="px-4 py-2 text-left">
                                      {t('common:label.description')}
                                    </th>
                                    <th className="px-4 py-2 text-left">
                                      {t('common:label.amount')}
                                    </th>
                                    <th className="px-4 py-2 text-left">
                                      {t('proyek:approveSpk.columns.submittedAt')}
                                    </th>
                                    <th className="px-4 py-2 text-left">
                                      {t('proyek:approveSpk.columns.submittedBy')}
                                    </th>
                                    <th className="px-4 py-2 text-left">
                                      {t('proyek:approveKasbon.submissionDoc')}
                                    </th>
                                    <th className="px-4 py-2 text-left">
                                      {t('common:label.actions')}
                                    </th>
                                  </tr>
                                </thead>
                                <tbody>{group.items.map(renderItemRow)}</tbody>
                              </table>
                            </div>
                          </td>
                        </tr>
                      )}
                    </Fragment>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}

        {meta && meta.totalPages > 1 && (
          <div className="flex flex-wrap items-center justify-between gap-3 px-5 py-3 border-t border-[var(--lk-border)]">
            <span className="text-xs tabular-nums text-[var(--lk-ink-muted)]">
              {t('common:pagination.pageOf', { page: meta.page, total: meta.totalPages })}
            </span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => handlePageChange(page - 1)}
                disabled={!meta.hasPrevPage}
                aria-label={t('common:pagination.prev')}
                className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-semibold border border-[var(--lk-border)] rounded-[10px] text-[var(--lk-ink)] hover:bg-[var(--lk-surface-muted)] disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
              >
                <ChevronLeft size={14} />
                {t('common:pagination.prev')}
              </button>
              <button
                type="button"
                onClick={() => handlePageChange(page + 1)}
                disabled={!meta.hasNextPage}
                aria-label={t('common:pagination.next')}
                className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-semibold border border-[var(--lk-border)] rounded-[10px] text-[var(--lk-ink)] hover:bg-[var(--lk-surface-muted)] disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
              >
                {t('common:pagination.next')}
                <ChevronRight size={14} />
              </button>
            </div>
          </div>
        )}
      </div>

      <Modal
        isOpen={!!detailRow}
        onClose={() => setDetailRow(null)}
        title={detailRow ? getItemLabel(detailRow) : 'Detail Pengajuan'}
        size="lg"
      >
        {detailRow && (
          <div className="space-y-4">
            <div className="grid grid-cols-2 gap-3 text-sm">
              <div>
                <p className="text-[10px] font-bold text-slate-500 uppercase">SPK</p>
                <p className="font-semibold text-black">{detailRow.spk?.noSpk}</p>
              </div>
              <div>
                <p className="text-[10px] font-bold text-slate-500 uppercase">Mandor</p>
                <p className="font-semibold text-black">{detailRow.spk?.mandor?.username}</p>
              </div>
              <div>
                <p className="text-[10px] font-bold text-slate-500 uppercase">Nominal</p>
                <p className="font-bold text-blue-700">{formatRupiah(detailRow.nominal)}</p>
              </div>
              <div>
                <p className="text-[10px] font-bold text-slate-500 uppercase">Status</p>
                <span className="inline-flex items-center gap-1 px-2.5 py-0.5 text-[10px] font-bold uppercase bg-[#FEF4E6] text-[#9E5810] border border-[#F3D4A8] rounded-full">
                  <Clock size={10} /> {t(`proyek:approveKasbon.${stepKey}.statusBadge`)}
                </span>
              </div>
            </div>

            <SpkPembayaranDokumenPanel
              row={detailRow}
              onPreview={(item) =>
                setFilePreview({ url: item.url, title: `Dokumen Pengajuan — ${item.label}` })
              }
            />

            {detailRow.jenis === 'KASBON' && detailRow.kasbonBaris && detailRow.kasbonBaris.length > 0 && (
              <KasbonGroupedTable
                baris={detailRow.kasbonBaris}
                isMandorSendiri={detailRow.isMandorSendiri}
                onPreviewFoto={(url) =>
                  setFilePreview({ url, title: 'Foto Bon Kasbon' })
                }
              />
            )}

            {detailRow.jenis === 'UPAH' && detailRow.upahBaris && detailRow.upahBaris.length > 0 && (
              <div>
                <p className="text-[10px] font-bold text-slate-500 uppercase mb-2">
                  Daftar Tukang
                </p>
                <div className="rounded-lg border border-teal-100 overflow-hidden">
                  <table className="w-full text-xs">
                    <thead className="bg-teal-50 text-[10px] font-bold text-teal-800 uppercase">
                      <tr>
                        <th className="px-3 py-2 text-left">NIK</th>
                        <th className="px-3 py-2 text-left">Nama</th>
                      </tr>
                    </thead>
                    <tbody>
                      {detailRow.upahBaris.map((baris) => (
                        <tr key={baris.id} className="border-t border-teal-50">
                          <td className="px-3 py-2 font-mono text-black">{baris.nik}</td>
                          <td className="px-3 py-2 text-black">{baris.nama}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
                {detailRow.tanggalDari && detailRow.tanggalSampai && (
                  <p className="text-xs text-slate-500 mt-2">
                    Periode: {formatDate(detailRow.tanggalDari)} –{' '}
                    {formatDate(detailRow.tanggalSampai)}
                  </p>
                )}
              </div>
            )}

            <div className="flex gap-3 pt-2">
              <button
                type="button"
                onClick={() => void handleApprove(detailRow)}
                disabled={approveMutation.isPending}
                className="flex-1 flex items-center justify-center gap-2 py-3 text-sm font-bold uppercase bg-[#1B6B4F] text-white rounded-[10px] hover:bg-[#14533D] disabled:opacity-50 cursor-pointer"
              >
                <CheckCircle2 size={18} />
                {t(`proyek:approveKasbon.${stepKey}.approveButton`)}
              </button>
              <button
                type="button"
                onClick={() => {
                  setRejectRow(detailRow);
                  setCatatanPenolakan('');
                }}
                disabled={rejectMutation.isPending}
                className="flex items-center justify-center gap-2 px-5 py-3 text-sm font-bold uppercase bg-[#B43C32] text-white rounded-[10px] hover:bg-[#962E25] disabled:opacity-50 cursor-pointer"
              >
                <XCircle size={18} />
                {t('common:action.reject')}
              </button>
            </div>
          </div>
        )}
      </Modal>

      <Modal
        isOpen={!!rejectRow}
        onClose={() => {
          setRejectRow(null);
          setCatatanPenolakan('');
        }}
        title={
          rejectRow
            ? `${t('proyek:approveKasbon.rejectModalTitle')} — ${getItemLabel(rejectRow)}`
            : t('proyek:approveKasbon.rejectModalTitle')
        }
        size="md"
      >
        {rejectRow && (
          <div className="space-y-4">
            <p className="text-sm text-[var(--lk-ink-muted)]">
              {t('proyek:approveKasbon.rejectModalHint')}
            </p>
            <textarea
              value={catatanPenolakan}
              onChange={(e) => setCatatanPenolakan(e.target.value)}
              rows={4}
              placeholder={t('proyek:approveKasbon.rejectPlaceholder')}
              className="text-[var(--lk-ink)] w-full px-3 py-2 bg-[var(--lk-surface)] border border-[var(--lk-border)] rounded-[10px] text-sm resize-none focus:outline-none focus:ring-2 focus:ring-[var(--lk-primary)]/20"
            />
            <button
              type="button"
              onClick={() => void handleReject()}
              disabled={rejectMutation.isPending}
              className="w-full flex items-center justify-center gap-2 py-3 text-sm font-bold uppercase bg-[#B43C32] text-white rounded-[10px] hover:bg-[#962E25] disabled:opacity-50 cursor-pointer"
            >
              <XCircle size={18} />
              {t('proyek:approveKasbon.confirmRejectButton')}
            </button>
          </div>
        )}
      </Modal>

      <FilePreviewModal
        isOpen={!!filePreview}
        onClose={() => setFilePreview(null)}
        url={filePreview?.url}
        title={filePreview?.title ?? 'Preview Dokumen'}
      />
    </div>
  );
};

const ApproveSpkKasbon = () => <ApproveSpkPembayaranReview step="pengawas" />;

export default ApproveSpkKasbon;
