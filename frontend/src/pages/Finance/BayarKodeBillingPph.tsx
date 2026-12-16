import { useCallback, useMemo, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import PageSummaryCard from '../../components/shared/PageSummaryCard';
import DataTable from '../../components/shared/DataTable';
import QueryErrorState from '../../components/shared/QueryErrorState';
import BuktiFileThumbnail from '../../components/shared/BuktiFileThumbnail';
import FilePreviewModal from '../../components/shared/FilePreviewModal';
import PasteUploadBanner from '../../components/shared/PasteUploadBanner';
import { formatDate } from '../../utils/formatters';
import {
  FileText,
  Clock,
  CheckCircle2,
  Filter,
  ChevronDown,
  ChevronUp,
  ArrowUpDown,
  UploadCloud,
  Loader2,
  Wallet,
} from 'lucide-react';
import {
  useGetKodeBillingPph,
  useUploadBuktiBayarKodeBillingPph,
} from '../../hooks/queries/useKodeBillingPph';
import { useRowPasteUpload } from '../../hooks/useRowPasteUpload';
import { handleApiError } from '../../utils/errorHandler';
import type { KodeBillingPphData } from '../../services/kodeBillingPph.service';
import { isUploadableFile } from '../../utils/clipboardFilePaste';
import { useToast } from '../../context/ToastContext';

const BayarKodeBillingPph = () => {
  const { t } = useTranslation(['finance', 'enums', 'common']);
  const toast = useToast();
  const [searchParams, setSearchParams] = useSearchParams();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [uploadTargetId, setUploadTargetId] = useState<number | null>(null);

  const page = Number(searchParams.get('page')) || 1;
  const search = searchParams.get('search') || '';
  const statusFilter = searchParams.get('status') ?? 'ALL';
  const orderBy = searchParams.get('orderBy') || 'createdAt:desc';
  const limit = 10;

  const {
    data: response,
    isLoading,
    isError,
    refetch,
  } = useGetKodeBillingPph({
    page,
    limit,
    search: search || undefined,
    status: statusFilter === 'ALL' ? 'ALL' : statusFilter,
    orderBy,
  });

  const items = response?.items || [];
  const meta = response?.meta;

  const { data: allCountResponse } = useGetKodeBillingPph({ page: 1, limit: 1 });
  const { data: menungguCountResponse } = useGetKodeBillingPph({ page: 1, limit: 1, status: 'MENUNGGU_BAYAR' });
  const { data: sudahCountResponse } = useGetKodeBillingPph({ page: 1, limit: 1, status: 'SUDAH_BAYAR' });
  const billingSummary = useMemo(() => ({
    total: allCountResponse?.meta?.totalItems ?? 0,
    menunggu: menungguCountResponse?.meta?.totalItems ?? 0,
    sudahBayar: sudahCountResponse?.meta?.totalItems ?? 0,
  }), [
    allCountResponse?.meta?.totalItems,
    menungguCountResponse?.meta?.totalItems,
    sudahCountResponse?.meta?.totalItems,
  ]);

  const uploadMutation = useUploadBuktiBayarKodeBillingPph();

  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [isFilterExpanded, setIsFilterExpanded] = useState(true);

  const handlePageChange = (newPage: number) => {
    setSearchParams((prev) => { prev.set('page', String(newPage)); return prev; });
  };

  const handleSearchChange = (newSearch: string) => {
    setSearchParams((prev) => {
      if (newSearch) prev.set('search', newSearch);
      else prev.delete('search');
      prev.set('page', '1');
      return prev;
    });
  };

  const handleStatusFilterChange = (e: React.ChangeEvent<HTMLSelectElement>) => {
    setSearchParams((prev) => {
      prev.set('status', e.target.value);
      prev.set('page', '1');
      return prev;
    });
  };

  const handleSortChange = (e: React.ChangeEvent<HTMLSelectElement>) => {
    setSearchParams((prev) => {
      if (e.target.value) prev.set('orderBy', e.target.value);
      else prev.delete('orderBy');
      prev.set('page', '1');
      return prev;
    });
  };

  const processUpload = useCallback(
    async (id: number, file: File): Promise<boolean> => {
      if (!isUploadableFile(file)) {
        toast.error(t('finance:common.invalidFileType'));
        return false;
      }

      try {
        setUploadTargetId(id);
        await uploadMutation.mutateAsync({ id, file });
        toast.success(t('finance:bayarKodeBilling.uploadSuccess'));
        return true;
      } catch (error) {
        toast.error(handleApiError(error).message ?? 'Terjadi kesalahan.');
        return false;
      } finally {
        setUploadTargetId(null);
      }
    },
    [t, toast, uploadMutation],
  );

  const onPasteFiles = useCallback(
    async (row: KodeBillingPphData, files: File[]) => processUpload(row.id, files[0]!),
    [processUpload],
  );

  const {
    pasteTarget,
    selectRow,
    clearSelection: clearPasteSelection,
    getRowClassName,
  } = useRowPasteUpload<KodeBillingPphData>({
    canSelect: (row) => row.status === 'MENUNGGU_BAYAR',
    onPasteFiles,
  });

  const handleUploadClick = (row: KodeBillingPphData) => {
    selectRow(row);
    setUploadTargetId(row.id);
    fileInputRef.current?.click();
  };

  const handleFileSelected = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file || !uploadTargetId) return;
    const ok = await processUpload(uploadTargetId, file);
    if (ok) clearPasteSelection();
  };

  const pasteBannerLabel = pasteTarget
    ? `${pasteTarget.namaCustomer} · ${pasteTarget.kodeBilling}`
    : '';

  const columns = [
    {
      header: t('finance:approvePembayaran.columns.customerKavling'),
      accessor: 'namaCustomer',
      render: (_: unknown, row: (typeof items)[0]) => (
        <div className="flex flex-col">
          <span className="font-semibold text-[var(--lk-ink)]">{row.namaCustomer}</span>
          {row.perumahan ? (
            <span className="text-[11px] font-mono text-[var(--lk-ink-muted)]">
              {t('finance:bayarKodeBilling.blockLabel')} {row.blok}-{row.nomorUnit}
              {(row.sertifikatUrutan ?? 1) > 1
                ? ` · ${t('finance:bayarKodeBilling.landNth', { n: row.sertifikatUrutan })}`
                : ''}
            </span>
          ) : (
            <span className="text-[11px] text-[var(--lk-ink-subtle)] italic">
              {t('finance:bayarKodeBilling.noKavlingData')}
            </span>
          )}
        </div>
      ),
    },
    {
      header: t('finance:bayarKodeBilling.columns.billingCode'),
      accessor: 'kodeBilling',
      render: (val: string) => (
        <span className="font-mono font-bold text-[#23537D] text-sm tracking-wide">{val}</span>
      ),
    },
    {
      header: t('finance:bayarKodeBilling.columns.billingPdf'),
      accessor: 'fileBilling',
      render: (val: string) => (
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            setPreviewUrl(val);
          }}
          className="p-1.5 bg-[var(--lk-surface-muted)] hover:bg-[var(--lk-primary-soft)] text-[var(--lk-ink-muted)] hover:text-[var(--lk-primary)] rounded-[10px] transition cursor-pointer"
          title={t('finance:bayarKodeBilling.viewBillingPdf')}
          aria-label={t('finance:bayarKodeBilling.viewBillingPdf')}
        >
          <FileText size={16} />
        </button>
      ),
    },
    {
      header: t('finance:bayarKodeBilling.columns.suketPph'),
      accessor: 'fileSuket',
      render: (val: string | null) =>
        val ? (
          <BuktiFileThumbnail
            url={val}
            onClick={() => setPreviewUrl(val)}
            className="w-10 h-8"
          />
        ) : (
          <span className="text-xs text-[var(--lk-ink-subtle)] italic">-</span>
        ),
    },
    {
      header: t('finance:bayarKodeBilling.columns.uploadDate'),
      accessor: 'createdAt',
      render: (val: string) => (
        <span className="text-xs font-medium tabular-nums text-[var(--lk-ink-muted)]">
          {formatDate(val)}
        </span>
      ),
    },
    {
      header: t('common:label.status'),
      accessor: 'status',
      render: (val: string) => {
        if (val === 'MENUNGGU_BAYAR') {
          return (
            <span className="inline-flex items-center gap-1 px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider bg-[#FEF4E6] text-[#9E5810] border border-[#F3D4A8] rounded-full w-fit">
              <Clock size={12} /> {t('finance:bayarKodeBilling.waitingPayment')}
            </span>
          );
        }
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider bg-[#E8F5EE] text-[#1B6B4F] border border-[#B8DFCA] rounded-full w-fit">
            <CheckCircle2 size={12} /> {t('finance:bayarKodeBilling.paid')}
          </span>
        );
      },
    },
    {
      header: t('finance:bayarKodeBilling.columns.paymentProof'),
      accessor: 'fileBuktiBayar',
      render: (val: string | null) =>
        val ? (
          <BuktiFileThumbnail
            url={val}
            onClick={() => setPreviewUrl(val)}
            className="w-12 h-8"
          />
        ) : (
          <span className="text-xs text-[var(--lk-ink-subtle)] italic">
            {t('finance:bayarKodeBilling.notYetUploaded')}
          </span>
        ),
    },
    {
      header: t('common:label.actions'),
      accessor: 'id',
      render: (_: unknown, row: (typeof items)[0]) =>
        row.status === 'MENUNGGU_BAYAR' ? (
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              handleUploadClick(row);
            }}
            disabled={uploadMutation.isPending && uploadTargetId === row.id}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-[var(--lk-primary)] text-white text-[11px] font-semibold rounded-[10px] hover:bg-[var(--lk-primary-hover)] transition disabled:opacity-50 cursor-pointer"
          >
            {uploadMutation.isPending && uploadTargetId === row.id ? (
              <>
                <Loader2 size={12} className="animate-spin" />
                {t('finance:common.uploading')}
              </>
            ) : (
              <>
                <UploadCloud size={12} />
                {t('finance:bayarKodeBilling.uploadProof')}
              </>
            )}
          </button>
        ) : null,
    },
  ];

  if (isError) {
    return (
      <QueryErrorState
        description={t('finance:bayarKodeBilling.loadError')}
        onRetry={() => void refetch()}
      />
    );
  }

  return (
    <div className="space-y-6">
      <PageSummaryCard
        title={t('finance:bayarKodeBilling.summaryTitle')}
        subtitle={t('finance:bayarKodeBilling.summarySubtitle')}
        headerIcon={FileText}
        items={[
          {
            value: billingSummary.total,
            label: t('finance:bayarKodeBilling.totalBilling'),
            icon: Wallet,
          },
          {
            value: billingSummary.menunggu,
            label: t('finance:bayarKodeBilling.waitingPayment'),
            icon: Clock,
            iconBgClassName: 'bg-[#FEF4E6]',
            iconClassName: 'text-[#9E5810]',
            valueClassName: 'text-[#9E5810]',
            borderHoverClassName: 'hover:border-[#F3D4A8]',
          },
          {
            value: billingSummary.sudahBayar,
            label: t('finance:bayarKodeBilling.paid'),
            icon: CheckCircle2,
            iconBgClassName: 'bg-[#E8F5EE]',
            iconClassName: 'text-[#1B6B4F]',
            valueClassName: 'text-[#1B6B4F]',
            borderHoverClassName: 'hover:border-[#B8DFCA]',
          },
          {
            value: Math.max(
              0,
              billingSummary.total - billingSummary.menunggu - billingSummary.sudahBayar,
            ),
            label: t('finance:bayarKodeBilling.otherStatus'),
            icon: FileText,
            iconBgClassName: 'bg-[var(--lk-surface-muted)]',
            iconClassName: 'text-[var(--lk-ink-muted)]',
          },
        ]}
      />

      <input
        ref={fileInputRef}
        type="file"
        accept="image/*,application/pdf"
        className="hidden"
        onChange={handleFileSelected}
      />

      <div className="bg-[var(--lk-surface)] rounded-[14px] border border-[var(--lk-border)] overflow-hidden">
        <div
          className="p-4 border-b border-[var(--lk-border)] flex justify-between items-center cursor-pointer bg-[var(--lk-surface-muted)]/60 hover:bg-[var(--lk-surface-muted)] transition-colors"
          onClick={() => setIsFilterExpanded(!isFilterExpanded)}
        >
          <div className="flex items-center gap-3">
            <div className="p-2 bg-[var(--lk-primary-soft)] text-[var(--lk-primary)] rounded-[10px]">
              <Filter size={18} strokeWidth={2.25} />
            </div>
            <h3 className="font-bold text-[var(--lk-ink)] tracking-tight">
              {t('finance:bayarKodeBilling.filterTitle')}
            </h3>
          </div>
          <button
            type="button"
            className="text-[var(--lk-ink-muted)] hover:text-[var(--lk-ink)] transition-colors"
            aria-label={t('common:action.toggleFilter')}
          >
            {isFilterExpanded ? <ChevronUp size={20} /> : <ChevronDown size={20} />}
          </button>
        </div>

        {isFilterExpanded && (
          <div className="p-5 grid grid-cols-1 sm:grid-cols-2 gap-4 bg-[var(--lk-surface)]">
            <div className="relative group">
              <label className="text-[11px] font-bold text-[var(--lk-ink-muted)] uppercase tracking-wider mb-1.5 block">
                {t('finance:approvePembayaran.paymentStatus')}
              </label>
              <select
                className="w-full px-4 py-2.5 bg-[var(--lk-surface)] border border-[var(--lk-border)] hover:border-[var(--lk-border-strong)] rounded-[10px] text-sm font-medium text-[var(--lk-ink)] focus:outline-none focus:ring-2 focus:ring-[var(--lk-primary)]/20 focus:border-[var(--lk-primary)] appearance-none cursor-pointer"
                value={statusFilter}
                onChange={handleStatusFilterChange}
              >
                <option value="MENUNGGU_BAYAR">{t('finance:bayarKodeBilling.waitingPayment')}</option>
                <option value="SUDAH_BAYAR">{t('finance:bayarKodeBilling.paid')}</option>
                <option value="ALL">{t('finance:approvePembayaran.allStatus')}</option>
              </select>
              <div className="absolute right-3 top-[34px] pointer-events-none text-[var(--lk-ink-muted)]">
                <ChevronDown size={16} />
              </div>
            </div>

            <div className="relative group">
              <label className="text-[11px] font-bold text-[var(--lk-ink-muted)] uppercase tracking-wider mb-1.5 block">
                {t('common:label.sortBy')}
              </label>
              <select
                className="w-full pl-10 pr-4 py-2.5 bg-[var(--lk-surface)] border border-[var(--lk-border)] hover:border-[var(--lk-border-strong)] rounded-[10px] text-sm font-medium text-[var(--lk-ink)] focus:outline-none focus:ring-2 focus:ring-[var(--lk-primary)]/20 focus:border-[var(--lk-primary)] appearance-none cursor-pointer"
                value={orderBy}
                onChange={handleSortChange}
              >
                <option value="createdAt:desc">{t('finance:approvePembayaran.newestFirst')}</option>
                <option value="createdAt:asc">{t('finance:approvePembayaran.oldestFirst')}</option>
                <option value="kodeBilling:asc">{t('finance:bayarKodeBilling.sortCodeAsc')}</option>
                <option value="kodeBilling:desc">{t('finance:bayarKodeBilling.sortCodeDesc')}</option>
                <option value="status:asc">{t('finance:bayarKodeBilling.sortStatusAsc')}</option>
              </select>
              <ArrowUpDown
                size={16}
                className="absolute left-3.5 top-[34px] pointer-events-none text-[var(--lk-ink-muted)]"
              />
              <div className="absolute right-3 top-[34px] pointer-events-none text-[var(--lk-ink-muted)]">
                <ChevronDown size={16} />
              </div>
            </div>
          </div>
        )}
      </div>

      {pasteTarget && (
        <PasteUploadBanner label={pasteBannerLabel} onClear={clearPasteSelection} />
      )}

      <DataTable
        title={t('finance:bayarKodeBilling.title')}
        columns={columns}
        data={items}
        isLoading={isLoading}
        serverSide
        searchTerm={search}
        onSearchChange={handleSearchChange}
        page={page}
        totalPages={meta?.totalPages || 1}
        onPageChange={handlePageChange}
        onRowClick={(row) => {
          if (row.status === 'MENUNGGU_BAYAR') selectRow(row);
        }}
        getRowClassName={getRowClassName}
      />

      <FilePreviewModal
        isOpen={!!previewUrl}
        onClose={() => setPreviewUrl(null)}
        url={previewUrl}
        title={t('finance:bayarKodeBilling.previewTitle')}
      />
    </div>
  );
};

export default BayarKodeBillingPph;
