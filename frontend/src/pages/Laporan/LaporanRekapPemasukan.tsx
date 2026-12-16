import { useEffect, useMemo, useState, type FormEvent, type ReactNode } from 'react';
import type { LucideIcon } from 'lucide-react';
import { useSearchParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import {
  AlertCircle,
  BarChart3,
  CheckCircle2,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  Filter,
  Landmark,
  Search,
  Wallet,
} from 'lucide-react';
import { useGetRekapPemasukanReport } from '../../hooks/queries/useRekapPemasukanReport';
import {
  reportService,
  type PemasukanTerbayarDetail,
  type RekapPemasukanDetailItem,
  type RekapPemasukanKategori,
  type RekapPemasukanKategoriKey,
  type RekapPemasukanTerbayarDetail,
} from '../../services/report.service';
import Select from '../../components/shared/Select';
import ReportPageLayout, { ReportSectionLabel } from '../../components/laporan/ReportPageLayout';
import ReportMetricCard from '../../components/laporan/ReportMetricCard';
import PembayaranTerbayarModal from '../../components/laporan/PembayaranTerbayarModal';
import { formatRupiah, formatTanpaDesimal } from '../../utils/formatters';
import { useDefaultPerumahanId } from '../../hooks/useDefaultPerumahanId';
import CustomerNameActionTd from '../../components/laporan/CustomerNameActionTd';
import { DashboardSkeleton } from '../../components/shared/Skeleton';
import QueryErrorState from '../../components/shared/QueryErrorState';
import { useToast } from '../../context/ToastContext';
import { handleApiError } from '../../utils/errorHandler';
import { useEnumLabel } from '../../utils/enumLabels';

const PAGE_SIZE_OPTIONS = [10, 25, 50, 100] as const;
const DEFAULT_PAGE_SIZE = 25;

const TABLE_COLUMN_KEYS = [
  'bookingFee',
  'dp',
  'cicilanCashBertahap',
  'cicilanDp',
  'cicilanRumah',
  'dpKpr',
  'cicilanKpr',
] as const;

type TableColumnKey = (typeof TABLE_COLUMN_KEYS)[number];

const TABLE_COLUMN_LABELS: Record<TableColumnKey, string> = {
  bookingFee: 'Booking',
  dp: 'DP',
  cicilanCashBertahap: 'Cic. Cash',
  cicilanDp: 'Cic. DP',
  cicilanRumah: 'Cic. Rumah',
  dpKpr: 'DP KPR',
  cicilanKpr: 'Penc. KPR',
};

function getRowTerbayarByColumn(
  row: RekapPemasukanDetailItem,
  column: TableColumnKey,
): PemasukanTerbayarDetail[] {
  return row.terbayar?.[column] ?? [];
}

function getAllRowTerbayar(row: RekapPemasukanDetailItem): PemasukanTerbayarDetail[] {
  if (!row.terbayar) return [];
  const all = TABLE_COLUMN_KEYS.flatMap((key) => row.terbayar[key]);
  const seen = new Set<number>();
  return all.filter((item) => {
    if (seen.has(item.tagihanId)) return false;
    seen.add(item.tagihanId);
    return true;
  });
}

function resolveKategoriKey(itemKey: string): RekapPemasukanKategoriKey | null {
  const valid: RekapPemasukanKategoriKey[] = [
    'bookingFee',
    'dp',
    'cicilanDp',
    'pencairanKpr',
    'cicilanCashBertahap',
    'dpKpr',
    'cicilanRumah',
    'dpCashBertahap',
  ];
  return valid.includes(itemKey as RekapPemasukanKategoriKey)
    ? (itemKey as RekapPemasukanKategoriKey)
    : null;
}
function normalizeRingkasan(
  ringkasan: RekapPemasukanKategori[],
  kprCicilan: RekapPemasukanKategori,
): RekapPemasukanKategori[] {
  return ringkasan.map((item) =>
    item.key === 'pencairanKpr'
      ? {
          ...kprCicilan,
          key: 'pencairanKpr',
          label: 'Pencairan KPR',
          calculable: true,
          note: undefined,
        }
      : item,
  );
}

function ReportAccordionTrigger({
  icon: Icon,
  label,
  trailing,
  isOpen,
  onClick,
}: {
  icon: LucideIcon;
  label: string;
  trailing?: ReactNode;
  isOpen: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="w-full flex items-center gap-2.5 px-5 py-3.5 text-left hover:bg-slate-50/60 transition-colors"
      aria-expanded={isOpen}
    >
      <Icon size={15} className="text-slate-400 shrink-0" strokeWidth={2} />
      <span className="text-[13px] font-bold text-slate-700">{label}</span>
      {trailing}
      <span className="ml-auto shrink-0">
        {isOpen ? (
          <ChevronUp size={16} className="text-slate-400" />
        ) : (
          <ChevronDown size={16} className="text-slate-400" />
        )}
      </span>
    </button>
  );
}

function getRowSchemeClass(caraPembayaran: string | null | undefined): string {
  if (caraPembayaran === 'KPR') return 'bg-[#EAF2F8]/50 hover:bg-[#EAF2F8]';
  if (caraPembayaran === 'CASH_BERTAHAP') return 'bg-[#FBF0E4]/60 hover:bg-[#FBF0E4]';
  return 'hover:bg-[#EFECE5]/40';
}

function KategoriValue({
  item,
  unavailableLabel,
}: {
  item: RekapPemasukanKategori;
  unavailableLabel: string;
}) {
  if (!item.calculable) {
    return (
      <div className="flex items-start gap-1.5">
        <AlertCircle size={14} className="text-[#9E5810] shrink-0 mt-0.5" aria-hidden="true" />
        <div>
          <p className="text-[13px] font-semibold text-[#6E7B77]">{unavailableLabel}</p>
          {item.note && (
            <p className="text-[10px] text-[#9E5810] mt-0.5 leading-snug">{item.note}</p>
          )}
        </div>
      </div>
    );
  }

  return (
    <p className="text-[15px] font-black text-[#1B6B4F] tabular-nums text-right">
      {formatRupiah(item.terbayar ?? 0)}
    </p>
  );
}

function SkemaTable({
  title,
  accentClass,
  items,
  onItemClick,
  defaultOpen = false,
}: {
  title: string;
  accentClass: string;
  items: RekapPemasukanKategori[];
  onItemClick?: (item: RekapPemasukanKategori) => void;
  defaultOpen?: boolean;
}) {
  const { t } = useTranslation('laporan');
  const [isOpen, setIsOpen] = useState(defaultOpen);
  const calculableTotal = items.reduce(
    (sum, item) => sum + (item.calculable ? (item.terbayar ?? 0) : 0),
    0,
  );

  return (
    <div className="bg-white rounded-[14px] border border-[#E2DDD3] overflow-hidden">
      <div className={`h-1 ${accentClass}`} />
      <button
        type="button"
        onClick={() => setIsOpen((v) => !v)}
        className="w-full flex items-center justify-between gap-3 px-5 py-3 border-b border-[#E2DDD3] text-left hover:bg-[#EFECE5]/40 transition-colors cursor-pointer"
        aria-expanded={isOpen}
      >
        <div className="min-w-0">
          <h3 className="text-[13px] font-black text-[#16221F] uppercase tracking-wide">
            {title}
          </h3>
          {!isOpen && calculableTotal > 0 && (
            <p className="text-[11px] font-semibold text-[#1B6B4F] tabular-nums mt-0.5">
              {formatRupiah(calculableTotal)}
            </p>
          )}
        </div>
        {isOpen ? (
          <ChevronUp size={16} className="shrink-0 text-[#6E7B77]" />
        ) : (
          <ChevronDown size={16} className="shrink-0 text-[#6E7B77]" />
        )}
      </button>
      {isOpen && (
        <table className="w-full text-[12px]">
          <thead>
            <tr className="border-b border-[#E2DDD3] bg-[#EFECE5]/60">
              <th className="py-2 px-5 text-left font-bold text-[#52605C] text-[10px] uppercase tracking-wider">
                {t('common.category')}
              </th>
              <th className="py-2 px-5 text-right font-bold text-[#52605C] text-[10px] uppercase tracking-wider">
                {t('common.paid')}
              </th>
            </tr>
          </thead>
          <tbody>
            {items.map((item) => {
              const clickable =
                !!onItemClick && item.calculable && (item.terbayar ?? 0) > 0;
              return (
                <tr
                  key={item.key}
                  onClick={clickable ? () => onItemClick(item) : undefined}
                  className={`border-b border-[#EFECE5] last:border-b-0 ${
                    clickable ? 'cursor-pointer hover:bg-[#EFECE5]/40' : ''
                  }`}
                  title={clickable ? t('rekapPemasukan.clickForDetail') : undefined}
                >
                  <td className="py-2.5 px-5">
                    <p className="font-bold text-[#16221F]">{item.label}</p>
                    {!item.calculable && item.note && (
                      <p className="text-[10px] text-[#9E5810] mt-0.5">{item.note}</p>
                    )}
                  </td>
                  <td className="py-2.5 px-5">
                    <KategoriValue item={item} unavailableLabel={t('rekapPemasukan.notAvailable')} />
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      )}
    </div>
  );
}

function ClickableAmountTd({
  amount,
  details,
  onOpen,
  className = '',
}: {
  amount: number;
  details: PemasukanTerbayarDetail[];
  onOpen: () => void;
  className?: string;
}) {
  const clickable = amount > 0 && details.length > 0;

  return (
    <td
      className={`py-2.5 px-3 text-right tabular-nums text-slate-700 ${className} ${
        clickable ? 'cursor-pointer hover:bg-slate-100/80 active:bg-slate-100' : ''
      }`}
      onClick={clickable ? onOpen : undefined}
      title={clickable ? 'Klik untuk lihat detail pembayaran' : undefined}
    >
      {amount > 0 ? (
        <span className={clickable ? 'font-semibold text-emerald-700 hover:underline' : ''}>
          {formatTanpaDesimal(amount)}
        </span>
      ) : (
        <span className="text-slate-400 text-[11px]">-</span>
      )}
    </td>
  );
}

function ClickableBookingTd({
  amount,
  details,
  onOpen,
}: {
  amount: number;
  details: PemasukanTerbayarDetail[];
  onOpen: () => void;
}) {
  const clickable = amount > 0 && details.length > 0;

  return (
    <td
      className={`py-2.5 px-3 text-center ${
        clickable ? 'cursor-pointer hover:bg-slate-100/80 active:bg-slate-100' : ''
      }`}
      onClick={clickable ? onOpen : undefined}
      title={clickable ? 'Klik untuk lihat detail pembayaran booking fee' : undefined}
    >
      {amount > 0 ? (
        <CheckCircle2
          size={18}
          className={`inline text-emerald-600 ${clickable ? 'hover:opacity-80' : ''}`}
          aria-label="Booking fee lunas"
        />
      ) : (
        <span className="text-slate-400 text-[11px]">-</span>
      )}
    </td>
  );
}

const LaporanRekapPemasukan = () => {
  const [searchParams, setSearchParams] = useSearchParams();

  const page = Number(searchParams.get('page')) || 1;
  const search = searchParams.get('search') || '';
  const limitParam = Number(searchParams.get('limit'));
  const limit = (PAGE_SIZE_OPTIONS as readonly number[]).includes(limitParam)
    ? limitParam
    : DEFAULT_PAGE_SIZE;
  const caraPembayaran = searchParams.get('caraPembayaran') || '';
  const blok = searchParams.get('blok') || '';
  const startDate = searchParams.get('startDate') || '';
  const endDate = searchParams.get('endDate') || '';

  const [filterDraft, setFilterDraft] = useState({
    caraPembayaran,
    blok,
    startDate,
    endDate,
  });
  const [searchInput, setSearchInput] = useState(search);
  const [isFilterOpen, setIsFilterOpen] = useState(false);
  const [isRingkasanOpen, setIsRingkasanOpen] = useState(false);
  const [isKategoriOpen, setIsKategoriOpen] = useState(false);
  const [isSkemaOpen, setIsSkemaOpen] = useState(false);
  const [modalDetails, setModalDetails] = useState<
    (PemasukanTerbayarDetail | RekapPemasukanTerbayarDetail)[]
  >([]);
  const [modalContext, setModalContext] = useState<{
    customerNama?: string;
    kavlingLabel?: string;
    jenisPembayaran: string;
    showCustomerPerItem: boolean;
  } | null>(null);

  const handleCloseModal = () => {
    setModalDetails([]);
    setModalContext(null);
  };

  const handleOpenKategoriModal = (
    item: RekapPemasukanKategori,
    kategoriTerbayar: Partial<
      Record<RekapPemasukanKategoriKey, RekapPemasukanTerbayarDetail[]>
    >,
  ) => {
    if (!item.calculable || (item.terbayar ?? 0) <= 0) return;
    const key = resolveKategoriKey(item.key);
    if (!key) return;
    const details = kategoriTerbayar[key] ?? [];
    if (details.length === 0) return;
    setModalDetails(details);
    setModalContext({
      jenisPembayaran: item.label,
      showCustomerPerItem: true,
    });
  };

  const handleOpenRowModal = (
    row: RekapPemasukanDetailItem,
    column: TableColumnKey | 'total',
  ) => {
    const jenisPembayaran =
      column === 'total' ? 'Semua Pembayaran' : TABLE_COLUMN_LABELS[column];
    const details =
      column === 'total' ? getAllRowTerbayar(row) : getRowTerbayarByColumn(row, column);
    if (details.length === 0) return;
    setModalDetails(details);
    setModalContext({
      customerNama: row.customerNama,
      kavlingLabel: row.kavlingLabel,
      jenisPembayaran,
      showCustomerPerItem: false,
    });
  };

  useEffect(() => {
    setFilterDraft({ caraPembayaran, blok, startDate, endDate });
  }, [caraPembayaran, blok, startDate, endDate]);

  useEffect(() => {
    setSearchInput(search);
  }, [search]);

  useEffect(() => {
    const timeoutId = setTimeout(() => {
      const next = searchInput.trim();
      if (next === search) return;
      setSearchParams((prev) => {
        if (next) prev.set('search', next);
        else prev.delete('search');
        prev.set('page', '1');
        return prev;
      });
    }, 400);
    return () => clearTimeout(timeoutId);
  }, [searchInput, search, setSearchParams]);

  const { perumahanId: defaultPerumahanId, isLoading: loadingPerumahan } =
    useDefaultPerumahanId();

  const queryParams = useMemo(
    () => ({
      ...(defaultPerumahanId ? { perumahanId: defaultPerumahanId } : {}),
      ...(caraPembayaran ? { caraPembayaran } : {}),
      ...(blok ? { blok } : {}),
      ...(startDate ? { startDate } : {}),
      ...(endDate ? { endDate } : {}),
      ...(search ? { search } : {}),
      page,
      limit,
    }),
    [defaultPerumahanId, caraPembayaran, blok, startDate, endDate, search, page, limit],
  );

  const {
    data: report,
    isLoading,
    isFetching,
    isError,
    error,
    refetch,
  } = useGetRekapPemasukanReport(queryParams, !!defaultPerumahanId);
  const { t } = useTranslation(['laporan', 'common']);
  const enumLabel = useEnumLabel();
  const toast = useToast();
  const [isExporting, setIsExporting] = useState(false);

  const caraBayarOptions = useMemo(
    () => [
      { value: '', label: t('laporan:common.all') },
      { value: 'CASH_KERAS', label: enumLabel('metodeBayar', 'CASH_KERAS') },
      { value: 'CASH_BERTAHAP', label: enumLabel('metodeBayar', 'CASH_BERTAHAP') },
      { value: 'KPR', label: enumLabel('metodeBayar', 'KPR') },
    ],
    [t, enumLabel],
  );

  const handleExportExcel = async () => {
    try {
      setIsExporting(true);
      await reportService.exportRekapPemasukanExcel(queryParams);
    } catch (err) {
      toast.error(handleApiError(err).message || t('common:errors.unexpected'));
    } finally {
      setIsExporting(false);
    }
  };

  const meta = report?.meta;
  const totalPages = meta?.totalPages ?? 1;
  const currentPage = meta?.page ?? page;
  const totalItems = meta?.totalItems ?? 0;

  const pageNumbers = useMemo(() => {
    const delta = 1;
    const range: (number | string)[] = [];
    for (
      let i = Math.max(2, currentPage - delta);
      i <= Math.min(totalPages - 1, currentPage + delta);
      i++
    ) {
      range.push(i);
    }
    if (currentPage - delta > 2) range.unshift('...');
    if (currentPage + delta < totalPages - 1) range.push('...');
    range.unshift(1);
    if (totalPages > 1) range.push(totalPages);
    return range;
  }, [currentPage, totalPages]);

  const handlePageChange = (newPage: number) => {
    setSearchParams((prev) => {
      if (newPage <= 1) prev.delete('page');
      else prev.set('page', String(newPage));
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

  const handleFilterSubmit = (e: FormEvent) => {
    e.preventDefault();
    setSearchParams((prev) => {
      if (filterDraft.caraPembayaran) {
        prev.set('caraPembayaran', filterDraft.caraPembayaran);
      } else {
        prev.delete('caraPembayaran');
      }
      if (filterDraft.blok.trim()) {
        prev.set('blok', filterDraft.blok.trim());
      } else {
        prev.delete('blok');
      }
      if (filterDraft.startDate) {
        prev.set('startDate', filterDraft.startDate);
      } else {
        prev.delete('startDate');
      }
      if (filterDraft.endDate) {
        prev.set('endDate', filterDraft.endDate);
      } else {
        prev.delete('endDate');
      }
      prev.set('page', '1');
      return prev;
    });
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

  const cashBertahapItems = report
    ? [
        report.cashBertahap.dp,
        ...(report.cashBertahap.cicilanRumah ? [report.cashBertahap.cicilanRumah] : []),
      ]
    : [];

  const ringkasanItems = report
    ? normalizeRingkasan(report.ringkasan, {
        ...report.kpr.cicilan,
        key: 'pencairanKpr',
        label: 'Pencairan KPR',
        calculable: true,
      }).filter((item) => item.key !== 'cicilanDp')
    : [];

  return (
    <ReportPageLayout
      title={t('laporan:rekapPemasukan.title')}
      subtitle={t('laporan:rekapPemasukan.subtitle')}
      icon={Wallet}
      onExportExcel={handleExportExcel}
      isExporting={isExporting}
    >
      <div className="bg-white rounded-[14px] border border-[#E2DDD3] overflow-hidden">
        {/* ── Filter ── */}
        <div className={report ? 'border-b border-[#E2DDD3] no-print' : 'no-print'}>
          <ReportAccordionTrigger
            icon={Filter}
            label={t('laporan:common.filterReport')}
            isOpen={isFilterOpen}
            onClick={() => setIsFilterOpen((v) => !v)}
          />

          {isFilterOpen && (
            <form
              onSubmit={handleFilterSubmit}
              className="px-5 pb-5 pt-2 border-t border-[#E2DDD3] bg-[#EFECE5]/30"
            >
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5 gap-4">
                <Select
                  label={t('laporan:common.paymentMethod')}
                  value={filterDraft.caraPembayaran}
                  onChange={(e) =>
                    setFilterDraft((p) => ({ ...p, caraPembayaran: e.target.value }))
                  }
                  options={caraBayarOptions}
                />
                <div>
                  <label className="block text-[11px] font-bold text-[#52605C] uppercase tracking-wider mb-1.5">
                    {t('laporan:common.block')}
                  </label>
                  <input
                    type="text"
                    value={filterDraft.blok}
                    onChange={(e) => setFilterDraft((p) => ({ ...p, blok: e.target.value }))}
                    placeholder={t('laporan:common.blockPlaceholder')}
                    className="w-full rounded-[10px] border border-[#C9C2B4] bg-white px-3 py-2 text-xs text-[#16221F] focus:outline-none focus:border-[#14332D]"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-[#52605C] uppercase tracking-wider mb-1.5">
                    {t('laporan:common.startDate')}
                  </label>
                  <input
                    type="date"
                    value={filterDraft.startDate}
                    onChange={(e) =>
                      setFilterDraft((p) => ({ ...p, startDate: e.target.value }))
                    }
                    className="w-full rounded-[10px] border border-[#C9C2B4] bg-white px-3 py-2 text-xs text-[#16221F] focus:outline-none focus:border-[#14332D]"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-[#52605C] uppercase tracking-wider mb-1.5">
                    {t('laporan:common.endDate')}
                  </label>
                  <input
                    type="date"
                    value={filterDraft.endDate}
                    onChange={(e) =>
                      setFilterDraft((p) => ({ ...p, endDate: e.target.value }))
                    }
                    className="w-full rounded-[10px] border border-[#C9C2B4] bg-white px-3 py-2 text-xs text-[#16221F] focus:outline-none focus:border-[#14332D]"
                  />
                </div>
                <div className="flex items-end">
                  <button
                    type="submit"
                    disabled={isFetching}
                    className="w-full rounded-[10px] bg-[#14332D] text-white text-xs font-semibold py-2.5 hover:bg-[#1D473F] disabled:opacity-60 transition-colors cursor-pointer"
                  >
                    {isFetching ? t('common:status.loading') : t('laporan:common.applyFilter')}
                  </button>
                </div>
              </div>
            </form>
          )}
        </div>

        {report && (
          <>
            {/* ── Ringkasan Utama ── */}
            <div className="border-b border-slate-100">
              <ReportAccordionTrigger
                icon={BarChart3}
                label={t('laporan:rekapPemasukan.mainSummary')}
                isOpen={isRingkasanOpen}
                onClick={() => setIsRingkasanOpen((v) => !v)}
                trailing={
                  !isRingkasanOpen ? (
                    <span className="text-[11px] font-semibold text-[#1B6B4F] tabular-nums">
                      · {formatRupiah(report.totalTerima)}
                    </span>
                  ) : undefined
                }
              />

              {isRingkasanOpen && (
                <div className="px-5 pb-5 pt-2 border-t border-[#E2DDD3] bg-[#EFECE5]/30">
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                    <ReportMetricCard
                      label={t('laporan:rekapPemasukan.totalReceived')}
                      value={formatRupiah(report.totalTerima)}
                      hint={t('laporan:rekapPemasukan.totalReceivedHint')}
                      valueClassName="text-[#1B6B4F]"
                      tone="success"
                    />
                    <ReportMetricCard
                      label={t('laporan:rekapPemasukan.txCount')}
                      value={String(report.jumlahPenjualan)}
                      hint={t('laporan:rekapPemasukan.txCountHint')}
                    />
                    <ReportMetricCard
                      label="Booking Fee"
                      value={formatRupiah(
                        report.ringkasan.find((r) => r.key === 'bookingFee')?.terbayar ?? 0,
                      )}
                      valueClassName="text-[#23537D]"
                    />
                    <ReportMetricCard
                      label={t('laporan:common.dp')}
                      value={formatRupiah(
                        report.ringkasan.find((r) => r.key === 'dp')?.terbayar ?? 0,
                      )}
                      valueClassName="text-[#14332D]"
                    />
                  </div>
                </div>
              )}
            </div>

            {/* ── Semua Kategori Pemasukan ── */}
            <div className="border-b border-[#E2DDD3]">
              <ReportAccordionTrigger
                icon={Wallet}
                label={t('laporan:rekapPemasukan.allCategories')}
                isOpen={isKategoriOpen}
                onClick={() => setIsKategoriOpen((v) => !v)}
                trailing={
                  !isKategoriOpen ? (
                    <span className="text-[11px] font-semibold text-[#1B6B4F] tabular-nums">
                      · {formatRupiah(report.totalTerima)}
                    </span>
                  ) : undefined
                }
              />

              {isKategoriOpen && (
                <div className="px-5 pb-5 pt-2 border-t border-[#E2DDD3] bg-[#EFECE5]/30">
                  <div className="rounded-[12px] border border-[#E2DDD3] overflow-hidden bg-white">
                    <table className="w-full text-[12px]">
                      <thead>
                        <tr className="border-b border-[#E2DDD3] bg-[#EFECE5]/60">
                          <th className="py-2 px-5 text-left font-bold text-[#52605C] text-[10px] uppercase tracking-wider">
                            {t('laporan:common.category')}
                          </th>
                          <th className="py-2 px-5 text-right font-bold text-[#52605C] text-[10px] uppercase tracking-wider">
                            {t('laporan:common.paid')}
                          </th>
                        </tr>
                      </thead>
                      <tbody>
                        {ringkasanItems.map((item) => {
                          const clickable =
                            item.calculable &&
                            (item.terbayar ?? 0) > 0 &&
                            !!resolveKategoriKey(item.key) &&
                            (report.kategoriTerbayar?.[resolveKategoriKey(item.key)!]?.length ??
                              0) > 0;
                          return (
                            <tr
                              key={item.key}
                              onClick={
                                clickable
                                  ? () =>
                                      handleOpenKategoriModal(item, report.kategoriTerbayar ?? {})
                                  : undefined
                              }
                              className={`border-b border-[#EFECE5] last:border-b-0 ${
                                clickable ? 'cursor-pointer hover:bg-[#EFECE5]/40' : ''
                              }`}
                              title={clickable ? t('laporan:rekapPemasukan.clickForDetail') : undefined}
                            >
                              <td className="py-2.5 px-5">
                                <p className="font-bold text-[#16221F]">{item.label}</p>
                                {!item.calculable && item.note && (
                                  <p className="text-[10px] text-[#9E5810] mt-0.5">
                                    {item.note}
                                  </p>
                                )}
                              </td>
                              <td className="py-2.5 px-5">
                                <KategoriValue item={item} unavailableLabel={t('laporan:rekapPemasukan.notAvailable')} />
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}
            </div>

            {/* ── Rekap per Skema ── */}
            <div>
              <ReportAccordionTrigger
                icon={Landmark}
                label={t('laporan:rekapPemasukan.byScheme')}
                isOpen={isSkemaOpen}
                onClick={() => setIsSkemaOpen((v) => !v)}
              />

              {isSkemaOpen && (
                <div className="px-5 pb-5 pt-1 border-t border-slate-100 bg-slate-50/30">
                  <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
                    <SkemaTable
                      title="KPR"
                      accentClass="bg-gradient-to-r from-pink-400 to-rose-500"
                      items={[
                        report.kpr.dp,
                        {
                          ...report.kpr.cicilan,
                          key: 'pencairanKpr',
                          label: 'Pencairan KPR',
                          calculable: true,
                          note: undefined,
                        },
                      ]}
                      onItemClick={(item) =>
                        handleOpenKategoriModal(item, report.kategoriTerbayar ?? {})
                      }
                    />
                    <SkemaTable
                      title="Cash Bertahap"
                      accentClass="bg-gradient-to-r from-violet-400 to-purple-500"
                      items={cashBertahapItems}
                      onItemClick={(item) =>
                        handleOpenKategoriModal(item, report.kategoriTerbayar ?? {})
                      }
                    />
                  </div>
                </div>
              )}
            </div>
          </>
        )}
      </div>

      {report && (
        <>
          {/* ── Detail per Transaksi ── */}
          <section>
            <ReportSectionLabel>{t('laporan:rekapPemasukan.detailByTx')}</ReportSectionLabel>
            <div className="bg-white rounded-[14px] border border-[#E2DDD3] overflow-hidden">

              {/* Toolbar: search + legend */}
              <div className="p-4 border-b border-[#E2DDD3] no-print">
                <div className="relative max-w-md group">
                  <Search
                    size={16}
                    className="absolute left-3.5 top-1/2 -translate-y-1/2 text-[#6E7B77] group-focus-within:text-[#14332D] transition-colors"
                    aria-hidden="true"
                  />
                  <input
                    type="text"
                    value={searchInput}
                    onChange={(e) => setSearchInput(e.target.value)}
                    placeholder={t('laporan:rekapPemasukan.searchPlaceholder')}
                    className="w-full pl-10 pr-4 py-2 bg-white border border-[#C9C2B4] rounded-[10px] text-xs focus:outline-none focus:border-[#14332D] transition-all text-[#16221F] placeholder:text-[#6E7B77]"
                  />
                </div>
                <div className="flex flex-wrap items-center gap-x-5 gap-y-1.5 mt-2.5">
                  <p className="text-[11px] text-[#6E7B77] flex items-center gap-1.5">
                    <Landmark size={12} aria-hidden="true" />
                    {t('laporan:rekapPemasukan.tableHint')}
                  </p>
                  <div className="flex flex-wrap items-center gap-4 text-[11px] text-[#52605C]">
                    <span className="inline-flex items-center gap-1.5 font-medium">
                      <span className="w-3 h-3 rounded-sm bg-[#EAF2F8] border border-[#BDD6EA] shrink-0" />
                      {t('laporan:pemasukanPenjualan.legendKpr')}
                    </span>
                    <span className="inline-flex items-center gap-1.5 font-medium">
                      <span className="w-3 h-3 rounded-sm bg-[#FBF0E4] border border-[#F3D4A8] shrink-0" />
                      {t('laporan:pemasukanPenjualan.legendInstallment')}
                    </span>
                  </div>
                </div>
              </div>

              {report.items.length === 0 ? (
                <p className="text-sm text-slate-400 text-center py-10">
                  Tidak ada data untuk filter yang dipilih.
                </p>
              ) : (
                <div className="overflow-auto custom-scrollbar max-h-[65vh]">
                  <table className="w-full text-[12px] min-w-[1100px] border-collapse">
                    <thead className="sticky top-0 z-10 shadow-sm ring-1 ring-slate-100">
                      <tr className="border-b border-slate-200 bg-slate-50/95">
                        {[
                          { label: 'Customer', align: 'left' },
                          { label: 'Blok', align: 'left' },
                          { label: 'Pembiayaan', align: 'left' },
                          { label: 'Booking', align: 'center' },
                          { label: 'DP', align: 'right' },
                          { label: 'Cic. Cash', align: 'right' },
                          { label: 'Cic. DP', align: 'right' },
                          { label: 'Cic. Rumah', align: 'right' },
                          { label: 'DP KPR', align: 'right' },
                          { label: 'Penc. KPR', align: 'right' },
                          { label: 'Total', align: 'right' },
                        ].map((h) => (
                          <th
                            key={h.label}
                            className={`py-2.5 px-3 font-bold text-slate-500 text-[10px] uppercase tracking-wider ${
                              h.align === 'right'
                                ? 'text-right'
                                : h.align === 'center'
                                  ? 'text-center'
                                  : 'text-left'
                            }`}
                          >
                            {h.label}
                          </th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      {report.items.map((row) => (
                        <tr
                          key={row.penjualanId}
                          className={`border-b border-slate-50 align-top transition-colors ${getRowSchemeClass(row.caraPembayaran)}`}
                        >
                          {/* ← CustomerNameActionTd menggantikan td biasa */}
                          <CustomerNameActionTd customerNama={row.customerNama} />

                          <td className="py-2.5 px-3 text-slate-600 border-r border-slate-100">
                            <p className="font-medium">{row.kavlingLabel}</p>
                          </td>
                          <td className="py-2.5 px-3 text-slate-500">{row.pembiayaan ?? '-'}</td>

                          <ClickableBookingTd
                            amount={row.bookingFee}
                            details={getRowTerbayarByColumn(row, 'bookingFee')}
                            onOpen={() => handleOpenRowModal(row, 'bookingFee')}
                          />

                          {TABLE_COLUMN_KEYS.filter((key) => key !== 'bookingFee').map((columnKey) => (
                            <ClickableAmountTd
                              key={columnKey}
                              amount={row[columnKey]}
                              details={getRowTerbayarByColumn(row, columnKey)}
                              onOpen={() => handleOpenRowModal(row, columnKey)}
                            />
                          ))}

                          <ClickableAmountTd
                            amount={row.totalTerima}
                            details={getAllRowTerbayar(row)}
                            onOpen={() => handleOpenRowModal(row, 'total')}
                            className="font-bold text-emerald-700"
                          />
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}

              {/* ── Pagination ── */}
              {totalItems > 0 && (
                <div className="flex flex-col sm:flex-row items-center justify-between gap-4 px-5 py-3 border-t border-[#E2DDD3] bg-white no-print">
                  <div className="flex flex-wrap items-center gap-4">
                    <span className="text-xs font-semibold text-[#52605C] tabular-nums">
                      {t('common:table.pageOf', { page: currentPage, totalPages })}
                      <span className="text-[#6E7B77] font-normal">
                        {' '}
                        · {totalItems} {t('laporan:rekapPemasukan.txLabel')}
                      </span>
                    </span>
                    <label className="flex items-center gap-2 text-xs font-medium text-[#52605C]">
                      <span className="whitespace-nowrap">{t('common:table.rowsPerPage')}</span>
                      <select
                        value={limit}
                        onChange={(e) => handlePageSizeChange(Number(e.target.value))}
                        className="px-2.5 py-1.5 bg-white border border-[#C9C2B4] rounded-lg text-xs font-semibold text-[#16221F] focus:outline-none focus:border-[#14332D] cursor-pointer"
                        aria-label={t('common:table.rowsPerPage')}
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
                        onClick={() => handlePageChange(Math.max(1, currentPage - 1))}
                        disabled={currentPage === 1}
                        className="p-1.5 rounded-lg border border-[#C9C2B4] text-[#52605C] hover:bg-[#EFECE5] hover:text-[#16221F] disabled:opacity-50 disabled:cursor-not-allowed transition-colors cursor-pointer"
                        aria-label={t('common:actions.previous')}
                      >
                        <ChevronLeft size={16} />
                      </button>
                      {pageNumbers.map((num, idx) =>
                        num === '...' ? (
                          <span
                            key={`ellipsis-${idx}`}
                            className="px-2 text-[#6E7B77] font-bold"
                          >
                            ...
                          </span>
                        ) : (
                          <button
                            key={num}
                            type="button"
                            onClick={() => handlePageChange(num as number)}
                            className={`min-w-[32px] h-8 flex items-center justify-center rounded-lg text-xs font-semibold transition-all cursor-pointer tabular-nums ${
                              currentPage === num
                                ? 'bg-[#14332D] text-white'
                                : 'text-[#52605C] hover:bg-[#EFECE5]'
                            }`}
                          >
                            {num}
                          </button>
                        ),
                      )}
                      <button
                        type="button"
                        onClick={() => handlePageChange(Math.min(totalPages, currentPage + 1))}
                        disabled={currentPage === totalPages}
                        className="p-1.5 rounded-lg border border-[#C9C2B4] text-[#52605C] hover:bg-[#EFECE5] hover:text-[#16221F] disabled:opacity-50 disabled:cursor-not-allowed transition-colors cursor-pointer"
                        aria-label={t('common:actions.next')}
                      >
                        <ChevronRight size={16} />
                      </button>
                    </div>
                  )}
                </div>
              )}
            </div>
          </section>
        </>
      )}

      <PembayaranTerbayarModal
        isOpen={modalDetails.length > 0}
        onClose={handleCloseModal}
        details={modalDetails}
        customerNama={modalContext?.customerNama}
        kavlingLabel={modalContext?.kavlingLabel}
        jenisPembayaran={modalContext?.jenisPembayaran}
        showCustomerPerItem={modalContext?.showCustomerPerItem}
      />
    </ReportPageLayout>
  );
};

export default LaporanRekapPemasukan;