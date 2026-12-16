import { useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import Modal from '../../components/shared/Modal';
import FilePreviewModal from '../../components/shared/FilePreviewModal';
import EmptyState from '../../components/shared/EmptyState';
import QueryErrorState from '../../components/shared/QueryErrorState';
import { TableSkeleton } from '../../components/shared/Skeleton';
import { formatDate, formatRupiah } from '../../utils/formatters';
import { handleApiError } from '../../utils/errorHandler';
import {
  CheckCircle2,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  Clock,
  ExternalLink,
  FileText,
  Filter,
  Search,
  X,
  XCircle,
} from 'lucide-react';
import {
  useApproveSpk,
  useGetSpkPaginated,
  useRejectSpk,
} from '../../hooks/queries/useSpk';
import type { SpkData } from '../../services/spk.service';
import CollapsibleDetailSection from '../../components/shared/CollapsibleDetailSection';
import { useToast } from '../../context/ToastContext';
import { useConfirm } from '../../context/ConfirmContext';

const thClass =
  'px-4 py-2.5 text-left text-[10px] font-bold text-[var(--lk-ink-muted)] uppercase tracking-wide bg-[var(--lk-surface-muted)] border-b border-[var(--lk-border)] whitespace-nowrap';
const tdClass =
  'px-4 py-3 text-sm text-[var(--lk-ink)] align-middle border-b border-[var(--lk-border)]/60';

const ApproveSpk = () => {
  const { t } = useTranslation(['proyek', 'enums', 'common']);
  const toast = useToast();
  const confirm = useConfirm();
  const [searchParams, setSearchParams] = useSearchParams();
  const [isFilterExpanded, setIsFilterExpanded] = useState(true);
  const [detailItem, setDetailItem] = useState<SpkData | null>(null);
  const [rejectItem, setRejectItem] = useState<SpkData | null>(null);
  const [catatanPenolakan, setCatatanPenolakan] = useState('');
  const [previewDoc, setPreviewDoc] = useState<{ url: string; title: string } | null>(null);

  const page = Number(searchParams.get('page')) || 1;
  const search = searchParams.get('search') || '';
  const [searchInput, setSearchInput] = useState(search);
  const limit = 20;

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

  const { data: response, isLoading, isError, refetch } = useGetSpkPaginated({
    page,
    limit,
    search: search || undefined,
    statusApproval: 'PENDING',
    orderBy: 'id:desc',
  });

  const approveMutation = useApproveSpk();
  const rejectMutation = useRejectSpk();

  const items = useMemo(
    () => (response?.items ?? []).filter((row) => row.statusApproval === 'PENDING'),
    [response?.items],
  );
  const meta = response?.meta;

  const jenisLabel = (jenis: SpkData['jenis']) =>
    jenis === 'INFRASTRUKTUR' ? t('proyek:spk.typeInfra') : t('proyek:spk.typeHouse');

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

  const handleApprove = async (row: SpkData) => {
    const confirmed = await confirm({
      title: t('proyek:approveSpk.confirmApproveTitle'),
      message: t('proyek:approveSpk.confirmApproveMessage', {
        noSpk: row.noSpk,
        judul: row.judulPekerjaan,
      }),
      confirmLabel: t('common:action.approve'),
      variant: 'default',
    });
    if (!confirmed) return;
    try {
      await approveMutation.mutateAsync(row.id);
      toast.success(t('proyek:approveSpk.approveSuccess'));
      if (detailItem?.id === row.id) setDetailItem(null);
    } catch (error) {
      toast.error(handleApiError(error).message ?? 'Terjadi kesalahan.');
    }
  };

  const handleReject = async () => {
    if (!rejectItem) return;
    const confirmed = await confirm({
      title: t('proyek:approveSpk.confirmRejectTitle'),
      message: t('proyek:approveSpk.confirmRejectMessage', { noSpk: rejectItem.noSpk }),
      confirmLabel: t('common:action.reject'),
      variant: 'danger',
    });
    if (!confirmed) return;
    try {
      await rejectMutation.mutateAsync({
        id: rejectItem.id,
        catatanPenolakan: catatanPenolakan.trim() || undefined,
      });
      toast.success(t('proyek:approveSpk.rejectSuccess'));
      setRejectItem(null);
      setCatatanPenolakan('');
      if (detailItem?.id === rejectItem.id) setDetailItem(null);
    } catch (error) {
      toast.error(handleApiError(error).message ?? 'Terjadi kesalahan.');
    }
  };

  if (isError) {
    return (
      <QueryErrorState
        description={t('proyek:approveSpk.loadError')}
        onRetry={() => void refetch()}
      />
    );
  }

  return (
    <div className="space-y-6">
      <div className="bg-[var(--lk-surface)] border border-[var(--lk-border)] rounded-[14px] overflow-hidden">
        <div className="px-5 py-4 border-b border-[var(--lk-border)]">
          <h2 className="text-lg font-bold text-[var(--lk-ink)]">
            {t('proyek:approveSpk.title')}
          </h2>
          <p className="text-xs text-[var(--lk-ink-muted)] mt-0.5">
            {t('proyek:approveSpk.subtitle')}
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
                  {t('proyek:approveSpk.searchLabel')}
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
                    placeholder={t('proyek:approveSpk.searchPlaceholder')}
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
            <TableSkeleton rows={5} cols={7} />
          </div>
        ) : items.length === 0 ? (
          <EmptyState
            icon={FileText}
            title={t('proyek:approveSpk.emptyTitle')}
            description={t('proyek:approveSpk.emptyDescription')}
          />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[900px] border-collapse">
              <thead>
                <tr>
                  <th className={thClass}>{t('proyek:approveSpk.columns.noSpk')}</th>
                  <th className={thClass}>{t('proyek:approveSpk.columns.type')}</th>
                  <th className={thClass}>{t('proyek:approveSpk.columns.jobTitle')}</th>
                  <th className={thClass}>{t('proyek:approveSpk.columns.mandor')}</th>
                  <th className={thClass}>{t('proyek:approveSpk.columns.contractValue')}</th>
                  <th className={thClass}>{t('proyek:approveSpk.columns.submittedAt')}</th>
                  <th className={thClass}>{t('proyek:approveSpk.columns.submittedBy')}</th>
                  <th className={thClass}>{t('common:label.actions')}</th>
                </tr>
              </thead>
              <tbody>
                {items.map((row) => (
                  <tr
                    key={row.id}
                    className="hover:bg-[var(--lk-surface-muted)]/40 transition-colors"
                  >
                    <td className={`${tdClass} font-mono font-bold text-[var(--lk-ink)]`}>
                      {row.noSpk}
                    </td>
                    <td className={tdClass}>
                      <span className="inline-flex px-2.5 py-0.5 text-[10px] font-bold uppercase bg-[var(--lk-surface-muted)] text-[var(--lk-ink-muted)] rounded-full">
                        {jenisLabel(row.jenis)}
                      </span>
                    </td>
                    <td className={`${tdClass} text-xs text-[var(--lk-ink-muted)] max-w-[220px]`}>
                      <span className="line-clamp-2">{row.judulPekerjaan}</span>
                    </td>
                    <td className={`${tdClass} font-medium`}>{row.mandor.username}</td>
                    <td className={`${tdClass} font-bold tabular-nums`}>
                      {formatRupiah(row.nilaiKontrak)}
                    </td>
                    <td className={`${tdClass} text-xs tabular-nums text-[var(--lk-ink-muted)]`}>
                      {formatDate(row.createdAt)}
                    </td>
                    <td className={`${tdClass} text-xs text-[var(--lk-ink-muted)]`}>
                      {row.diajukanOleh?.username ?? '-'}
                    </td>
                    <td className={tdClass}>
                      <div className="flex flex-wrap gap-2">
                        <button
                          type="button"
                          onClick={() => setDetailItem(row)}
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
                            setRejectItem(row);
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
                ))}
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
        isOpen={!!detailItem}
        onClose={() => setDetailItem(null)}
        title={
          detailItem
            ? `${t('proyek:approveSpk.detail.titlePrefix')} — ${detailItem.noSpk}`
            : t('proyek:approveSpk.detail.titlePrefix')
        }
        size="lg"
      >
        {detailItem && (
          <div className="space-y-4 max-h-[min(74vh,660px)] overflow-y-auto pr-1 -mr-1">
            <div className="grid grid-cols-2 gap-3 text-sm">
              <div>
                <p className="text-[10px] font-bold text-slate-500 uppercase">{t('proyek:approveSpk.detail.jobTitle')}</p>
                <p className="font-semibold text-black">{detailItem.judulPekerjaan}</p>
              </div>
              <div>
                <p className="text-[10px] font-bold text-slate-500 uppercase">{t('proyek:approveSpk.detail.mandor')}</p>
                <p className="font-semibold text-black">{detailItem.mandor.username}</p>
              </div>
              <div>
                <p className="text-[10px] font-bold text-slate-500 uppercase">{t('proyek:approveSpk.detail.contractValue')}</p>
                <p className="font-bold text-blue-700">{formatRupiah(detailItem.nilaiKontrak)}</p>
              </div>
              <div>
                <p className="text-[10px] font-bold text-slate-500 uppercase">{t('proyek:approveSpk.detail.spkDate')}</p>
                <p className="font-semibold text-black">{formatDate(detailItem.tanggalSpk)}</p>
              </div>
              <div>
                <p className="text-[10px] font-bold text-slate-500 uppercase">{t('proyek:approveSpk.detail.status')}</p>
                <span className="inline-flex items-center gap-1 px-2 py-0.5 text-[10px] font-bold uppercase bg-amber-100 text-amber-800 rounded">
                  <Clock size={10} /> {t('proyek:approveSpk.detail.pendingStatus')}
                </span>
              </div>
              <div>
                <p className="text-[10px] font-bold text-slate-500 uppercase">{t('proyek:approveSpk.detail.submittedBy')}</p>
                <p className="font-semibold text-black">
                  {detailItem.diajukanOleh?.username ?? '-'}
                </p>
              </div>
            </div>

            {detailItem.jenis === 'RUMAH' && detailItem.kavlingItems.length > 0 && (
              <CollapsibleDetailSection
                title={t('proyek:approveSpk.detail.kavlingsTitle', { count: detailItem.kavlingItems.length })}
                defaultOpen
              >
                <ul className="space-y-1 text-xs">
                  {detailItem.kavlingItems.map((k) => (
                    <li key={k.kavlingId} className="text-slate-700">
                      {t('proyek:approveSpk.detail.kavlingLine', {
                        blok: k.blok,
                        unit: k.nomorUnit,
                        customer: k.customerNama,
                      })}
                    </li>
                  ))}
                </ul>
              </CollapsibleDetailSection>
            )}

            {detailItem.jenis === 'INFRASTRUKTUR' && (
              <CollapsibleDetailSection title={t('proyek:approveSpk.detail.infraTitle')} defaultOpen>
                <div className="text-xs space-y-1">
                  {detailItem.zona && (
                    <p>
                      <span className="font-bold text-slate-500">{t('proyek:approveSpk.detail.zonaLabel')}</span>{' '}
                      {detailItem.zona.nama}
                    </p>
                  )}
                  {detailItem.pekerjaanInfraItems.map((p) => (
                    <p key={p.id}>{p.nama}</p>
                  ))}
                </div>
              </CollapsibleDetailSection>
            )}

            {detailItem.notesPekerjaan && (
              <div>
                <p className="text-[10px] font-bold text-slate-500 uppercase mb-1">
                  {t('proyek:approveSpk.detail.notes')}
                </p>
                <p className="text-sm text-slate-700 whitespace-pre-wrap">
                  {detailItem.notesPekerjaan}
                </p>
              </div>
            )}

            {(detailItem.fileSpk || detailItem.fileRab) && (
              <CollapsibleDetailSection title={t('proyek:approveSpk.detail.documents')} defaultOpen>
                <div className="flex flex-col gap-2">
                  {detailItem.fileSpk && (
                    <button
                      type="button"
                      onClick={() =>
                        setPreviewDoc({
                          url: detailItem.fileSpk!,
                          title: t('proyek:approveSpk.detail.spkDocTitle', { noSpk: detailItem.noSpk }),
                        })
                      }
                      className="inline-flex items-center gap-2 text-sm font-bold text-blue-600 hover:underline cursor-pointer w-fit"
                    >
                      <FileText size={16} />
                      {t('proyek:approveSpk.detail.viewSpkDoc')}
                      <ExternalLink size={14} />
                    </button>
                  )}
                  {detailItem.fileRab && (
                    <button
                      type="button"
                      onClick={() =>
                        setPreviewDoc({
                          url: detailItem.fileRab!,
                          title: t('proyek:approveSpk.detail.rabDocTitle', { noSpk: detailItem.noSpk }),
                        })
                      }
                      className="inline-flex items-center gap-2 text-sm font-bold text-emerald-700 hover:underline cursor-pointer w-fit"
                    >
                      <FileText size={16} />
                      {t('proyek:approveSpk.detail.viewRabDoc')}
                      <ExternalLink size={14} />
                    </button>
                  )}
                </div>
              </CollapsibleDetailSection>
            )}

            <div className="flex gap-3 pt-2">
              <button
                type="button"
                onClick={() => void handleApprove(detailItem)}
                disabled={approveMutation.isPending}
                className="flex-1 flex items-center justify-center gap-2 py-3 text-sm font-bold uppercase bg-[#1B6B4F] text-white rounded-[10px] hover:bg-[#14533D] disabled:opacity-50 cursor-pointer"
              >
                <CheckCircle2 size={18} />
                {t('proyek:approveSpk.approveButton')}
              </button>
              <button
                type="button"
                onClick={() => {
                  setRejectItem(detailItem);
                  setCatatanPenolakan('');
                }}
                disabled={rejectMutation.isPending}
                className="flex-1 flex items-center justify-center gap-2 py-3 text-sm font-bold uppercase bg-[#B43C32] text-white rounded-[10px] hover:bg-[#962E25] disabled:opacity-50 cursor-pointer"
              >
                <XCircle size={18} />
                {t('common:action.reject')}
              </button>
            </div>
          </div>
        )}
      </Modal>

      <Modal
        isOpen={!!rejectItem}
        onClose={() => {
          setRejectItem(null);
          setCatatanPenolakan('');
        }}
        title={
          rejectItem
            ? `${t('proyek:approveSpk.rejectModalTitle')} — ${rejectItem.noSpk}`
            : t('proyek:approveSpk.rejectModalTitle')
        }
        size="md"
      >
        {rejectItem && (
          <div className="space-y-4">
            <p className="text-sm text-[var(--lk-ink-muted)]">
              {t('proyek:approveSpk.rejectModalHint')}
            </p>
            <textarea
              value={catatanPenolakan}
              onChange={(e) => setCatatanPenolakan(e.target.value)}
              rows={4}
              placeholder={t('proyek:approveSpk.rejectPlaceholder')}
              className="text-[var(--lk-ink)] w-full px-3 py-2 bg-[var(--lk-surface)] border border-[var(--lk-border)] rounded-[10px] text-sm resize-none focus:outline-none focus:ring-2 focus:ring-[var(--lk-primary)]/20"
            />
            <button
              type="button"
              onClick={() => void handleReject()}
              disabled={rejectMutation.isPending}
              className="w-full flex items-center justify-center gap-2 py-3 text-sm font-bold uppercase bg-[#B43C32] text-white rounded-[10px] hover:bg-[#962E25] disabled:opacity-50 cursor-pointer"
            >
              <XCircle size={18} />
              {t('proyek:approveSpk.confirmRejectButton')}
            </button>
          </div>
        )}
      </Modal>

      <FilePreviewModal
        isOpen={!!previewDoc}
        onClose={() => setPreviewDoc(null)}
        url={previewDoc?.url}
        title={previewDoc?.title}
      />
    </div>
  );
};

export default ApproveSpk;
