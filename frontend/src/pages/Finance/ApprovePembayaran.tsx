import { useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import DataTable from '../../components/shared/DataTable';
import QueryErrorState from '../../components/shared/QueryErrorState';
import { formatRupiah, formatDate } from '../../utils/formatters';
import {
  Check,
  X,
  Clock,
  CheckCircle2,
  AlertCircle,
  Filter,
  ChevronDown,
  ChevronUp,
  Calendar,
  ArrowUpDown,
} from 'lucide-react';
import { useGetTagihans, useApproveTagihan } from '../../hooks/queries/useTagihan';
import { useGetBankRekening } from '../../hooks/queries/useBankRekening';
import { handleApiError } from '../../utils/errorHandler';
import BuktiFileThumbnail from '../../components/shared/BuktiFileThumbnail';
import FilePreviewModal from '../../components/shared/FilePreviewModal';
import { getTagihanFileBuktiList } from '../../utils/tagihanBukti';
import { useToast } from '../../context/ToastContext';
import { useConfirm } from '../../context/ConfirmContext';

const ApprovePembayaran = () => {
  const { t } = useTranslation(['finance', 'enums', 'common']);
  const toast = useToast();
  const confirm = useConfirm();
  const [searchParams, setSearchParams] = useSearchParams();

  const page = Number(searchParams.get('page')) || 1;
  const search = searchParams.get('search') || '';

  const statusFilter = searchParams.get('status') ?? 'MENUNGGU_KONFIRMASI';
  const ksoFilter = searchParams.get('kso') ?? 'ALL';
  const dateFilter = searchParams.get('date') || '';
  const orderBy = searchParams.get('orderBy') || 'updatedAt:desc';
  const limit = 10;

  const {
    data: tagihanResponse,
    isLoading,
    isError,
    refetch,
  } = useGetTagihans({
    page,
    limit,
    search,
    status: statusFilter === 'ALL' ? undefined : statusFilter,
    kso: ksoFilter === 'ALL' ? undefined : ksoFilter,
    startDate: dateFilter !== '' ? dateFilter : undefined,
    endDate: dateFilter !== '' ? dateFilter : undefined,
    orderBy,
  });

  const { data: bankRekeningList } = useGetBankRekening();
  const ksoOptions = useMemo(() => {
    const seen = new Set<string>();
    return (bankRekeningList ?? []).filter((b) => {
      const key = b.atasNama.trim();
      if (!key || seen.has(key)) return false;
      seen.add(key);
      return true;
    });
  }, [bankRekeningList]);

  const tagihans = tagihanResponse?.items || [];
  const meta = tagihanResponse?.meta;

  const approveMutation = useApproveTagihan();
  const [previewImage, setPreviewImage] = useState<string | null>(null);
  const [isFilterExpanded, setIsFilterExpanded] = useState(true);


  const handlePageChange = (newPage: number) => {
    setSearchParams(prev => { prev.set('page', String(newPage)); return prev; });
  };

  const handleSearchChange = (newSearch: string) => {
    setSearchParams(prev => {
      if (newSearch) prev.set('search', newSearch); else prev.delete('search');
      prev.set('page', '1'); return prev;
    });
  };

  const handleStatusFilterChange = (e: React.ChangeEvent<HTMLSelectElement>) => {
    setSearchParams(prev => {
      prev.set('status', e.target.value);
      prev.set('page', '1'); return prev;
    });
  };

  const handleKsoFilterChange = (e: React.ChangeEvent<HTMLSelectElement>) => {
    setSearchParams(prev => {
      if (e.target.value === 'ALL') prev.delete('kso');
      else prev.set('kso', e.target.value);
      prev.set('page', '1');
      return prev;
    });
  };

  const handleDateFilterChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setSearchParams(prev => {
      if (e.target.value) prev.set('date', e.target.value); else prev.delete('date');
      prev.set('page', '1'); return prev;
    });
  };

  const handleSortChange = (e: React.ChangeEvent<HTMLSelectElement>) => {
    setSearchParams(prev => {
      if (e.target.value) prev.set('orderBy', e.target.value); else prev.delete('orderBy');
      prev.set('page', '1'); return prev;
    });
  };


  const handleApproveReject = async (id: number, isApproved: boolean) => {
    const ok = await confirm({
      title: isApproved
        ? t('finance:approvePembayaran.confirmApproveTitle')
        : t('finance:approvePembayaran.confirmRejectTitle'),
      message: isApproved
        ? t('finance:approvePembayaran.confirmApproveMessage')
        : t('finance:approvePembayaran.confirmRejectMessage'),
      confirmLabel: isApproved ? t('common:action.approve') : t('common:action.reject'),
      variant: isApproved ? 'default' : 'danger',
    });
    if (!ok) return;

    try {
      await approveMutation.mutateAsync({ id, isApproved });
      toast.success(
        isApproved
          ? t('finance:approvePembayaran.approveSuccess')
          : t('finance:approvePembayaran.rejectSuccess'),
      );
    } catch (error) {
      const { message } = handleApiError(error);
      toast.error(message ?? t('common:errors.unexpected'));
    }
  };

  const columns = [
    {
      header: t('finance:approvePembayaran.columns.customerKavling'),
      accessor: 'namaCustomer',
      render: (_: unknown, row: { namaCustomer: string; blok: string; nomorUnit: string }) => (
        <div className="flex flex-col">
          <span className="font-semibold text-[var(--lk-ink)]">{row.namaCustomer}</span>
          <span className="text-[11px] font-mono text-[var(--lk-ink-muted)]">
            {row.blok}-{row.nomorUnit}
          </span>
        </div>
      ),
    },
    {
      header: t('finance:approvePembayaran.columns.agentName'),
      accessor: 'namaAgent',
      render: (val: string) => (
        <span className="text-sm font-medium text-[var(--lk-ink-muted)]">
          {val?.trim() ? val : '-'}
        </span>
      ),
    },
    {
      header: t('finance:approvePembayaran.columns.paymentType'),
      accessor: 'pembayaran',
      render: (val: string) => (
        <span className="font-medium text-[var(--lk-ink)]">{val}</span>
      ),
    },
    {
      header: t('finance:approvePembayaran.columns.amount'),
      accessor: 'nominal',
      render: (val: number) => (
        <span className="font-bold tabular-nums text-[var(--lk-ink)]">
          {formatRupiah(val)}
        </span>
      ),
    },
    {
      header: t('finance:approvePembayaran.columns.dueDate'),
      accessor: 'jatuhTempo',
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
        if (val === 'MENUNGGU_KONFIRMASI') {
          return (
            <span className="inline-flex items-center gap-1 px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider bg-[#FEF4E6] text-[#9E5810] border border-[#F3D4A8] rounded-full w-fit">
              <Clock size={12} /> {t('enums:tagihanStatus.MENUNGGU_KONFIRMASI')}
            </span>
          );
        }
        if (val === 'LUNAS') {
          return (
            <span className="inline-flex items-center gap-1 px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider bg-[#E8F5EE] text-[#1B6B4F] border border-[#B8DFCA] rounded-full w-fit">
              <CheckCircle2 size={12} /> {t('enums:tagihanStatus.LUNAS')}
            </span>
          );
        }
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider bg-[#FCECEB] text-[#B43C32] border border-[#F2C0BC] rounded-full w-fit">
            <AlertCircle size={12} /> {t('enums:tagihanStatus.BELUM_BAYAR')}
          </span>
        );
      },
    },
    {
      header: t('finance:approvePembayaran.columns.proof'),
      accessor: 'fileBukti',
      render: (_: string | null, row: { id: number; fileBukti?: string | null; fileBuktiList?: string[] }) => {
        const buktiList = getTagihanFileBuktiList(row);
        if (buktiList.length === 0) {
          return <span className="text-xs text-[var(--lk-ink-subtle)] italic">-</span>;
        }
        return (
          <div className="flex items-center gap-1.5 flex-wrap">
            {buktiList.slice(0, 3).map((url, index) => (
              <BuktiFileThumbnail
                key={`${row.id}-bukti-${index}`}
                url={url}
                onClick={() => setPreviewImage(url)}
                className="w-12 h-8"
              />
            ))}
            {buktiList.length > 3 && (
              <span className="text-[10px] font-bold text-[var(--lk-ink-muted)]">
                +{buktiList.length - 3}
              </span>
            )}
          </div>
        );
      },
    },
    {
      header: t('common:label.actions'),
      accessor: 'id',
      render: (_: unknown, row: { id: number; status: string }) => {
        if (row.status === 'MENUNGGU_KONFIRMASI') {
          return (
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => void handleApproveReject(row.id, true)}
                disabled={approveMutation.isPending}
                className="p-1.5 bg-[#1B6B4F] text-white rounded-[10px] hover:bg-[#14533D] transition cursor-pointer disabled:opacity-50"
                title={t('finance:approvePembayaran.approveTooltip')}
                aria-label={t('finance:approvePembayaran.approveTooltip')}
              >
                <Check size={16} />
              </button>
              <button
                type="button"
                onClick={() => void handleApproveReject(row.id, false)}
                disabled={approveMutation.isPending}
                className="p-1.5 bg-[#B43C32] text-white rounded-[10px] hover:bg-[#962E25] transition cursor-pointer disabled:opacity-50"
                title={t('finance:approvePembayaran.rejectTooltip')}
                aria-label={t('finance:approvePembayaran.rejectTooltip')}
              >
                <X size={16} />
              </button>
            </div>
          );
        }
        return <span className="text-[var(--lk-ink-subtle)] text-xs italic">-</span>;
      },
    },
  ];

  if (isError) {
    return (
      <QueryErrorState
        description={t('finance:approvePembayaran.loadError')}
        onRetry={() => void refetch()}
      />
    );
  }

  return (
    <div className="space-y-6">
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
              {t('finance:approvePembayaran.filterTitle')}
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
          <div className="p-5 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 bg-[var(--lk-surface)]">
            <div className="relative group">
              <label className="text-[11px] font-bold text-[var(--lk-ink-muted)] uppercase tracking-wider mb-1.5 block">
                {t('finance:approvePembayaran.paymentStatus')}
              </label>
              <select
                className="w-full px-4 py-2.5 bg-[var(--lk-surface)] border border-[var(--lk-border)] hover:border-[var(--lk-border-strong)] rounded-[10px] text-sm font-medium text-[var(--lk-ink)] focus:outline-none focus:ring-2 focus:ring-[var(--lk-primary)]/20 focus:border-[var(--lk-primary)] appearance-none transition-all cursor-pointer"
                value={statusFilter}
                onChange={handleStatusFilterChange}
              >
                <option value="ALL">{t('finance:approvePembayaran.allStatus')}</option>
                <option value="MENUNGGU_KONFIRMASI">
                  {t('enums:tagihanStatus.MENUNGGU_KONFIRMASI')}
                </option>
                <option value="LUNAS">{t('enums:tagihanStatus.LUNAS')}</option>
                <option value="BELUM_BAYAR">{t('enums:tagihanStatus.BELUM_BAYAR')}</option>
              </select>
              <div className="absolute right-3 top-[34px] pointer-events-none text-[var(--lk-ink-muted)]">
                <ChevronDown size={16} />
              </div>
            </div>

            <div className="relative group">
              <label className="text-[11px] font-bold text-[var(--lk-ink-muted)] uppercase tracking-wider mb-1.5 block">
                {t('finance:approvePembayaran.companyAccount')}
              </label>
              <select
                className="w-full px-4 py-2.5 bg-[var(--lk-surface)] border border-[var(--lk-border)] hover:border-[var(--lk-border-strong)] rounded-[10px] text-sm font-medium text-[var(--lk-ink)] focus:outline-none focus:ring-2 focus:ring-[var(--lk-primary)]/20 focus:border-[var(--lk-primary)] appearance-none transition-all cursor-pointer"
                value={ksoFilter}
                onChange={handleKsoFilterChange}
              >
                <option value="ALL">{t('finance:approvePembayaran.allCompanyAccounts')}</option>
                {ksoOptions.map((bank) => (
                  <option key={bank.id} value={bank.atasNama}>
                    {bank.atasNama}
                  </option>
                ))}
              </select>
              <div className="absolute right-3 top-[34px] pointer-events-none text-[var(--lk-ink-muted)]">
                <ChevronDown size={16} />
              </div>
            </div>

            <div className="relative group">
              <label className="text-[11px] font-bold text-[var(--lk-ink-muted)] uppercase tracking-wider mb-1.5 block">
                {t('finance:approvePembayaran.paymentDate')}
              </label>
              <div className="relative">
                <input
                  type="date"
                  className="w-full pl-10 pr-4 py-2 bg-[var(--lk-surface)] border border-[var(--lk-border)] hover:border-[var(--lk-border-strong)] rounded-[10px] text-sm font-medium text-[var(--lk-ink)] focus:outline-none focus:ring-2 focus:ring-[var(--lk-primary)]/20 focus:border-[var(--lk-primary)] transition-all cursor-pointer"
                  value={dateFilter}
                  onChange={handleDateFilterChange}
                />
                <Calendar
                  size={16}
                  className="absolute left-3.5 top-[11px] pointer-events-none text-[var(--lk-ink-muted)]"
                />
              </div>
            </div>

            <div className="relative group">
              <label className="text-[11px] font-bold text-[var(--lk-ink-muted)] uppercase tracking-wider mb-1.5 block">
                {t('finance:approvePembayaran.sortByTime')}
              </label>
              <select
                className="w-full px-4 pl-10 py-2.5 bg-[var(--lk-surface)] border border-[var(--lk-border)] hover:border-[var(--lk-border-strong)] rounded-[10px] text-sm font-medium text-[var(--lk-ink)] focus:outline-none focus:ring-2 focus:ring-[var(--lk-primary)]/20 focus:border-[var(--lk-primary)] appearance-none transition-all cursor-pointer"
                value={orderBy}
                onChange={handleSortChange}
              >
                <option value="updatedAt:desc">{t('finance:approvePembayaran.newestFirst')}</option>
                <option value="updatedAt:asc">{t('finance:approvePembayaran.oldestFirst')}</option>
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

      <DataTable
        title={t('finance:approvePembayaran.title')}
        columns={columns}
        data={tagihans}
        isLoading={isLoading}
        serverSide={true}
        searchTerm={search}
        onSearchChange={handleSearchChange}
        page={page}
        totalPages={meta?.totalPages || 1}
        onPageChange={handlePageChange}
      />

      <FilePreviewModal
        isOpen={!!previewImage}
        onClose={() => setPreviewImage(null)}
        url={previewImage}
        title={t('finance:approvePembayaran.proofPreviewTitle')}
      />
    </div>
  );
};

export default ApprovePembayaran;