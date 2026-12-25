import { Fragment, useEffect, useMemo, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import PageSummaryCard from '../../components/shared/PageSummaryCard';
import { summarizePaymentQueue } from '../../utils/pageSummaries';
import PageLoader from '../PageLoader';
import FilePreviewModal from '../../components/shared/FilePreviewModal';
import BuktiFileThumbnail from '../../components/shared/BuktiFileThumbnail';
import { formatDate, formatRupiah } from '../../utils/formatters';
import {
  Clock,
  CheckCircle2,
  Filter,
  ChevronDown,
  ChevronUp,
  ChevronLeft,
  ChevronRight,
  UploadCloud,
  FileDown,
  Landmark,
  Undo2,
  Wallet,
} from 'lucide-react';
import BsiBatchPaymentPreviewModal from '../../components/finance/BsiBatchPaymentPreviewModal';
import {
  BSI_DEFAULT_SOURCE_ACCOUNT,
  buildBankKprBsiBatchRows,
  createDefaultBsiBatchHeader,
  type BsiBatchHeader,
  type BsiBatchPaymentRow,
} from '../../utils/bsiBatchPayment';
import {
  useBayarBankKprPembayaran,
  useGetBankKprPembayaranList,
  useSetBankKprBsiCmsDilaporkan,
} from '../../hooks/queries/useBankKprPembayaran';
import { handleApiError } from '../../utils/errorHandler';
import { useToast } from '../../context/ToastContext';
import {
  BANK_KPR_JENIS_UI_COLOR,
  BANK_KPR_PEMBAYARAN_JENIS_LABEL,
  formatKavlingLabel,
  getBankKprDisplayName,
  type BankKprPembayaranJenis,
} from '../../utils/bankKprPembayaran';
import type { BankKprPembayaranData } from '../../services/bankKprPembayaran.service';

interface PenjualanGroup {
  penjualanId: number;
  noTransaksi: string;
  customerNama: string;
  kavlingLabel: string;
  perumahanNama: string;
  bankNama: string | null;
  bankRekening: string | null;
  items: BankKprPembayaranData[];
  menungguCount: number;
}

const thParentClass =
  'px-4 py-2.5 text-left text-[10px] font-bold text-slate-500 uppercase tracking-wide bg-slate-50 border-b border-slate-200 whitespace-nowrap';
const tdParentClass = 'px-4 py-3 text-sm text-slate-800 align-middle border-b border-slate-100';

const JENIS_ORDER: Record<BankKprPembayaranJenis, number> = {
  BIAYA_KPR: 0,
  BIAYA_APPRAISAL: 1,
};

const PAGE_SIZE_OPTIONS = [10, 25, 50, 100] as const;
const DEFAULT_PAGE_SIZE = 10;

const BayarBankKprPembayaran = () => {
  const { t } = useTranslation(['finance', 'enums', 'common']);
  const toast = useToast();
  const [searchParams, setSearchParams] = useSearchParams();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [uploadTarget, setUploadTarget] = useState<BankKprPembayaranData | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [isFilterExpanded, setIsFilterExpanded] = useState(true);
  const [expandedPenjualanIds, setExpandedPenjualanIds] = useState<Set<number>>(new Set());
  const [selectedIds, setSelectedIds] = useState<Set<number>>(new Set());
  const [bsiPreviewOpen, setBsiPreviewOpen] = useState(false);
  const [bsiPreviewRows, setBsiPreviewRows] = useState<BsiBatchPaymentRow[]>([]);
  const [bsiPreviewHeader, setBsiPreviewHeader] = useState<BsiBatchHeader>(
    createDefaultBsiBatchHeader(),
  );

  const page = Number(searchParams.get('page')) || 1;
  const search = searchParams.get('search') || '';
  const statusFilter = searchParams.get('status') ?? 'ALL';
  const limitParam = Number(searchParams.get('limit'));
  const limit = (PAGE_SIZE_OPTIONS as readonly number[]).includes(limitParam)
    ? limitParam
    : DEFAULT_PAGE_SIZE;

  const { data: response, isLoading } = useGetBankKprPembayaranList({
    page,
    limit,
    search: search || undefined,
    status: statusFilter === 'ALL' ? 'ALL' : (statusFilter as 'MENUNGGU_PEMBAYARAN' | 'SUDAH_DIBAYAR'),
  });

  const items = useMemo(() => response?.items ?? [], [response?.items]);
  const meta = response?.meta;

  const { data: summaryResponse } = useGetBankKprPembayaranList({
    page: 1,
    limit: 500,
    status: 'ALL',
  });
  const kprPaymentSummary = useMemo(
    () =>
      summarizePaymentQueue(
        summaryResponse?.items ?? [],
        'MENUNGGU_PEMBAYARAN',
        'SUDAH_DIBAYAR',
      ),
    [summaryResponse?.items],
  );

  const bayarMutation = useBayarBankKprPembayaran();
  const bsiCmsMutation = useSetBankKprBsiCmsDilaporkan();

  const penjualanGroups = useMemo((): PenjualanGroup[] => {
    const map = new Map<number, PenjualanGroup>();
    for (const row of items) {
      const existing = map.get(row.penjualanId);
      if (existing) {
        existing.items.push(row);
        if (row.status === 'MENUNGGU_PEMBAYARAN') existing.menungguCount += 1;
      } else {
        const kavling = row.penjualan?.kavling;
        const penjualan = row.penjualan;
        map.set(row.penjualanId, {
          penjualanId: row.penjualanId,
          noTransaksi: penjualan?.noTransaksi ?? `#${row.penjualanId}`,
          customerNama: penjualan?.customer?.nama ?? '-',
          kavlingLabel: kavling
            ? formatKavlingLabel(kavling.blok, kavling.nomorUnit)
            : '-',
          perumahanNama: kavling?.perumahan?.nama ?? '-',
          bankNama: penjualan ? getBankKprDisplayName(penjualan) : null,
          bankRekening: penjualan?.bankKprNoRekening ?? null,
          items: [row],
          menungguCount: row.status === 'MENUNGGU_PEMBAYARAN' ? 1 : 0,
        });
      }
    }
    return Array.from(map.values()).sort((a, b) => a.noTransaksi.localeCompare(b.noTransaksi));
  }, [items]);

  const selectedItems = useMemo(
    () => items.filter((row) => selectedIds.has(row.id)),
    [items, selectedIds],
  );

  const toggleSelect = (id: number) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const toggleSelectGroup = (groupItems: BankKprPembayaranData[], checked: boolean) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      for (const row of groupItems) {
        if (checked) next.add(row.id);
        else next.delete(row.id);
      }
      return next;
    });
  };

  const clearSelection = () => setSelectedIds(new Set());

  const selectedBsiReportedCount = useMemo(
    () => selectedItems.filter((row) => row.bsiCmsDilaporkan).length,
    [selectedItems],
  );

  const handleMarkBsiCmsDilaporkan = async (ids: number[]) => {
    if (ids.length === 0) return;
    try {
      await bsiCmsMutation.mutateAsync({ ids, dilaporkan: true });
    } catch (error) {
      toast.error(handleApiError(error).message ?? t('finance:common.errorGeneric'));
    }
  };

  const handleUnmarkBsiCmsDilaporkan = async () => {
    const ids = selectedItems.filter((row) => row.bsiCmsDilaporkan).map((row) => row.id);
    if (ids.length === 0) return;
    try {
      await bsiCmsMutation.mutateAsync({ ids, dilaporkan: false });
    } catch (error) {
      toast.error(handleApiError(error).message ?? t('finance:common.errorGeneric'));
    }
  };

  const openBsiBatchPreview = () => {
    if (selectedItems.length === 0) return;
    const rows = buildBankKprBsiBatchRows(selectedItems, {
      sourceAcct: BSI_DEFAULT_SOURCE_ACCOUNT,
    });
    setBsiPreviewRows(rows);
    setBsiPreviewHeader(createDefaultBsiBatchHeader());
    setBsiPreviewOpen(true);
  };

  const toggleExpand = (penjualanId: number) => {
    setExpandedPenjualanIds((prev) => {
      const next = new Set(prev);
      if (next.has(penjualanId)) next.delete(penjualanId);
      else next.add(penjualanId);
      return next;
    });
  };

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

  const handleStatusFilterChange = (e: React.ChangeEvent<HTMLSelectElement>) => {
    setSearchParams((prev) => {
      prev.set('status', e.target.value);
      prev.set('page', '1');
      return prev;
    });
  };

  useEffect(() => {
    setExpandedPenjualanIds(new Set());
  }, [page, limit, search, statusFilter]);

  const totalPages = meta?.totalPages ?? 1;

  const pageNumbers = useMemo(() => {
    const delta = 1;
    const range: (number | string)[] = [];
    for (let i = Math.max(2, page - delta); i <= Math.min(totalPages - 1, page + delta); i++) {
      range.push(i);
    }
    if (page - delta > 2) range.unshift('...');
    if (page + delta < totalPages - 1) range.push('...');
    range.unshift(1);
    if (totalPages > 1) range.push(totalPages);
    return range;
  }, [page, totalPages]);

  const openUpload = (row: BankKprPembayaranData) => {
    setUploadTarget(row);
    fileInputRef.current?.click();
  };

  const handleFileSelected = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file || !uploadTarget) return;

    if (!file.type.startsWith('image/') && file.type !== 'application/pdf') {
      toast.error(t('finance:common.invalidFileType'));
      return;
    }

    try {
      await bayarMutation.mutateAsync({ id: uploadTarget.id, file });
      toast.success(t('finance:bayarKpr.paymentSuccess'));
    } catch (error) {
      toast.error(handleApiError(error).message ?? t('finance:common.errorGeneric'));
    } finally {
      setUploadTarget(null);
    }
  };

  const renderItemRow = (row: BankKprPembayaranData) => {
    const colors = BANK_KPR_JENIS_UI_COLOR[row.jenis];
    const paid = row.status === 'SUDAH_DIBAYAR';
    const checked = selectedIds.has(row.id);

    return (
      <tr
        key={row.id}
        className={`border-t border-slate-100 ${colors.row} ${row.bsiCmsDilaporkan ? 'ring-1 ring-inset ring-sky-200' : ''}`}
      >
        <td className="px-4 py-2.5 w-10" onClick={(e) => e.stopPropagation()}>
          <input
            type="checkbox"
            checked={checked}
            onChange={() => toggleSelect(row.id)}
            className="w-4 h-4 rounded border-slate-300 text-blue-600 focus:ring-[#14332D]"
            aria-label={t('finance:common.selectPayment', { label: BANK_KPR_PEMBAYARAN_JENIS_LABEL[row.jenis] })}
          />
        </td>
        <td className="px-4 py-2.5">
          <span
            className={`inline-flex px-2 py-0.5 text-[9px] font-bold uppercase rounded border ${colors.badge}`}
          >
            {BANK_KPR_PEMBAYARAN_JENIS_LABEL[row.jenis]}
          </span>
        </td>
        <td className={`px-4 py-2.5 text-sm font-bold ${colors.text} whitespace-nowrap`}>
          {formatRupiah(row.nominal)}
        </td>
        <td className="px-4 py-2.5 text-xs text-slate-500">{formatDate(row.createdAt)}</td>
        <td className="px-4 py-2.5">
          <div className="flex flex-col gap-1">
            {paid ? (
              <span className="flex items-center gap-1 px-2 py-0.5 text-[9px] font-bold uppercase bg-green-100 text-green-700 rounded w-fit">
                <CheckCircle2 size={10} /> {t('finance:common.statusPaid')}
              </span>
            ) : (
              <span className="flex items-center gap-1 px-2 py-0.5 text-[9px] font-bold uppercase bg-yellow-100 text-yellow-700 rounded w-fit">
                <Clock size={10} /> {t('finance:common.statusWaiting')}
              </span>
            )}
            {row.bsiCmsDilaporkan && (
              <span
                className="flex items-center gap-1 px-2 py-0.5 text-[9px] font-bold uppercase bg-sky-100 text-sky-800 rounded w-fit"
                title={
                  row.bsiCmsDilaporkanAt
                    ? t('finance:common.bsiReportedAt', { date: formatDate(row.bsiCmsDilaporkanAt) })
                    : t('finance:common.bsiReportedTitle')
                }
              >
                <Landmark size={10} /> {t('finance:common.bsiBadge')}
              </span>
            )}
          </div>
        </td>
        <td className="px-4 py-2.5">
          {row.buktiPembayaran ? (
            <BuktiFileThumbnail
              url={row.buktiPembayaran}
              onClick={() => setPreviewUrl(row.buktiPembayaran!)}
              className="w-12 h-8"
            />
          ) : (
            <span className="text-slate-400 text-xs">—</span>
          )}
        </td>
        <td className="px-4 py-2.5">
          {!paid && (
            <button
              type="button"
              title={t('finance:common.addProofTooltip')}
              onClick={() => openUpload(row)}
              disabled={bayarMutation.isPending}
              className="flex items-center gap-1 px-2.5 py-1 text-[9px] font-bold uppercase bg-slate-900 text-white rounded-lg hover:bg-black disabled:opacity-50 whitespace-nowrap"
            >
              <UploadCloud size={11} />
            </button>
          )}
        </td>
      </tr>
    );
  };

  if (isLoading) return <PageLoader />;

  return (
    <div className="space-y-6 animate-in fade-in duration-500">
      <PageSummaryCard
        title={t('finance:bayarKpr.summaryTitle')}
        subtitle={t('finance:bayarKpr.summarySubtitle')}
        headerIcon={Landmark}
        items={[
          { value: kprPaymentSummary.total, label: t('finance:common.totalSubmissions'), icon: Wallet },
          {
            value: kprPaymentSummary.menunggu,
            label: t('finance:common.waitingPayShort'),
            icon: Clock,
            iconBgClassName: 'bg-amber-50',
            iconClassName: 'text-amber-600',
            valueClassName: 'text-amber-700',
            borderHoverClassName: 'hover:border-amber-300',
          },
          {
            value: kprPaymentSummary.sudahBayar,
            label: t('finance:common.paid'),
            icon: CheckCircle2,
            iconBgClassName: 'bg-emerald-50',
            iconClassName: 'text-emerald-600',
            valueClassName: 'text-emerald-700',
            borderHoverClassName: 'hover:border-emerald-300',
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

      <div className="flex flex-wrap gap-3 text-[10px] font-bold uppercase">
        {(Object.keys(BANK_KPR_JENIS_UI_COLOR) as BankKprPembayaranJenis[]).map((jenis) => (
          <span
            key={jenis}
            className={`inline-flex px-2 py-1 rounded border ${BANK_KPR_JENIS_UI_COLOR[jenis].badge}`}
          >
            {BANK_KPR_PEMBAYARAN_JENIS_LABEL[jenis]}
          </span>
        ))}
      </div>

      <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden shadow-sm">
        <button
          type="button"
          onClick={() => setIsFilterExpanded(!isFilterExpanded)}
          className="w-full flex items-center justify-between px-5 py-3 bg-slate-50 border-b border-slate-100"
        >
          <span className="flex items-center gap-2 text-sm font-bold text-slate-700">
            <Filter size={16} /> {t('finance:common.filter')}
          </span>
          {isFilterExpanded ? <ChevronUp size={16} /> : <ChevronDown size={16} />}
        </button>
        {isFilterExpanded && (
          <div className="p-4 grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="text-[10px] font-bold text-slate-500 uppercase">{t('finance:common.status')}</label>
              <select
                value={statusFilter}
                onChange={handleStatusFilterChange}
                className="mt-1 w-full px-3 py-2 border border-slate-200 rounded-lg text-sm"
              >
                <option value="ALL">{t('finance:common.all')}</option>
                <option value="MENUNGGU_PEMBAYARAN">{t('finance:common.waitingPayment')}</option>
                <option value="SUDAH_DIBAYAR">{t('finance:common.paid')}</option>
              </select>
            </div>
            <div>
              <label className="text-[10px] font-bold text-slate-500 uppercase">
                {t('finance:bayarKpr.searchLabel')}
              </label>
              <input
                type="text"
                defaultValue={search}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') handleSearchChange((e.target as HTMLInputElement).value);
                }}
                placeholder={t('finance:common.searchPlaceholder')}
                className="mt-1 w-full px-3 py-2 border border-slate-200 rounded-lg text-sm"
              />
            </div>
          </div>
        )}
      </div>

      {selectedIds.size > 0 && (
        <div className="sticky top-2 z-20 flex flex-wrap items-center justify-between gap-3 px-4 py-3 bg-blue-900 text-white rounded-xl shadow-lg">
          <span className="text-sm font-semibold">{t('finance:common.selectedCount', { count: selectedIds.size })}</span>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={clearSelection}
              className="px-3 py-1.5 text-[10px] font-bold uppercase border border-white/30 rounded-lg hover:bg-white/10"
            >
              {t('finance:common.clearSelection')}
            </button>
            {selectedBsiReportedCount > 0 && (
              <button
                type="button"
                onClick={handleUnmarkBsiCmsDilaporkan}
                disabled={bsiCmsMutation.isPending}
                className="flex items-center gap-1.5 px-3 py-1.5 text-[10px] font-bold uppercase border border-white/30 rounded-lg hover:bg-white/10 disabled:opacity-50"
              >
                <Undo2 size={14} />
                {t('finance:common.cancelBsiReport')}
                {selectedBsiReportedCount < selectedIds.size
                  ? ` (${selectedBsiReportedCount})`
                  : ''}
              </button>
            )}
            <button
              type="button"
              onClick={openBsiBatchPreview}
              className="flex items-center gap-1.5 px-3 py-1.5 text-[10px] font-bold uppercase bg-white text-blue-900 rounded-lg hover:bg-blue-50"
            >
              <FileDown size={14} />
              {t('finance:bsiBatch.convertButton')}
            </button>
          </div>
        </div>
      )}

      <div className="bg-[var(--lk-surface)] border border-[var(--lk-border)] rounded-[14px] overflow-hidden">
        <div className="px-5 py-4 border-b border-[var(--lk-border)]">
          <h2 className="text-lg font-bold text-[var(--lk-ink)]">{t('finance:bayarKpr.title')}</h2>
          <p className="text-xs text-[var(--lk-ink-muted)] mt-0.5">
            {t('finance:bayarKpr.subtitle')}
          </p>
        </div>

        {penjualanGroups.length === 0 ? (
          <p className="px-5 py-10 text-center text-sm text-slate-400">
            {t('finance:bayarKpr.emptyState')}
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[900px] border-collapse">
              <thead>
                <tr>
                  <th className={`${thParentClass} w-10`} aria-label={t('finance:common.openDetail')} />
                  <th className={thParentClass}>{t('finance:bayarKpr.parentCols.customer')}</th>
                  <th className={thParentClass}>{t('finance:bayarKpr.parentCols.kavling')}</th>
                  <th className={thParentClass}>{t('finance:bayarKpr.parentCols.bankKpr')}</th>
                  <th className={thParentClass}>{t('finance:bayarKpr.parentCols.account')}</th>
                  <th className={`${thParentClass} text-center`}>{t('finance:bayarKpr.parentCols.waitingPay')}</th>
                  <th className={`${thParentClass} text-center`}>{t('finance:bayarKpr.parentCols.totalItems')}</th>
                </tr>
              </thead>
              <tbody>
                {penjualanGroups.map((group) => {
                  const expanded = expandedPenjualanIds.has(group.penjualanId);
                  const groupAllSelected =
                    group.items.length > 0 &&
                    group.items.every((item) => selectedIds.has(item.id));
                  const groupSomeSelected =
                    !groupAllSelected && group.items.some((item) => selectedIds.has(item.id));
                  return (
                    <Fragment key={group.penjualanId}>
                      <tr
                        className={`cursor-pointer transition-colors ${
                          expanded ? 'bg-blue-50/80' : 'bg-white hover:bg-slate-50'
                        }`}
                        onClick={() => toggleExpand(group.penjualanId)}
                      >
                        <td className={tdParentClass}>
                          <ChevronRight
                            size={18}
                            className={`text-slate-400 transition-transform ${expanded ? 'rotate-90 text-blue-600' : ''}`}
                          />
                        </td>
               
                        <td className={`${tdParentClass} font-medium text-slate-700 whitespace-nowrap`}>
                          {group.customerNama}
                        </td>
                        <td className={`${tdParentClass} text-xs text-slate-600 whitespace-nowrap`}>
                          <span title={group.perumahanNama}>{group.kavlingLabel}</span>
                        </td>
                        <td className={`${tdParentClass} text-xs font-medium text-slate-700 whitespace-nowrap`}>
                          {group.bankNama ?? (
                            <span className="text-amber-600 italic">-</span>
                          )}
                        </td>
                        <td className={`${tdParentClass} text-xs font-mono text-slate-600 whitespace-nowrap`}>
                          {group.bankRekening ?? (
                            <span className="text-amber-600 italic font-sans">-</span>
                          )}
                        </td>
                        <td className={`${tdParentClass} text-center`}>
                          {group.menungguCount > 0 ? (
                            <span className="inline-flex px-2.5 py-1 text-[10px] font-bold uppercase bg-amber-100 text-amber-800 rounded-md">
                              {group.menungguCount}
                            </span>
                          ) : (
                            <span className="text-xs text-slate-400">—</span>
                          )}
                        </td>
                        <td className={`${tdParentClass} text-center text-xs font-semibold text-slate-600`}>
                          {group.items.length}
                        </td>
                      </tr>
                      {expanded && (
                        <tr className="bg-slate-50/50">
                          <td colSpan={8} className="px-4 py-3 border-b border-slate-200">
                            <p className="text-[10px] font-bold text-slate-500 uppercase mb-2 tracking-wide">
                              {t('finance:common.detailPrefix', { ref: group.noTransaksi })}
                            </p>
                            <div className="overflow-x-auto rounded-lg border border-slate-200 bg-white">
                              <table className="w-full min-w-[680px]">
                                <thead>
                                  <tr className="bg-slate-50 text-[10px] font-bold text-slate-500 uppercase">
                                    <th className="px-4 py-2 w-10" onClick={(e) => e.stopPropagation()}>
                                      <input
                                        type="checkbox"
                                        checked={groupAllSelected}
                                        ref={(el) => {
                                          if (el) el.indeterminate = groupSomeSelected;
                                        }}
                                        onChange={(e) =>
                                          toggleSelectGroup(group.items, e.target.checked)
                                        }
                                        className="w-4 h-4 rounded border-slate-300 text-blue-600 focus:ring-[#14332D]"
                                        aria-label={t('finance:common.selectAll', { ref: group.noTransaksi })}
                                      />
                                    </th>
                                    <th className="px-4 py-2 text-left">{t('finance:bayarKpr.childCols.type')}</th>
                                    <th className="px-4 py-2 text-left">{t('finance:bayarKpr.childCols.amount')}</th>
                                    <th className="px-4 py-2 text-left">{t('finance:bayarKpr.childCols.createdDate')}</th>
                                    <th className="px-4 py-2 text-left">{t('finance:bayarKpr.childCols.status')}</th>
                                    <th className="px-4 py-2 text-left">{t('finance:bayarKpr.childCols.proof')}</th>
                                    <th className="px-4 py-2 text-left">{t('finance:bayarKpr.childCols.actions')}</th>
                                  </tr>
                                </thead>
                                <tbody>
                                  {group.items
                                    .sort(
                                      (a, b) =>
                                        JENIS_ORDER[a.jenis] - JENIS_ORDER[b.jenis] || a.id - b.id,
                                    )
                                    .map(renderItemRow)}
                                </tbody>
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

        {meta && (totalPages > 1 || penjualanGroups.length > 0) && (
          <div className="flex flex-col sm:flex-row items-center justify-between gap-4 px-5 py-3 border-t border-slate-100 bg-white">
            <div className="flex flex-wrap items-center gap-4">
              <span className="text-xs font-semibold text-slate-500">
                {t('finance:common.pageOf', { page, total: totalPages })}
                {meta.totalItems > 0 && (
                  <span className="text-slate-400 font-normal">
                    {' '}
                    {t('finance:common.paymentCountSuffix', { count: meta.totalItems })}
                  </span>
                )}
              </span>
              <label className="flex items-center gap-2 text-xs font-medium text-slate-500">
                <span className="whitespace-nowrap">{t('finance:common.perPage')}</span>
                <select
                  value={limit}
                  onChange={(e) => handlePageSizeChange(Number(e.target.value))}
                  className="px-2.5 py-1.5 bg-white border border-slate-200 rounded-lg text-xs font-semibold text-slate-800 focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-[#14332D] cursor-pointer shadow-sm"
                  aria-label={t('finance:common.rowsPerPageLabel')}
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
                  onClick={() => handlePageChange(page - 1)}
                  disabled={page === 1}
                  className="p-1.5 rounded-lg border border-slate-200 text-slate-500 hover:bg-slate-50 hover:text-slate-900 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
                  aria-label={t('finance:common.prevPageLabel')}
                >
                  <ChevronLeft size={16} />
                </button>
                {pageNumbers.map((num, idx) =>
                  num === '...' ? (
                    <span key={`ellipsis-${idx}`} className="px-2 text-slate-400 font-bold">
                      ...
                    </span>
                  ) : (
                    <button
                      key={num}
                      type="button"
                      onClick={() => handlePageChange(num as number)}
                      className={`min-w-[32px] h-8 flex items-center justify-center rounded-lg text-xs font-semibold transition-all cursor-pointer ${
                        page === num
                          ? 'bg-slate-900 text-white shadow-sm'
                          : 'text-slate-600 hover:bg-slate-100'
                      }`}
                    >
                      {num}
                    </button>
                  ),
                )}
                <button
                  type="button"
                  onClick={() => handlePageChange(page + 1)}
                  disabled={page === totalPages}
                  className="p-1.5 rounded-lg border border-slate-200 text-slate-500 hover:bg-slate-50 hover:text-slate-900 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
                  aria-label={t('finance:common.nextPageLabel')}
                >
                  <ChevronRight size={16} />
                </button>
              </div>
            )}
          </div>
        )}
      </div>

      <BsiBatchPaymentPreviewModal
        isOpen={bsiPreviewOpen}
        initialRows={bsiPreviewRows}
        initialHeader={bsiPreviewHeader}
        onClose={() => setBsiPreviewOpen(false)}
        onGenerated={handleMarkBsiCmsDilaporkan}
        referenceColumnLabel={t('finance:common.referenceColTransaction')}
      />

      <FilePreviewModal
        isOpen={!!previewUrl}
        onClose={() => setPreviewUrl(null)}
        url={previewUrl}
        title={t('finance:bayarKpr.proofPreviewTitle')}
      />
    </div>
  );
};

export default BayarBankKprPembayaran;
