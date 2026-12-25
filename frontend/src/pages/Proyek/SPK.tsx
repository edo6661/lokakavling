import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import i18n from '../../i18n';
import { useToast } from '../../context/ToastContext';
import { useConfirm } from '../../context/ConfirmContext';
import {
  FileText,
  X,
  ExternalLink,
  ChevronDown,
  ChevronRight,
  ArrowUpDown,
  Plus,
  Search,
  Building2,
  Layers,
  Eye,
  Edit2,
  Trash2,
  ArrowRightLeft,
  FileSpreadsheet,
} from 'lucide-react';
import DataTable from "../../components/shared/DataTable";
import Modal from "../../components/shared/Modal";
import Input from "../../components/shared/Input";
import CurrencyInput from "../../components/shared/CurrencyInput";
import Select from "../../components/shared/Select";
import FileInput from "../../components/shared/FileInput";
import { getTodayWibString } from "../../utils/wibDate";
import PageLoader from "../PageLoader";
import { formatRupiah, formatDate, formatTanpaDesimal } from "../../utils/formatters";
import { openAuthFileInNewTab } from "../../utils/fileUrl";
import { handleApiError } from '../../utils/errorHandler';
import { useAuth } from "../../context/AuthContext";
import { usePermission } from "../../hooks/usePermission";
import { useGetKavlings } from "../../hooks/queries/useKavling";
import { useGetMandors } from "../../hooks/queries/useProgressProyek";
import { useGetBankRekening } from "../../hooks/queries/useBankRekening";
import {
  useCreateSpk,
  useDeleteSpk,
  useGetSpk,
  useGetSpkPaginated,
  useUpdateSpk,
} from "../../hooks/queries/useSpk";
import {
  spkService,
  type GetSpkParams,
  type SpkApprovalStatus,
  type SpkData,
  type SpkTerminSchemeKey,
  type SpkCustomTerminStep,
} from '../../services/spk.service';
import {
  SPK_RUMAH_TERMIN_SCHEME_OPTIONS,
  getSpkTerminSchemeLabel,
  validateCustomTerminConfig,
} from '../../utils/spkTerminScheme';
import { CustomTerminBuilder } from '../../components/proyek/CustomTerminBuilder';
import SpkPembayaranPanel from '../../components/proyek/SpkPembayaranPanel';
import SpkInfrastrukturPanel from './SpkInfrastrukturPanel';
import CollapsibleDetailSection from '../../components/shared/CollapsibleDetailSection';
import type { SpkKavlingItem } from '../../services/spk.service';
import type { KavlingData } from '../../services/kavling.service';
import type { BankRekeningPt } from '../../services/bankRekening.service';

interface SpkFormState {
  noSpk: string;
  tanggalSpk: string;
  judulPekerjaan: string;
  nilaiKontrak: number | '';
  bankRekeningPtId: number | '';
  progressOverride: number | '';
  notesPekerjaan: string;
  jatuhTempo: string;
  mandorId: number | '';
  kavlingIds: number[];
  terminScheme: SpkTerminSchemeKey;
  terminConfig: SpkCustomTerminStep[];
  fileSpk: File | null;
  existingFileSpk: string | null;
  fileRab: File | null;
  existingFileRab: string | null;
}

interface KavlingSpkAssignment {
  spkId: number;
  noSpk: string;
  mandorUsername: string;
}

interface KavlingPickerRow {
  kavlingId: number;
  blok: string;
  nomorUnit: string;
  luasTanah: number;
  luasBangunan: number;
  customerNama: string;
  disabled: boolean;
  transferable?: boolean;
  handledBy?: KavlingSpkAssignment;
}

interface KavlingBlokGroup {
  blok: string;
  units: KavlingPickerRow[];
}

interface GroupedSpkByMandor {
  id: number;
  mandorId: number;
  mandorUsername: string;
  jumlahSpk: number;
  totalKavling: number;
  totalNilaiKontrak: number;
  totalSudahDibayar: number;
  totalSisaNilai: number;
  spkSelesai: number;
  records: SpkData[];
}

type BlokSelectionState = 'none' | 'partial' | 'all';

const getSelectableUnitIds = (units: KavlingPickerRow[], includeTransferable = false) =>
  units
    .filter((u) => !u.disabled || (includeTransferable && u.transferable))
    .map((u) => u.kavlingId);

const getBlokSelectionState = (
  units: KavlingPickerRow[],
  selectedIds: number[],
  includeTransferable = false,
): BlokSelectionState => {
  const selectable = getSelectableUnitIds(units, includeTransferable);
  if (selectable.length === 0) return 'none';
  const selectedCount = selectable.filter((id) => selectedIds.includes(id)).length;
  if (selectedCount === 0) return 'none';
  if (selectedCount === selectable.length) return 'all';
  return 'partial';
};

interface BlokCheckboxProps {
  checked: boolean;
  indeterminate: boolean;
  disabled?: boolean;
  onChange: () => void;
}

const BlokCheckbox = ({ checked, indeterminate, disabled, onChange }: BlokCheckboxProps) => {
  const ref = useRef<HTMLInputElement>(null);
  useEffect(() => {
    if (ref.current) ref.current.indeterminate = indeterminate;
  }, [indeterminate]);
  return (
    <input
      ref={ref}
      type="checkbox"
      checked={checked}
      disabled={disabled}
      onChange={onChange}
      className="w-4 h-4 rounded border-gray-300 text-blue-600 shrink-0 disabled:cursor-not-allowed"
    />
  );
};

const todayIso = () => getTodayWibString();

const compareKavlingBlokUnit = (
  a: { blok: string; nomorUnit: string },
  b: { blok: string; nomorUnit: string },
) => {
  const blokCmp = a.blok.localeCompare(b.blok, undefined, { numeric: true, sensitivity: 'base' });
  if (blokCmp !== 0) return blokCmp;
  return a.nomorUnit.localeCompare(b.nomorUnit, undefined, { numeric: true, sensitivity: 'base' });
};

const SPK_KAVLING_COLLAPSED_COUNT = 1;

/** Tampilan 3 digit nomor urut SPK (mis. 016), bukan digit terakhir gabungan dengan tahun. */
/** Label singkat rekening PT di tabel (inisial perusahaan). */
const formatKsoShortLabel = (atasNama: string): string => {
  const words = atasNama
    .trim()
    .split(/\s+/)
    .filter((w) => !/^(pt|cv|kso|tbk)\.?$/i.test(w));
  const initials = words
    .map((w) => w.replace(/[^a-zA-Z0-9]/g, '').charAt(0).toUpperCase())
    .join('')
    .slice(0, 6);
  return initials || atasNama;
};

const formatShortNoSpk = (noSpk: string): string => {
  const trimmed = noSpk.trim();
  if (!trimmed) return '';

  const pad3 = (digits: string) => {
    const d = digits.replace(/\D/g, '');
    if (!d) return '';
    return d.length <= 3 ? d.padStart(3, '0') : d.slice(-3);
  };

  // Contoh: 016/2026, 16/2026 → ambil segmen sebelum /
  if (trimmed.includes('/')) {
    const head = pad3(trimmed.split('/')[0] ?? '');
    if (head) return head;
  }

  // Contoh: SPK-016, SPK 016 → grup digit nomor urut (bukan tahun 20xx)
  const digitGroups = trimmed.match(/\d+/g);
  if (digitGroups?.length) {
    const seq =
      digitGroups.find((g) => g.length >= 2 && g.length <= 3)
      ?? digitGroups.find((g) => g.length === 1)
      ?? digitGroups.find((g) => !(g.length === 4 && /^20\d{2}$/.test(g)))
      ?? digitGroups[0];
    const short = pad3(seq);
    if (short) return short;
  }

  return trimmed.slice(0, 3);
};

const formatKavlingItemLabel = (k: SpkKavlingItem) =>
  i18n.t('proyek:spk.kavlingSpecLine', { blok: k.blok, unit: k.nomorUnit, lt: k.luasTanah ?? 0, lb: k.luasBangunan ?? 0 });

const KavlingListItem = ({ k }: { k: SpkKavlingItem }) => {
  const { t } = useTranslation('proyek');
  return (
    <li className="leading-tight">
      <p className="whitespace-nowrap text-xs font-bold text-slate-800">
        {k.blok}-{k.nomorUnit}
      </p>
      <p className="whitespace-nowrap text-[11px] text-slate-500 tabular-nums">
        {t('spk.ltLbShort', { lt: k.luasTanah ?? 0, lb: k.luasBangunan ?? 0 })}
      </p>
    </li>
  );
};

const SpkKavlingCell = ({ items }: { items: SpkData['kavlingItems'] }) => {
  const { t } = useTranslation('proyek');
  const sorted = useMemo(
    () => [...items].sort(compareKavlingBlokUnit),
    [items],
  );
  const kavlingIdsKey = useMemo(
    () => sorted.map((k) => k.kavlingId).join(','),
    [sorted],
  );
  const [expandedKey, setExpandedKey] = useState<string | null>(null);
  const expanded = expandedKey === kavlingIdsKey;
  const setExpanded = (updater: boolean | ((prev: boolean) => boolean)) => {
    setExpandedKey((prev) => {
      const current = prev === kavlingIdsKey;
      const next = typeof updater === 'function' ? updater(current) : updater;
      return next ? kavlingIdsKey : null;
    });
  };

  if (sorted.length === 0) {
    return <span className="text-xs text-slate-400">-</span>;
  }

  const hasMore = sorted.length > SPK_KAVLING_COLLAPSED_COUNT;
  const hiddenCount = sorted.length - SPK_KAVLING_COLLAPSED_COUNT;
  const visibleItems =
    expanded || !hasMore ? sorted : sorted.slice(0, SPK_KAVLING_COLLAPSED_COUNT);
  const fullLabel = sorted.map(formatKavlingItemLabel).join('\n');

  return (
    <div className="max-w-[130px]" title={expanded ? undefined : fullLabel}>
      <ul className="space-y-1.5">
        {visibleItems.map((k) => (
          <KavlingListItem key={k.kavlingId} k={k} />
        ))}
        {hasMore && (
          <li>
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                setExpanded((prev) => !prev);
              }}
              className="text-[10px] font-bold text-blue-600 whitespace-nowrap hover:text-blue-800 hover:underline cursor-pointer"
              aria-expanded={expanded}
            >
              {expanded
                ? t('spk.showLess')
                : t('spk.moreKavlings', { count: hiddenCount })}
            </button>
          </li>
        )}
      </ul>
    </div>
  );
};

const clampPercent = (value: number) => Math.min(100, Math.max(0, value));


const getCustomerNamaFromKavling = (kavling: KavlingData): string => {
  const activePenjualan = kavling.penjualan?.find((p) => p.customer?.nama);
  return activePenjualan?.customer?.nama ?? '-';
};

const formatFileSize = (bytes: number) => {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
};

const getFileNameFromUrl = (url: string) => {
  try {
    const segment = url.split('/').pop() ?? url;
    return decodeURIComponent(segment.split('?')[0] ?? segment);
  } catch {
    return 'Dokumen_SPK.pdf';
  }
};

const initialFormState = (): SpkFormState => ({
  noSpk: '',
  tanggalSpk: todayIso(),
  judulPekerjaan: '',
  nilaiKontrak: '',
  bankRekeningPtId: '',
  progressOverride: '',
  notesPekerjaan: '',
  jatuhTempo: '',
  mandorId: '',
  kavlingIds: [],
  terminScheme: 'RUMAH_DEFAULT',
  terminConfig: [],
  fileSpk: null,
  existingFileSpk: null,
  fileRab: null,
  existingFileRab: null,
});

const FormSection = ({
  title,
  icon,
  children,
}: {
  title: string;
  icon?: React.ReactNode;
  children: React.ReactNode;
}) => (
  <div className="rounded-2xl border border-slate-200 bg-white overflow-hidden shadow-sm">
    <div className="flex items-center gap-2.5 px-5 py-3.5 bg-gradient-to-r from-slate-50 to-white border-b border-slate-200">
      {icon && <span className="text-blue-500">{icon}</span>}
      <h4 className="text-[11px] font-black text-slate-600 uppercase tracking-widest">{title}</h4>
    </div>
    <div className="p-5 space-y-1">{children}</div>
  </div>
);

const detailThClass =
  'px-2.5 py-1.5 text-left text-[10px] font-bold text-slate-500 uppercase bg-slate-50 border border-slate-200 whitespace-nowrap';
const detailTdClass = 'px-2.5 py-1.5 border border-slate-200 text-xs text-slate-800 align-middle';

const PAGE_SIZE_OPTIONS = [10, 25, 50, 100] as const;
const DEFAULT_PAGE_SIZE = 10;

const SPK_APPROVAL_CLASS: Record<SpkApprovalStatus, string> = {
  PENDING: 'bg-amber-100 text-amber-800',
  APPROVED: 'bg-emerald-100 text-emerald-800',
  REJECTED: 'bg-red-100 text-red-800',
};

/** SPK prod sebelum migration dianggap sudah disetujui */
const resolveSpkApprovalStatus = (status?: SpkData['statusApproval']): SpkApprovalStatus =>
  status ?? 'APPROVED';

const SpkApprovalBadge = ({ status }: { status: SpkData['statusApproval'] }) => {
  const { t } = useTranslation('proyek');
  const resolved = resolveSpkApprovalStatus(status);
  const labelMap: Record<SpkApprovalStatus, string> = {
    PENDING: t('spk.approval.pending'),
    APPROVED: t('spk.approval.approved'),
    REJECTED: t('spk.approval.rejected'),
  };
  return (
    <span className={`inline-flex px-2 py-0.5 text-[9px] font-bold uppercase rounded-md whitespace-nowrap ${SPK_APPROVAL_CLASS[resolved]}`}>
      {labelMap[resolved]}
    </span>
  );
};

const SPK = () => {
  const { t } = useTranslation(['proyek', 'common']);
  const toast = useToast();
  const confirm = useConfirm();
  const { user, selectedPerumahan } = useAuth();
  const { canRead: canReadSpk } = usePermission('SPK');
  const canManageSpk = user?.role !== 'MANDOR';
  const canEditSpkProgress = canManageSpk;

  const canAjukanPembayaranFor = (spk: SpkData) => {
    if (resolveSpkApprovalStatus(spk.statusApproval) !== 'APPROVED') return false;
    if (!user) return false;
    if (user.role === 'MANDOR') return spk.mandorId === user.id;
    if (user.role === 'CUSTOMER') return false;
    return canReadSpk;
  };

  const isMandorRole = user?.role === 'MANDOR';
  const isSuperAdmin = user?.role === 'SUPERADMIN';
  const isAdminRole = user?.role === 'ADMIN' || user?.role === 'SUPERADMIN';

  const [searchParams, setSearchParams] = useSearchParams();
  const activeTab = searchParams.get('tab') === 'infra' ? 'infra' : 'rumah';
  const page = Number(searchParams.get('page')) || 1;
  const search = searchParams.get('search') || '';
  const orderBy = (searchParams.get('orderBy') || 'mandor:asc') as GetSpkParams['orderBy'];
  const limitParam = Number(searchParams.get('limit'));
  const limit = (PAGE_SIZE_OPTIONS as readonly number[]).includes(limitParam)
    ? limitParam
    : DEFAULT_PAGE_SIZE;

  const { data: spkResponse, isLoading: loadingSpk, isFetching: fetchingSpk } = useGetSpkPaginated(
    {
      page,
      limit,
      search: search || undefined,
      orderBy,
      jenis: 'RUMAH',
    },
    { enabled: !isAdminRole && activeTab === 'rumah' },
  );

  const {
    data: adminSpkResponse,
    isLoading: loadingAdminSpk,
    isFetching: fetchingAdminSpk,
  } = useGetSpkPaginated(
    {
      page: 1,
      limit: 500,
      search: search || undefined,
      orderBy,
      jenis: 'RUMAH',
    },
    { enabled: isAdminRole && activeTab === 'rumah' },
  );

  const spkData = useMemo(() => spkResponse?.items ?? [], [spkResponse?.items]);
  const adminSpkList = useMemo(() => adminSpkResponse?.items ?? [], [adminSpkResponse?.items]);
  const meta = isAdminRole ? adminSpkResponse?.meta : spkResponse?.meta;

  const { data: spkAllList = [] } = useGetSpk(
    { limit: 500, jenis: 'RUMAH' },
    { enabled: activeTab === 'rumah' },
  );

  const [kavlingPickerSearch, setKavlingPickerSearch] = useState('');

  const handlePageChange = (newPage: number) => {
    setSearchParams((prev) => {
      prev.set('page', String(newPage));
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

  const handlePageSizeChange = (newLimit: number) => {
    setSearchParams((prev) => {
      if (newLimit === DEFAULT_PAGE_SIZE) prev.delete('limit');
      else prev.set('limit', String(newLimit));
      prev.set('page', '1');
      return prev;
    });
  };

  const handleOrderByChange = (e: React.ChangeEvent<HTMLSelectElement>) => {
    setSearchParams((prev) => {
      prev.set('orderBy', e.target.value);
      prev.set('page', '1');
      return prev;
    });
  };

  const { data: kavlingResponse, isLoading: loadingKavling } = useGetKavlings({ limit: 500 });
  const { data: mandorList = [] } = useGetMandors();
  const { data: bankList = [] } = useGetBankRekening();

  const createMutation = useCreateSpk();
  const updateMutation = useUpdateSpk();
  const deleteMutation = useDeleteSpk();

  const [isModalOpen, setIsModalOpen] = useState(false);
  const [isDetailOpen, setIsDetailOpen] = useState(false);
  const [detailItem, setDetailItem] = useState<SpkData | null>(null);
  const [kasbonQuickSpk, setKasbonQuickSpk] = useState<SpkData | null>(null);
  const [historiKasbonSpk, setHistoriKasbonSpk] = useState<SpkData | null>(null);
  const [formData, setFormData] = useState<SpkFormState>(initialFormState);
  const [errors, setErrors] = useState<Partial<Record<string, string>>>({});
  const [editingId, setEditingId] = useState<number | null>(null);
  const [filePreviewUrl, setFilePreviewUrl] = useState<string | null>(null);
  const [rabPreviewUrl, setRabPreviewUrl] = useState<string | null>(null);
  const [expandedBloks, setExpandedBloks] = useState<Set<string>>(new Set());
  const [spkProgressInput, setSpkProgressInput] = useState<string>('');
  const [isExporting, setIsExporting] = useState(false);

  useEffect(() => {
    if (!detailItem) return;
    setSpkProgressInput(String(clampPercent(Number(detailItem.progress ?? 0))));
  }, [detailItem]);

  useEffect(() => {
    if (!detailItem) return;
    const source = isAdminRole ? adminSpkList : spkData;
    const fresh = source.find((s) => s.id === detailItem.id);
    if (fresh && fresh !== detailItem) {
      setDetailItem(fresh);
    }
  }, [spkData, adminSpkList, detailItem, isAdminRole]);

  const bankOptions = useMemo(() => {
    const filtered = selectedPerumahan
      ? bankList.filter((b) => b.perumahanId === Number(selectedPerumahan.id))
      : bankList;
    return filtered;
  }, [bankList, selectedPerumahan]);

  const bankLabelById = useMemo(() => {
    const map = new Map<number, string>();
    bankList.forEach((b) => {
      map.set(b.id, `${b.atasNama}`);
    });
    return map;
  }, [bankList]);

  const bankShortLabelById = useMemo(() => {
    const map = new Map<number, string>();
    bankList.forEach((b) => {
      map.set(b.id, formatKsoShortLabel(b.atasNama));
    });
    return map;
  }, [bankList]);

  const kavlingSpkAssignmentMap = useMemo(() => {
    const map = new Map<number, KavlingSpkAssignment>();
    spkAllList
      .filter((spk) => resolveSpkApprovalStatus(spk.statusApproval) !== 'REJECTED')
      .forEach((spk) => {
      spk.kavlingItems.forEach((item) => {
        map.set(item.kavlingId, {
          spkId: spk.id,
          noSpk: spk.noSpk,
          mandorUsername: spk.mandor.username,
        });
      });
    });
    return map;
  }, [spkAllList]);

  const kavlingPickerRows = useMemo(() => {
    if (!kavlingResponse?.items) return [];
    const rows: KavlingPickerRow[] = kavlingResponse.items.map((k) => {
      const assignment = kavlingSpkAssignmentMap.get(k.id);
      const isCurrentSpk = editingId !== null && assignment?.spkId === editingId;
      const isAssignedElsewhere = !!assignment && !isCurrentSpk;
      return {
        kavlingId: k.id,
        blok: k.blok,
        nomorUnit: k.nomorUnit,
        luasTanah: k.luasTanah,
        luasBangunan: k.luasBangunan,
        customerNama: getCustomerNamaFromKavling(k),
        disabled: isAssignedElsewhere && editingId === null,
        transferable: isAssignedElsewhere && editingId !== null,
        handledBy: assignment && !isCurrentSpk ? assignment : undefined,
      };
    });
    return rows.sort(compareKavlingBlokUnit);
  }, [kavlingResponse, kavlingSpkAssignmentMap, editingId]);

  const kavlingBlokGroups = useMemo((): KavlingBlokGroup[] => {
    const groupMap = new Map<string, KavlingPickerRow[]>();
    kavlingPickerRows.forEach((row) => {
      const existing = groupMap.get(row.blok) ?? [];
      existing.push(row);
      groupMap.set(row.blok, existing);
    });
    return Array.from(groupMap.entries())
      .sort(([a], [b]) => a.localeCompare(b, undefined, { numeric: true, sensitivity: 'base' }))
      .map(([blok, units]) => ({ blok, units }));
  }, [kavlingPickerRows]);

  const filteredKavlingBlokGroups = useMemo((): KavlingBlokGroup[] => {
    const q = kavlingPickerSearch.trim().toLowerCase();
    if (!q) return kavlingBlokGroups;
    return kavlingBlokGroups
      .map((group) => {
        const units = group.units.filter((u) => {
          const haystack = [
            group.blok,
            u.nomorUnit,
            u.customerNama,
            String(u.luasTanah),
            String(u.luasBangunan),
          ]
            .join(' ')
            .toLowerCase();
          return haystack.includes(q);
        });
        return { blok: group.blok, units };
      })
      .filter((g) => g.units.length > 0);
  }, [kavlingBlokGroups, kavlingPickerSearch]);

  useEffect(() => {
    const q = kavlingPickerSearch.trim();
    if (!q) return;
    setExpandedBloks(new Set(filteredKavlingBlokGroups.map((g) => g.blok)));
  }, [kavlingPickerSearch, filteredKavlingBlokGroups]);

  useEffect(() => {
    if (!formData.fileSpk) {
      setFilePreviewUrl(null);
      return;
    }
    const url = URL.createObjectURL(formData.fileSpk);
    setFilePreviewUrl(url);
    return () => URL.revokeObjectURL(url);
  }, [formData.fileSpk]);

  useEffect(() => {
    if (!formData.fileRab) {
      setRabPreviewUrl(null);
      return;
    }
    const url = URL.createObjectURL(formData.fileRab);
    setRabPreviewUrl(url);
    return () => URL.revokeObjectURL(url);
  }, [formData.fileRab]);

  const columns = [
    {
      header: t('proyek:spk.cols.no'),
      accessor: 'noSpk',
      render: (val: string) => (
        <span
          className="font-bold text-slate-900 font-mono text-xs"
          title={val}
        >
          {formatShortNoSpk(val)}
        </span>
      ),
    },
    {
      header: t('proyek:spk.cols.status'),
      accessor: 'statusApproval',
      minWidth: 'min-w-[6.5rem]',
      render: (status: SpkData['statusApproval']) => <SpkApprovalBadge status={status} />,
    },
    {
      header: t('proyek:spk.cols.mandor'),
      accessor: 'mandor',
      minWidth: 'min-w-[4.5rem]',
      render: (val: SpkData['mandor']) => (
        <span className="text-slate-700 font-semibold text-xs" title={val?.username}>
          {val?.username || '-'}
        </span>
      ),
    },
    {
      header: t('proyek:spk.cols.kavling'),
      accessor: 'kavlingItems',
      nowrap: false,
      minWidth: 'min-w-[7.5rem]',
      render: (items: SpkData['kavlingItems']) => <SpkKavlingCell items={items} />,
    },
    {
      header: t('proyek:spk.cols.total'),
      accessor: 'id',
      className: 'text-center',
      render: (_id: number, row: SpkData) => (
        <span className="text-xs font-bold text-slate-800 tabular-nums">{row.kavlingItems.length}</span>
      ),
    },
    {
      header: t('proyek:spk.cols.contractValue'),
      accessor: 'nilaiKontrak',
      headerNowrap: false,
      minWidth: 'min-w-[8.25rem]',
      render: (val: number, row: SpkData) => {
        const canAjukanKasbon = canAjukanPembayaranFor(row);
        return (
          <div className="flex items-center gap-1">
            <span className="font-semibold text-slate-800 text-xs tabular-nums whitespace-nowrap">
              {formatTanpaDesimal(val)}
            </span>
            {canAjukanKasbon && (
              <button
                type="button"
                title={t('proyek:spk.submitKasbonTooltip')}
                onClick={(e) => {
                  e.stopPropagation();
                  setKasbonQuickSpk(row);
                }}
                className="inline-flex items-center justify-center w-6 h-6 rounded-lg border border-orange-300 bg-orange-50 text-orange-700 hover:bg-orange-100 transition-colors shrink-0"
              >
                <Plus size={12} strokeWidth={2.5} />
              </button>
            )}
          </div>
        );
      },
    },
    {
      header: t('proyek:spk.cols.progress'),
      accessor: 'progress',
      minWidth: 'min-w-[5.5rem]',
      render: (_val: number, row: SpkData) => {
        const persentase = Number(row.progress ?? 0);
        const isComplete = persentase === 100;
        return (
          <div className="flex items-center gap-1.5 w-[5.5rem]">
            <div className="flex-1 min-w-0 bg-slate-100 rounded-full h-1.5 overflow-hidden">
              <div
                className={`h-full rounded-full transition-all ${isComplete ? 'bg-emerald-500' : 'bg-blue-500'}`}
                style={{ width: `${persentase}%` }}
              />
            </div>
            <span className={`text-[10px] font-black shrink-0 ${isComplete ? 'text-emerald-700' : 'text-slate-700'}`}>
              {persentase}%{row.progressIsOverride ? '*' : ''}
            </span>
          </div>
        );
      },
    },
    {
      header: t('proyek:spk.cols.remainingValue'),
      accessor: 'sisaNilaiKontrak',
      headerNowrap: false,
      minWidth: 'min-w-[6.75rem]',
      render: (val: number | null) => {
        if (val == null) return <span className="text-slate-300 text-xs">—</span>;
        const unpaid = val > 0;
        return (
          <span className={`text-xs font-semibold tabular-nums whitespace-nowrap ${unpaid ? 'text-red-600' : 'text-slate-400'}`}>
            {formatTanpaDesimal(val)}
          </span>
        );
      },
    },
    {
      header: t('proyek:spk.cols.paid'),
      accessor: 'nilaiSudahDibayarkan',
      headerNowrap: false,
      minWidth: 'min-w-[6.75rem]',
      render: (val: number | null) => {
        if (val == null) return <span className="text-slate-300 text-xs">—</span>;
        const paid = val > 0;
        return (
          <span className={`text-xs font-semibold tabular-nums whitespace-nowrap ${paid ? 'text-emerald-700' : 'text-slate-400'}`}>
            {formatTanpaDesimal(val)}
          </span>
        );
      },
    },
    {
      header: t('proyek:spk.cols.document'),
      accessor: 'fileSpk',
      minWidth: 'min-w-[4.5rem]',
      render: (val: string | null) => val ? (
        <button
          type="button"
          className="inline-flex items-center gap-1 text-[10px] font-semibold text-blue-600 bg-blue-50 border border-blue-100 px-2 py-1 rounded-lg hover:bg-blue-100 transition-colors cursor-pointer"
          onClick={(e) => {
            e.stopPropagation();
            void openAuthFileInNewTab(val);
          }}
        >
          <FileText size={11} />
          {t('proyek:spk.pdfBtn')}
        </button>
      ) : (
        <span className="text-slate-300 text-xs">—</span>
      ),
    },
    {
      header: t('proyek:spk.cols.kso'),
      accessor: 'bankRekeningPtId',
      minWidth: 'min-w-[2.75rem]',
      render: (val: number | null) => (
        <span
          className="text-xs font-bold text-slate-700"
          title={val ? bankLabelById.get(val) : undefined}
        >
          {val ? (bankShortLabelById.get(val) ?? t('proyek:spk.idPrefix', { id: val })) : <span className="text-slate-300 font-normal">—</span>}
        </span>
      ),
    },
  ];

  const spkDetailColumns = columns.filter((col) => col.accessor !== 'mandor');

  const groupedSpkByMandor = useMemo((): GroupedSpkByMandor[] => {
    const groups = new Map<number, GroupedSpkByMandor>();

    adminSpkList.forEach((spk) => {
      const existing = groups.get(spk.mandorId);
      if (!existing) {
        groups.set(spk.mandorId, {
          id: spk.mandorId,
          mandorId: spk.mandorId,
          mandorUsername: spk.mandor?.username ?? t('proyek:spk.mandorFallback', { id: spk.mandorId }),
          jumlahSpk: 0,
          totalKavling: 0,
          totalNilaiKontrak: 0,
          totalSudahDibayar: 0,
          totalSisaNilai: 0,
          spkSelesai: 0,
          records: [],
        });
      }

      const group = groups.get(spk.mandorId)!;
      group.records.push(spk);
      group.jumlahSpk += 1;
      group.totalKavling += spk.kavlingItems.length;
      group.totalNilaiKontrak += Number(spk.nilaiKontrak ?? 0);
      group.totalSudahDibayar += Number(spk.nilaiSudahDibayarkan ?? 0);
      group.totalSisaNilai += Number(spk.sisaNilaiKontrak ?? 0);
      if (Number(spk.progress ?? 0) === 100) group.spkSelesai += 1;
    });

    const sortedRecords = (records: SpkData[]) => {
      if (orderBy === 'id:desc') {
        return [...records].sort((a, b) => b.id - a.id);
      }
      return [...records].sort((a, b) =>
        (a.mandor?.username ?? '').localeCompare(b.mandor?.username ?? '', 'id', {
          numeric: true,
          sensitivity: 'base',
        }),
      );
    };

    let result = Array.from(groups.values()).map((group) => ({
      ...group,
      records: sortedRecords(group.records),
    }));

    if (orderBy === 'mandor:desc') {
      result = result.sort((a, b) => b.mandorUsername.localeCompare(a.mandorUsername, 'id'));
    } else if (orderBy === 'mandor:asc') {
      result = result.sort((a, b) => a.mandorUsername.localeCompare(b.mandorUsername, 'id'));
    } else {
      result = result.sort((a, b) => {
        const latestA = Math.max(...a.records.map((r) => r.id));
        const latestB = Math.max(...b.records.map((r) => r.id));
        return latestB - latestA;
      });
    }

    return result;
  }, [adminSpkList, orderBy, t]);

  const mandorGroupColumns = [
    {
      header: t('proyek:spk.cols.mandor'),
      accessor: 'mandorUsername',
      minWidth: 'min-w-[6rem]',
      render: (val: string) => (
        <span className="font-bold text-slate-900 text-sm" title={val}>
          {val}
        </span>
      ),
    },
    {
      header: t('proyek:spk.cols.spk'),
      accessor: 'jumlahSpk',
      className: 'text-center',
      render: (val: number, row: GroupedSpkByMandor) => (
        <div className="text-center">
          <span className="px-2 py-1 bg-slate-100 text-slate-700 rounded-md text-xs font-bold tabular-nums">
            {val}x
          </span>
          <p className="text-[10px] text-slate-500 mt-1">{t('proyek:spk.spkCompletedCount', { count: row.spkSelesai })}</p>
        </div>
      ),
    },
    {
      header: t('proyek:spk.cols.kavling'),
      accessor: 'totalKavling',
      className: 'text-center',
      render: (val: number) => (
        <span className="text-xs font-bold text-slate-800 tabular-nums">{val}</span>
      ),
    },
    {
      header: t('proyek:spk.cols.contractValue'),
      accessor: 'totalNilaiKontrak',
      minWidth: 'min-w-[8.25rem]',
      render: (val: number) => (
        <span className="font-semibold text-slate-800 text-xs tabular-nums whitespace-nowrap">
          {formatTanpaDesimal(val)}
        </span>
      ),
    },
    {
      header: t('proyek:spk.cols.paid'),
      accessor: 'totalSudahDibayar',
      minWidth: 'min-w-[6.75rem]',
      render: (val: number) => (
        <span className="text-xs font-semibold tabular-nums whitespace-nowrap text-emerald-700">
          {formatTanpaDesimal(val)}
        </span>
      ),
    },
    {
      header: t('proyek:spk.cols.remainingValue'),
      accessor: 'totalSisaNilai',
      minWidth: 'min-w-[6.75rem]',
      render: (val: number) => (
        <span
          className={`text-xs font-semibold tabular-nums whitespace-nowrap ${val > 0 ? 'text-red-600' : 'text-slate-400'}`}
        >
          {formatTanpaDesimal(val)}
        </span>
      ),
    },
  ];

  const expandedMandorRowRender = (row: GroupedSpkByMandor) => (
    <div className="p-4 bg-white rounded-xl border border-slate-200 shadow-sm space-y-3">
      <h4 className="text-sm font-bold text-slate-800 border-b border-slate-100 pb-2">
        {t('proyek:spk.spkListPrefix')} <span className="text-blue-600">{row.mandorUsername}</span>
      </h4>
      <div className="overflow-x-auto rounded-lg border border-slate-200">
        <table className="w-full text-sm text-left border-collapse table-auto">
          <thead>
            <tr className="bg-slate-50 text-slate-500 text-[10px] uppercase font-bold tracking-wider">
              {spkDetailColumns.map((col) => (
                <th
                  key={col.accessor}
                  className={`px-3 py-2.5 align-bottom ${col.minWidth ?? ''} ${col.className ?? ''} ${col.headerNowrap === false ? 'whitespace-normal leading-snug' : 'whitespace-nowrap'}`}
                >
                  {col.header}
                </th>
              ))}
              <th className="px-3 py-2.5 text-center whitespace-nowrap w-20">{t('proyek:spk.cols.actions')}</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {row.records.map((spk) => (
              <tr
                key={spk.id}
                onClick={() => setHistoriKasbonSpk(spk)}
                className="bg-white hover:bg-slate-50/80 cursor-pointer transition-colors"
              >
                {spkDetailColumns.map((col) => (
                  <td
                    key={col.accessor}
                    className={`px-3 py-2.5 text-slate-700 font-medium align-top ${col.minWidth ?? ''} ${col.className ?? ''} ${col.nowrap === false ? 'whitespace-normal' : 'whitespace-nowrap'}`}
                  >
                    {(col.render as ((value: unknown, row: SpkData) => React.ReactNode) | undefined)
                      ? (col.render as (value: unknown, row: SpkData) => React.ReactNode)(
                          spk[col.accessor as keyof SpkData],
                          spk,
                        )
                      : String(spk[col.accessor as keyof SpkData] ?? '')}
                  </td>
                ))}
                <td className="px-3 py-2.5" onClick={(e) => e.stopPropagation()}>
                  <div className="flex justify-center gap-2">
                    <button
                      type="button"
                      onClick={() => openDetail(spk)}
                      className="p-1.5 text-slate-400 hover:text-blue-600 hover:bg-blue-50 rounded-md transition-all cursor-pointer"
                      title={t('proyek:spk.detailTooltip')}
                    >
                      <Eye size={16} />
                    </button>
                    {canManageSpk && (
                      <>
                        <button
                          type="button"
                          onClick={() => openEditModal(spk)}
                          className="p-1.5 text-slate-400 hover:text-blue-600 hover:bg-blue-50 rounded-md transition-all cursor-pointer"
                          title={t('proyek:spk.editTooltip')}
                        >
                          <Edit2 size={16} />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDelete(spk)}
                          className="p-1.5 text-slate-400 hover:text-red-600 hover:bg-red-50 rounded-md transition-all cursor-pointer"
                          title={t('proyek:spk.deleteTooltip')}
                        >
                          <Trash2 size={16} />
                        </button>
                      </>
                    )}
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );

  const tableToolbar = (
    <div className="relative w-full sm:w-56">
      <ArrowUpDown size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none" />
      <select
        value={orderBy}
        onChange={handleOrderByChange}
        className="w-full pl-10 pr-8 py-2.5 bg-white border border-slate-200 rounded-xl text-sm font-medium text-slate-700 focus:outline-none focus:ring-4 focus:ring-blue-500/10 focus:border-[#14332D] appearance-none shadow-sm cursor-pointer"
        aria-label={t('proyek:spk.sortLabel')}
      >
        <option value="mandor:asc">{t('proyek:spk.sortMandorAz')}</option>
        <option value="mandor:desc">{t('proyek:spk.sortMandorZa')}</option>
        <option value="id:desc">{t('proyek:spk.sortNewest')}</option>
      </select>
    </div>
  );

  const openCreateModal = () => {
    setEditingId(null);
    setFormData(initialFormState());
    setErrors({});
    setKavlingPickerSearch('');
    setIsModalOpen(true);
  };

  const openEditModal = (item: SpkData) => {
    setEditingId(item.id);
    setFormData({
      noSpk: item.noSpk,
      tanggalSpk: item.tanggalSpk.split('T')[0]!,
      judulPekerjaan: item.judulPekerjaan,
      nilaiKontrak: item.nilaiKontrak,
      bankRekeningPtId: item.bankRekeningPtId ?? '',
      progressOverride: item.progressOverride ?? '',
      notesPekerjaan: item.notesPekerjaan || '',
      jatuhTempo: item.jatuhTempo ? item.jatuhTempo.split('T')[0]! : '',
      mandorId: item.mandorId,
      kavlingIds: item.kavlingItems.map((p) => p.kavlingId),
      terminScheme: item.terminScheme ?? 'RUMAH_DEFAULT',
      terminConfig: item.terminConfig
        ? (Array.isArray(item.terminConfig) ? item.terminConfig : JSON.parse(String(item.terminConfig)))
        : [],
      fileSpk: null,
      existingFileSpk: item.fileSpk,
      fileRab: null,
      existingFileRab: item.fileRab ?? null,
    });
    setErrors({});
    setKavlingPickerSearch('');
    setIsModalOpen(true);
  };

  const openDetail = (item: SpkData) => {
    setDetailItem(item);
    setIsDetailOpen(true);
  };

  const closeModal = () => {
    setIsModalOpen(false);
    setExpandedBloks(new Set());
    setKavlingPickerSearch('');
    setFormData(initialFormState());
    setEditingId(null);
  };

  const updateKavlingIds = (updater: (ids: number[]) => number[]) => {
    setFormData((prev) => ({ ...prev, kavlingIds: updater(prev.kavlingIds) }));
    if (errors.kavlingIds) {
      setErrors((prev) => ({ ...prev, kavlingIds: undefined }));
    }
  };

  const toggleKavling = (kavlingId: number, disabled: boolean) => {
    if (disabled) return;
    updateKavlingIds((ids) =>
      ids.includes(kavlingId) ? ids.filter((id) => id !== kavlingId) : [...ids, kavlingId],
    );
  };

  const toggleBlok = (units: KavlingPickerRow[]) => {
    const selectableIds = getSelectableUnitIds(units, editingId !== null);
    if (selectableIds.length === 0) return;
    updateKavlingIds((ids) => {
      const allSelected = selectableIds.every((id) => ids.includes(id));
      if (allSelected) {
        return ids.filter((id) => !selectableIds.includes(id));
      }
      return Array.from(new Set([...ids, ...selectableIds]));
    });
  };

  const toggleBlokExpanded = (blok: string) => {
    setExpandedBloks((prev) => {
      const next = new Set(prev);
      if (next.has(blok)) next.delete(blok);
      else next.add(blok);
      return next;
    });
  };

  const clearUploadedFile = () => {
    setFormData((prev) => ({ ...prev, fileSpk: null, existingFileSpk: null }));
  };

  const clearUploadedRab = () => {
    setFormData((prev) => ({ ...prev, fileRab: null, existingFileRab: null }));
  };

  const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) => {
    const { name, value } = e.target;
    setFormData((prev) => ({ ...prev, [name]: value }));
    if (errors[name]) {
      setErrors((prev) => ({ ...prev, [name]: undefined }));
    }
  };

  const handleCurrencyChange = (name: string, value: number) => {
    setFormData((prev) => ({ ...prev, [name]: value }));
    if (errors[name]) {
      setErrors((prev) => ({ ...prev, [name]: undefined }));
    }
  };

  const validateForm = () => {
    const newErrors: Partial<Record<string, string>> = {};
    if (!formData.noSpk.trim()) newErrors.noSpk = t('proyek:spk.validation.noSpkRequired');
    if (!formData.judulPekerjaan.trim()) newErrors.judulPekerjaan = t('proyek:spk.validation.jobTitleRequired');
    if (formData.nilaiKontrak === '' || Number(formData.nilaiKontrak) <= 0) {
      newErrors.nilaiKontrak = t('proyek:spk.validation.contractValuePositive');
    }
    if (!formData.mandorId) newErrors.mandorId = t('proyek:spk.validation.mandorRequired');
    if (formData.kavlingIds.length === 0) {
      newErrors.kavlingIds = t('proyek:spk.validation.minOneKavling');
    }
    if (formData.terminScheme === 'CUSTOM') {
      const customCheck = validateCustomTerminConfig(formData.terminConfig);
      if (!customCheck.valid) {
        newErrors.terminScheme = customCheck.message || t('proyek:spk.validation.invalidCustomTermin');
      }
    }
    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const buildKavlingTransferSummary = (kavlingIds: number[], targetSpkId: number) => {
    return kavlingIds
      .map((id) => {
        const assignment = kavlingSpkAssignmentMap.get(id);
        if (!assignment || assignment.spkId === targetSpkId) return null;
        const row = kavlingPickerRows.find((r) => r.kavlingId === id);
        const label = row ? `${row.blok}-${row.nomorUnit}` : `ID ${id}`;
        return `• ${label} dari SPK ${formatShortNoSpk(assignment.noSpk)} (${assignment.mandorUsername})`;
      })
      .filter((line): line is string => line !== null);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!validateForm()) return;

    if (editingId) {
      const transferLines = buildKavlingTransferSummary(formData.kavlingIds, editingId);
      if (transferLines.length > 0) {
        const confirmed = await confirm({
          title: t('proyek:spk.confirmTransferTitle'),
          message: t('proyek:spk.confirmTransferMessage', { lines: transferLines.join(', ') }),
          confirmLabel: t('common:action.continue'),
          variant: 'default',
        });
        if (!confirmed) return;
      }
    }

    const payload = {
      jenis: 'RUMAH' as const,
      terminScheme: formData.terminScheme,
      terminConfig: formData.terminScheme === 'CUSTOM' ? formData.terminConfig : null,
      noSpk: formData.noSpk.trim(),
      tanggalSpk: formData.tanggalSpk,
      judulPekerjaan: formData.judulPekerjaan.trim(),
      nilaiKontrak: Number(formData.nilaiKontrak),
      bankRekeningPtId:
        formData.bankRekeningPtId === '' ? undefined : Number(formData.bankRekeningPtId),
      progressOverride:
        formData.progressOverride === '' ? undefined : Number(formData.progressOverride),
      notesPekerjaan: formData.notesPekerjaan.trim() || undefined,
      jatuhTempo: formData.jatuhTempo || undefined,
      mandorId: Number(formData.mandorId),
      kavlingIds: formData.kavlingIds,
      fileSpk: formData.fileSpk,
      fileRab: formData.fileRab,
    };
    try {
      if (editingId) {
        await updateMutation.mutateAsync({ id: editingId, data: payload });
        toast.success(t('proyek:spk.updateSuccess'));
      } else {
        await createMutation.mutateAsync(payload);
        toast.success(t('proyek:spk.createSuccess'));
      }
      closeModal();
    } catch (err: unknown) {
      toast.error(handleApiError(err).message ?? t('proyek:common.errorGeneric'));
    }
  };

  const handleDelete = async (item: SpkData) => {
    const confirmed = await confirm({
      title: t('proyek:spk.confirmDeleteTitle'),
      message: t('proyek:spk.confirmDeleteMessage', { noSpk: item.noSpk }),
      confirmLabel: t('common:action.delete'),
      variant: 'danger',
    });
    if (!confirmed) return;
    try {
      await deleteMutation.mutateAsync(item.id);
      toast.success(t('proyek:spk.deleteSuccess'));
    } catch (err: unknown) {
      toast.error(handleApiError(err).message ?? t('proyek:common.errorGeneric'));
    }
  };

  const handleRemoveKavlingFromSpk = async (spk: SpkData, kavling: SpkKavlingItem) => {
    if (!canManageSpk) return;
    const remaining = spk.kavlingItems.filter((k) => k.kavlingId !== kavling.kavlingId);
    if (remaining.length === 0) {
      toast.error(t('proyek:spk.minOneKavling'));
      return;
    }
    const label = `${kavling.blok}-${kavling.nomorUnit}`;
    const confirmed = await confirm({
      title: t('proyek:spk.confirmDetachTitle'),
      message: t('proyek:spk.confirmDetachMessage', {
        label,
        noSpk: formatShortNoSpk(spk.noSpk),
      }),
      confirmLabel: t('common:action.remove'),
      variant: 'default',
    });
    if (!confirmed) return;
    try {
      await updateMutation.mutateAsync({
        id: spk.id,
        data: { kavlingIds: remaining.map((k) => k.kavlingId) },
      });
      if (detailItem?.id === spk.id) {
        setDetailItem((prev) =>
          prev
            ? { ...prev, kavlingItems: remaining }
            : prev,
        );
      }
    } catch (err: unknown) {
      toast.error(handleApiError(err).message ?? t('proyek:common.errorGeneric'));
    }
  };

  const handleMoveKavlingToCurrentSpk = (kavlingId: number) => {
    if (!editingId) return;
    updateKavlingIds((ids) =>
      ids.includes(kavlingId) ? ids : [...ids, kavlingId],
    );
  };

  const isSaving = createMutation.isPending || updateMutation.isPending;
  const isEditingSpk = editingId !== null;
  const editingSpkData = useMemo(
    () => (editingId ? spkData.find((s) => s.id === editingId) ?? null : null),
    [editingId, spkData],
  );
  const isTerminSchemeDisabled = Boolean(
    isEditingSpk && (editingSpkData?.pembayaranList?.length ?? 0) > 0,
  );
  const hasUploadedFile = !!formData.fileSpk || !!formData.existingFileSpk;
  const hasUploadedRab = !!formData.fileRab || !!formData.existingFileRab;

  const handleTabChange = (tab: 'rumah' | 'infra') => {
    setSearchParams((prev) => {
      if (tab === 'infra') prev.set('tab', 'infra');
      else prev.delete('tab');
      prev.set('page', '1');
      return prev;
    });
  };

  const handleExportExcel = async () => {
    setIsExporting(true);
    try {
      await spkService.exportExcel();
    } catch (err: unknown) {
      toast.error(handleApiError(err).message ?? t('proyek:common.errorGeneric'));
    } finally {
      setIsExporting(false);
    }
  };

  const spkTabBar = (
    <div className="flex gap-2 p-1 bg-slate-100 rounded-xl w-fit">
      <button
        type="button"
        onClick={() => handleTabChange('rumah')}
        className={`inline-flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-bold transition-all ${
          activeTab === 'rumah'
            ? 'bg-white text-blue-700 shadow-sm'
            : 'text-slate-500 hover:text-slate-700'
        }`}
      >
        <Building2 size={16} />
        {t('proyek:spk.tabHouse')}
      </button>
      <button
        type="button"
        onClick={() => handleTabChange('infra')}
        className={`inline-flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-bold transition-all ${
          activeTab === 'infra'
            ? 'bg-white text-blue-700 shadow-sm'
            : 'text-slate-500 hover:text-slate-700'
        }`}
      >
        <Layers size={16} />
        {t('proyek:spk.tabInfra')}
      </button>
    </div>
  );

  const exportButton = (
    <button
      type="button"
      onClick={handleExportExcel}
      disabled={isExporting}
      className="inline-flex items-center justify-center gap-2 px-4 py-2 bg-emerald-600 hover:bg-emerald-700 disabled:opacity-60 disabled:cursor-not-allowed text-white text-sm font-bold rounded-xl shadow-sm transition-colors"
      title={t('proyek:spk.exportTitle')}
    >
      <FileSpreadsheet size={16} />
      {isExporting ? t('proyek:spk.exporting') : t('proyek:spk.exportExcel')}
    </button>
  );

  const spkNavigation = (
    <div className="flex flex-wrap items-center gap-3">
      {!isSuperAdmin && spkTabBar}
      {exportButton}
    </div>
  );

  if (activeTab === 'infra') {
    return (
      <div className="space-y-4 animate-in fade-in duration-500 max-w-[1400px] mx-auto pb-10">
        {spkNavigation}
        <SpkInfrastrukturPanel />
      </div>
    );
  }

  if (
    ((isAdminRole ? loadingAdminSpk : loadingSpk) && !(isAdminRole ? adminSpkResponse : spkResponse))
    || loadingKavling
  ) {
    return <PageLoader />;
  }

  return (
    <div className="space-y-2 animate-in fade-in duration-500 max-w-[1400px] mx-auto pb-10">
      {spkNavigation}

      {isAdminRole ? (
        <DataTable
          title={t('proyek:spk.tableTitleShort')}
          columns={mandorGroupColumns}
          dense
          data={groupedSpkByMandor}
          expandedRowRender={expandedMandorRowRender}
          toolbarPrefix={tableToolbar}
          serverSide
          searchTerm={search}
          onSearchChange={handleSearchChange}
          searchPlaceholder={t('proyek:spk.searchPlaceholder')}
          onAdd={canManageSpk ? openCreateModal : undefined}
        />
      ) : (
        <DataTable
          title={isMandorRole ? t('proyek:spk.mySpkTitle') : t('proyek:spk.title')}
          columns={columns}
          dense
          data={spkData}
          toolbarPrefix={tableToolbar}
          serverSide
          searchTerm={search}
          onSearchChange={handleSearchChange}
          searchPlaceholder={t('proyek:spk.searchPlaceholder')}
          page={page}
          totalPages={meta?.totalPages || 1}
          onPageChange={handlePageChange}
          pageSize={limit}
          pageSizeOptions={[...PAGE_SIZE_OPTIONS]}
          onPageSizeChange={handlePageSizeChange}
          onAdd={canManageSpk ? openCreateModal : undefined}
          onEdit={canManageSpk ? openEditModal : undefined}
          onDetail={openDetail}
          onDelete={canManageSpk ? handleDelete : undefined}
          alwaysShowActions
          onRowClick={setHistoriKasbonSpk}
        />
      )}
      {(isAdminRole ? fetchingAdminSpk : fetchingSpk) && (isAdminRole ? adminSpkResponse : spkResponse) && (
        <p className="text-center text-xs text-slate-400 -mt-1 pb-2">{t('proyek:spk.reloadingData')}</p>
      )}

      {kasbonQuickSpk && (
        <SpkPembayaranPanel
          kasbonOnly
          spk={kasbonQuickSpk}
          canAjukan={canAjukanPembayaranFor(kasbonQuickSpk)}
          onKasbonModalClose={() => setKasbonQuickSpk(null)}
        />
      )}

      <Modal
        isOpen={!!historiKasbonSpk}
        onClose={() => setHistoriKasbonSpk(null)}
        title={
          historiKasbonSpk
            ? t('proyek:spk.kasbonHistoryTitle', { noSpk: historiKasbonSpk.noSpk })
            : t('proyek:spk.kasbonHistoryDefaultTitle')
        }
        size="lg"
      >
        {historiKasbonSpk && (
          <div className="max-h-[min(74vh,660px)] overflow-y-auto pr-1 -mr-1">
            <SpkPembayaranPanel
              spk={historiKasbonSpk}
              canAjukan={canAjukanPembayaranFor(historiKasbonSpk)}
              historiOnly
            />
          </div>
        )}
      </Modal>

      {/* ── Detail Modal ─────────────────────────────────────────────────────── */}
      <Modal
        isOpen={isDetailOpen}
        onClose={() => { setIsDetailOpen(false); setDetailItem(null); }}
        title={t('proyek:spk.detailModal.title')}
        size="lg"
      >
        {detailItem && (
          <div className="space-y-4 max-h-[min(74vh,660px)] overflow-y-auto pr-1 -mr-1">

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 p-4 rounded-2xl bg-white border border-slate-200 shadow-sm text-xs">
              <div className="flex flex-col gap-1">
                <p className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">{t('proyek:spk.detailModal.noSpk')}</p>
                <p className="font-mono font-black text-slate-900 text-sm tracking-tight" title={detailItem.noSpk}>
                  {formatShortNoSpk(detailItem.noSpk)}
                </p>
              </div>
              <div className="flex flex-col gap-1">
                <p className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">{t('proyek:spk.detailModal.mandor')}</p>
                <p className="font-bold text-slate-800">{detailItem.mandor.username}</p>
              </div>
              <div className="flex flex-col gap-1">
                <p className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">{t('proyek:spk.detailModal.progress')}</p>
                <div className="flex items-center gap-1.5">
                  <div className="flex-1 bg-slate-100 rounded-full h-1.5 overflow-hidden">
                    <div
                      className={`h-full rounded-full ${Number(detailItem.progress ?? 0) === 100 ? 'bg-emerald-500' : 'bg-blue-500'}`}
                      style={{ width: `${Number(detailItem.progress ?? 0)}%` }}
                    />
                  </div>
                  <p className="font-black text-blue-700 shrink-0">{Number(detailItem.progress ?? 0)}%</p>
                </div>
              </div>
              <div className="flex flex-col gap-1">
                <p className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">{t('proyek:spk.detailModal.contractValue')}</p>
                <p className="font-black text-emerald-700 text-sm">{formatRupiah(detailItem.nilaiKontrak)}</p>
              </div>
            </div>

            <CollapsibleDetailSection
              title={t('proyek:spk.detailModal.infoFinanceSection')}
              subtitle={detailItem.judulPekerjaan}
            >
              <dl className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                <div className="sm:col-span-2 p-3 rounded-xl bg-slate-50 border border-slate-100">
                  <dt className="text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-1">{t('proyek:spk.detailModal.jobTitle')}</dt>
                  <dd className="text-slate-800 font-semibold leading-relaxed">{detailItem.judulPekerjaan}</dd>
                </div>
                <div className="p-3 rounded-xl bg-slate-50 border border-slate-100">
                  <dt className="text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-1">{t('proyek:spk.detailModal.spkDate')}</dt>
                  <dd className="text-slate-800 font-medium">{formatDate(detailItem.tanggalSpk)}</dd>
                </div>
                <div className="p-3 rounded-xl bg-slate-50 border border-slate-100">
                  <dt className="text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-1">{t('proyek:spk.detailModal.dueDate')}</dt>
                  <dd className="text-slate-800 font-medium">
                    {detailItem.jatuhTempo ? formatDate(detailItem.jatuhTempo) : <span className="text-slate-300">—</span>}
                  </dd>
                </div>
                <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-100">
                  <dt className="text-[10px] font-bold text-emerald-600 uppercase tracking-wider mb-1">{t('proyek:spk.detailModal.paid')}</dt>
                  <dd className="font-black text-emerald-700">
                    {detailItem.nilaiSudahDibayarkan == null
                      ? <span className="text-slate-300 font-medium">—</span>
                      : formatRupiah(detailItem.nilaiSudahDibayarkan)}
                  </dd>
                </div>
                <div className={`p-3 rounded-xl border ${detailItem.sisaNilaiKontrak != null && detailItem.sisaNilaiKontrak > 0 ? 'bg-red-50 border-red-100' : 'bg-slate-50 border-slate-100'}`}>
                  <dt className={`text-[10px] font-bold uppercase tracking-wider mb-1 ${detailItem.sisaNilaiKontrak != null && detailItem.sisaNilaiKontrak > 0 ? 'text-red-500' : 'text-slate-400'}`}>{t('proyek:spk.detailModal.remainingValue')}</dt>
                  <dd className={`font-black ${detailItem.sisaNilaiKontrak != null && detailItem.sisaNilaiKontrak > 0 ? 'text-red-600' : 'text-slate-400'}`}>
                    {detailItem.sisaNilaiKontrak == null
                      ? <span className="text-slate-300 font-medium">—</span>
                      : formatRupiah(detailItem.sisaNilaiKontrak)}
                  </dd>
                </div>
                <div className="sm:col-span-2 p-3 rounded-xl bg-slate-50 border border-slate-100">
                  <dt className="text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-1">{t('proyek:spk.detailModal.ksoAccount')}</dt>
                  <dd className="text-slate-800 font-medium">
                    {detailItem.bankRekeningPtId
                      ? bankLabelById.get(detailItem.bankRekeningPtId) ??
                        t('proyek:spk.idPrefix', { id: detailItem.bankRekeningPtId })
                      : <span className="text-slate-300">—</span>}
                  </dd>
                </div>
                <div className="sm:col-span-2 p-3 rounded-xl bg-slate-50 border border-slate-100">
                  <dt className="text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-1">{t('proyek:spk.detailModal.terminScheme')}</dt>
                  <dd className="text-slate-800 font-semibold">
                    {getSpkTerminSchemeLabel(detailItem)}
                  </dd>
                </div>
              </dl>
            </CollapsibleDetailSection>

            <CollapsibleDetailSection
              title={t('proyek:spk.detailModal.progressDocsSection')}
              subtitle={t('proyek:spk.detailModal.progressPct', { pct: Number(detailItem.progress ?? 0) })}
            >
              <div className="space-y-3">
                <div className="flex items-center gap-2">
                  <div className="flex-1 max-w-[200px] bg-slate-100 rounded-full h-2 overflow-hidden">
                    <div
                      className={`h-full rounded-full ${detailItem.progress === 100 ? 'bg-emerald-500' : 'bg-[#14332D]'}`}
                      style={{ width: `${Number(detailItem.progress ?? 0)}%` }}
                    />
                  </div>
                  <span className="text-xs font-bold text-blue-800">
                    {Number(detailItem.progress ?? 0)}%
                  </span>
                </div>
                {canEditSpkProgress && (
                  <div className="flex items-center gap-2 flex-wrap p-3 bg-slate-50 rounded-xl border border-slate-200">
                    <span className="text-[10px] font-bold text-slate-500 uppercase tracking-wider">{t('proyek:spk.detailModal.overridePct')}</span>
                    <div className="flex items-center gap-1.5">
                      <input
                        type="text"
                        inputMode="numeric"
                        pattern="[0-9]*"
                        maxLength={3}
                        value={spkProgressInput}
                        onChange={(e) => {
                          const digits = e.target.value.replace(/\D/g, '').slice(0, 3);
                          if (digits === '') {
                            setSpkProgressInput('');
                            return;
                          }
                          setSpkProgressInput(String(clampPercent(parseInt(digits, 10))));
                        }}
                        onBlur={() => {
                          if (spkProgressInput === '') {
                            setSpkProgressInput(String(clampPercent(Number(detailItem.progress ?? 0))));
                            return;
                          }
                          setSpkProgressInput(String(clampPercent(parseInt(spkProgressInput, 10))));
                        }}
                        className="w-14 px-2 py-1.5 bg-white border border-slate-200 rounded-lg text-xs font-bold text-center text-black focus:outline-none focus:ring-2 focus:ring-blue-400/20 focus:border-blue-400"
                      />
                      <span className="text-[10px] font-bold text-slate-400">%</span>
                    </div>
                    <button
                      type="button"
                      className="px-2.5 py-1 text-[10px] font-bold rounded bg-[#14332D] text-white hover:bg-[#1D473F]"
                      onClick={async () => {
                        const parsed =
                          spkProgressInput === ''
                            ? clampPercent(Number(detailItem.progress ?? 0))
                            : clampPercent(parseInt(spkProgressInput, 10));
                        try {
                          await updateMutation.mutateAsync({
                            id: detailItem.id,
                            data: { progressOverride: parsed },
                          });
                        } catch (err: unknown) {
                          toast.error(handleApiError(err).message ?? t('proyek:common.errorGeneric'));
                        }
                      }}
                    >
                      {t('proyek:spk.detailModal.saveBtn')}
                    </button>
                  </div>
                )}
                <div>
                  <p className="text-[10px] font-bold text-slate-500 uppercase mb-1">{t('proyek:spk.detailModal.docSpk')}</p>
                  {detailItem.fileSpk ? (
                    <button
                      type="button"
                      onClick={() => void openAuthFileInNewTab(detailItem.fileSpk)}
                      className="inline-flex items-center gap-1 text-xs font-bold text-blue-600 hover:underline cursor-pointer"
                    >
                      <FileText size={14} />
                      {t('proyek:spk.detailModal.openPdf')}
                      <ExternalLink size={12} />
                    </button>
                  ) : (
                    <span className="text-xs text-slate-400">{t('proyek:spk.detailModal.noDoc')}</span>
                  )}
                </div>
                <div>
                  <p className="text-[10px] font-bold text-slate-500 uppercase mb-1">{t('proyek:spk.detailModal.docRab')}</p>
                  {detailItem.fileRab ? (
                    <button
                      type="button"
                      onClick={() => void openAuthFileInNewTab(detailItem.fileRab)}
                      className="inline-flex items-center gap-1 text-xs font-bold text-blue-600 hover:underline cursor-pointer"
                    >
                      <FileText size={14} />
                      {t('proyek:spk.detailModal.openRab')}
                      <ExternalLink size={12} />
                    </button>
                  ) : (
                    <span className="text-xs text-slate-400">{t('proyek:spk.detailModal.noDoc')}</span>
                  )}
                </div>
              </div>
            </CollapsibleDetailSection>

            {detailItem.kavlingItems.length > 0 && (
              <CollapsibleDetailSection
                title={t('proyek:spk.detailModal.kavlingSpkSection')}
                subtitle={t('proyek:spk.detailModal.unitCount', { count: detailItem.kavlingItems.length })}
                badge={
                  <span className="text-[10px] font-bold text-slate-500 bg-slate-100 px-1.5 py-0.5 rounded">
                    {detailItem.kavlingItems.length}
                  </span>
                }
              >
                {canManageSpk && (
                  <div className="flex justify-end mb-2">
                    <button
                      type="button"
                      onClick={() => {
                        setIsDetailOpen(false);
                        openEditModal(detailItem);
                      }}
                      className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-[10px] font-bold text-blue-700 bg-blue-50 border border-blue-100 rounded-lg hover:bg-blue-100 transition-colors"
                    >
                      <ArrowRightLeft size={12} />
                      {t('proyek:spk.detailModal.manageMoveKavling')}
                    </button>
                  </div>
                )}
                <div className="overflow-x-auto rounded-lg border border-slate-200 max-h-48 overflow-y-auto">
                  <table className="w-full text-xs border-collapse min-w-[320px]">
                    <thead className="sticky top-0 z-10 bg-slate-50">
                      <tr>
                        <th className={detailThClass}>{t('proyek:spk.detailModal.blok')}</th>
                        <th className={detailThClass}>{t('proyek:spk.detailModal.unit')}</th>
                        <th className={detailThClass}>{t('proyek:spk.detailModal.lt')}</th>
                        <th className={detailThClass}>{t('proyek:spk.detailModal.lb')}</th>
                        <th className={detailThClass}>{t('proyek:spk.detailModal.customer')}</th>
                        {canManageSpk && (
                          <th className={`${detailThClass} text-center w-16`}>{t('proyek:spk.detailModal.actions')}</th>
                        )}
                      </tr>
                    </thead>
                    <tbody>
                      {[...detailItem.kavlingItems]
                        .sort(compareKavlingBlokUnit)
                        .map((k) => (
                          <tr key={k.kavlingId} className="bg-white hover:bg-slate-50/80">
                            <td className={detailTdClass}>{k.blok}</td>
                            <td className={detailTdClass}>{k.nomorUnit}</td>
                            <td className={detailTdClass}>{k.luasTanah ?? 0}</td>
                            <td className={detailTdClass}>{k.luasBangunan ?? 0}</td>
                            <td className={detailTdClass}>{k.customerNama || '—'}</td>
                            {canManageSpk && (
                              <td className={`${detailTdClass} text-center`}>
                                <button
                                  type="button"
                                  title={t('proyek:spk.detailModal.detachTooltip', { blok: k.blok, unit: k.nomorUnit })}
                                  onClick={() => handleRemoveKavlingFromSpk(detailItem, k)}
                                  disabled={updateMutation.isPending}
                                  className="p-1 text-slate-400 hover:text-red-600 hover:bg-red-50 rounded transition-colors disabled:opacity-50"
                                >
                                  <Trash2 size={14} />
                                </button>
                              </td>
                            )}
                          </tr>
                        ))}
                    </tbody>
                  </table>
                </div>
              </CollapsibleDetailSection>
            )}

            {detailItem.notesPekerjaan && (
              <CollapsibleDetailSection title={t('proyek:spk.detailModal.workNotesSection')}>
                <p className="text-xs text-slate-700 whitespace-pre-wrap leading-relaxed">
                  {detailItem.notesPekerjaan}
                </p>
              </CollapsibleDetailSection>
            )}

            <CollapsibleDetailSection
              title={t('proyek:spk.detailModal.paymentSubmissionSection')}
              subtitle={t('proyek:spk.detailModal.paymentSubmissionSubtitle')}
              defaultOpen
            >
              <SpkPembayaranPanel
                spk={detailItem}
                canAjukan={canAjukanPembayaranFor(detailItem)}
              />
            </CollapsibleDetailSection>
          </div>
        )}
      </Modal>

      {/* ── Create/Edit Modal ─────────────────────────────────────────────────── */}
      <Modal
        isOpen={isModalOpen}
        onClose={closeModal}
        title={editingId ? t('proyek:spk.formModal.editTitle') : t('proyek:spk.formModal.createTitle')}
        size="lg"
      >
        <form onSubmit={handleSubmit} className="space-y-5">
          <FormSection title={t('proyek:spk.formModal.infoSection')}>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <Input label={t('proyek:spk.formModal.noSpk')} name="noSpk" value={formData.noSpk} onChange={handleChange} error={errors.noSpk} />
              <Input label={t('proyek:spk.formModal.spkDate')} type="date" name="tanggalSpk" value={formData.tanggalSpk} onChange={handleChange} />
              <div className="md:col-span-2">
                <Input label={t('proyek:spk.formModal.jobTitle')} name="judulPekerjaan" value={formData.judulPekerjaan} onChange={handleChange} error={errors.judulPekerjaan} />
              </div>
              <CurrencyInput
                label={t('proyek:spk.formModal.contractValue')}
                name="nilaiKontrak"
                value={formData.nilaiKontrak}
                onValueChange={handleCurrencyChange}
                error={errors.nilaiKontrak}
                placeholder="0"
              />
              <Select
                label={t('proyek:spk.formModal.companyAccountOptional')}
                name="bankRekeningPtId"
                value={formData.bankRekeningPtId !== '' ? String(formData.bankRekeningPtId) : ''}
                onChange={handleChange}
                options={[
                  { value: '', label: t('proyek:spk.formModal.selectCompanyAccountPlaceholder') },
                  ...bankOptions.map((b: BankRekeningPt) => ({
                    value: String(b.id),
                    label: `${b.namaBank} · ${b.noRekening} · a/n ${b.atasNama}`,
                  })),
                ]}
              />
              <Input label={t('proyek:spk.formModal.dueDateOptional')} type="date" name="jatuhTempo" value={formData.jatuhTempo} onChange={handleChange} />
              <Select
                label={t('proyek:spk.formModal.mandor')}
                name="mandorId"
                value={formData.mandorId !== '' ? String(formData.mandorId) : ''}
                onChange={handleChange}
                error={errors.mandorId}
                options={[
                  { value: '', label: t('proyek:spk.formModal.selectMandorPlaceholder') },
                  ...mandorList.map((m) => ({
                    value: String(m.id),
                    label: m.username,
                  })),
                ]}
              />
              <div className="md:col-span-2">
                <Select
                  label={t('proyek:spk.formModal.terminSchemeHouse')}
                  name="terminScheme"
                  value={formData.terminScheme}
                  onChange={handleChange}
                  disabled={isTerminSchemeDisabled}
                  options={SPK_RUMAH_TERMIN_SCHEME_OPTIONS.map((opt) => ({
                    value: opt.value,
                    label: `${opt.label} — ${opt.description}`,
                  }))}
                />
                {isTerminSchemeDisabled && (
                  <p className="text-[11px] font-medium text-amber-700 mt-1">
                    {t('proyek:spk.formModal.terminLockedNote')}
                  </p>
                )}
                {errors.terminScheme && (
                  <p className="text-xs font-semibold text-red-600 mt-1">
                    {errors.terminScheme}
                  </p>
                )}
              </div>

              {formData.terminScheme === 'CUSTOM' && (
                <div className="md:col-span-2">
                  <CustomTerminBuilder
                    value={formData.terminConfig}
                    onChange={(steps) => {
                      setFormData((prev) => ({ ...prev, terminConfig: steps }));
                      if (errors.terminScheme) {
                        setErrors((prev) => ({ ...prev, terminScheme: undefined }));
                      }
                    }}
                    nilaiKontrak={Number(formData.nilaiKontrak) || 0}
                    disabled={isTerminSchemeDisabled}
                  />
                </div>
              )}
              <div className="md:col-span-2 flex flex-col gap-1.5">
                <label className="text-[11px] font-bold text-slate-500 uppercase tracking-wider ml-0.5">
                  {t('proyek:spk.formModal.workNotesOptional')}
                </label>
                <textarea
                  name="notesPekerjaan"
                  value={formData.notesPekerjaan}
                  onChange={handleChange}
                  className="w-full px-4 py-3 bg-white border border-slate-200 rounded-xl text-sm min-h-[80px] text-black focus:outline-none focus:ring-2 focus:ring-blue-400/20 focus:border-blue-400 transition-all resize-none"
                  placeholder={t('proyek:spk.formModal.workNotesPlaceholder')}
                />
              </div>
              {editingId && (
                <div className="md:col-span-2 flex items-start gap-3 p-3.5 bg-blue-50 border border-blue-100 rounded-xl">
                  <span className="mt-0.5 shrink-0 w-5 h-5 bg-blue-200 text-blue-700 rounded-full flex items-center justify-center text-[10px] font-black leading-none">i</span>
                  <p className="text-xs text-blue-800 leading-relaxed">
                    {t('proyek:spk.formModal.remainingAutoNote')}
                  </p>
                </div>
              )}
            </div>
          </FormSection>

          <FormSection title={t('proyek:spk.formModal.kavlingSection')}>
            <p className="text-xs text-slate-500 mb-3 leading-relaxed">
              {t('proyek:spk.formModal.kavlingHint1')}
              {isEditingSpk && (
                <span className="block mt-1 text-amber-700 font-medium">
                  {t('proyek:spk.formModal.kavlingHint2')}
                </span>
              )}
            </p>
            <div className="relative mb-3">
              <Search size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                value={kavlingPickerSearch}
                onChange={(e) => setKavlingPickerSearch(e.target.value)}
                placeholder={t('proyek:spk.formModal.searchKavlingPlaceholder')}
                className="w-full pl-10 pr-4 py-2.5 bg-white border border-slate-200 rounded-xl text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-400/20 focus:border-blue-400"
              />
            </div>
            {errors.kavlingIds && (
              <p className="text-xs font-semibold text-red-600 mb-3 flex items-center gap-1.5">
                <span className="inline-block w-1.5 h-1.5 rounded-full bg-red-500" />
                {errors.kavlingIds}
              </p>
            )}
            <div className="max-h-72 overflow-y-auto border border-slate-200 rounded-xl bg-white divide-y divide-slate-100 shadow-inner">

              {filteredKavlingBlokGroups.length === 0 ? (
                <p className="p-4 text-xs text-slate-400 italic text-center">
                  {kavlingBlokGroups.length === 0
                    ? t('proyek:spk.formModal.noKavlingData')
                    : t('proyek:spk.formModal.noKavlingMatch')}
                </p>
              ) : (
                filteredKavlingBlokGroups.map((group) => {
                  const blokState = getBlokSelectionState(
                    group.units,
                    formData.kavlingIds,
                    isEditingSpk,
                  );
                  const selectableIds = getSelectableUnitIds(group.units, isEditingSpk);
                  const unavailableCount = group.units.filter(
                    (u) => u.disabled && !u.transferable,
                  ).length;
                  const transferableCount = group.units.filter((u) => u.transferable).length;
                  const selectedInBlok = selectableIds.filter((id) =>
                    formData.kavlingIds.includes(id),
                  ).length;
                  const isExpanded = expandedBloks.has(group.blok);
                  const blokCheckboxDisabled = selectableIds.length === 0;
                  return (
                    <div key={group.blok}>
                      <div className="flex items-center gap-2.5 px-3 py-2.5 bg-slate-50 sticky top-0 z-10 border-b border-slate-100">

                        <BlokCheckbox
                          checked={blokState === 'all'}
                          indeterminate={blokState === 'partial'}
                          disabled={blokCheckboxDisabled}
                          onChange={() => toggleBlok(group.units)}
                        />
                        <button
                          type="button"
                          onClick={() => toggleBlokExpanded(group.blok)}
                          className="p-0.5 rounded text-slate-400 hover:bg-slate-200 hover:text-slate-600 shrink-0 transition-colors"
                          aria-expanded={isExpanded}
                        >
                          {isExpanded ? <ChevronDown size={15} /> : <ChevronRight size={15} />}
                        </button>
                        <button
                          type="button"
                          onClick={() => toggleBlokExpanded(group.blok)}
                          className="flex-1 min-w-0 text-left"
                        >
                          <span className="text-sm font-bold text-slate-800">{t('proyek:spk.formModal.blokTitle', { blok: group.blok })}</span>
                          <span className="text-xs text-slate-500 ml-2">
                            {t('proyek:spk.formModal.selectedCount', { selected: selectedInBlok, total: selectableIds.length })}
                            {unavailableCount > 0 && (
                              <span className="text-amber-600 ml-1">
                                {t('proyek:spk.formModal.unavailableCount', { count: unavailableCount })}
                              </span>
                            )}
                            {transferableCount > 0 && (
                              <span className="text-blue-600 ml-1">
                                {t('proyek:spk.formModal.transferableCount', { count: transferableCount })}
                              </span>
                            )}
                          </span>
                        </button>
                      </div>
                      {isExpanded &&
                        group.units.map((k) => (
                          <label
                            key={k.kavlingId}
                            className={`flex items-start gap-3 pl-9 pr-4 py-2 transition-colors ${
                              k.disabled
                                ? 'bg-slate-50/60 cursor-not-allowed opacity-70'
                                : k.transferable
                                  ? 'bg-blue-50/40 hover:bg-blue-50/70 cursor-pointer'
                                  : 'hover:bg-slate-50 cursor-pointer'
                            }`}
                          >
                            <input
                              type="checkbox"
                              checked={formData.kavlingIds.includes(k.kavlingId)}
                              disabled={k.disabled}
                              onChange={() => toggleKavling(k.kavlingId, k.disabled)}
                              className="w-4 h-4 rounded border-gray-300 text-blue-600 shrink-0 mt-0.5 disabled:cursor-not-allowed"
                            />
                            <div className="flex-1 min-w-0">
                              <div className="flex items-center gap-2 flex-wrap">
                                <span className={`text-sm font-bold min-w-[72px] ${k.disabled ? 'text-slate-400' : 'text-slate-800'}`}>
                                  {t('proyek:spk.formModal.unitTitle', { unit: k.nomorUnit })}
                                </span>
                                <span className="text-[11px] text-slate-500 font-medium">
                                  {t('proyek:spk.ltLbShort', { lt: k.luasTanah, lb: k.luasBangunan })}
                                </span>
                                <span className="text-xs text-slate-500 truncate max-w-[140px]" title={k.customerNama}>
                                  {k.customerNama}
                                </span>
                                {k.transferable && formData.kavlingIds.includes(k.kavlingId) && (
                                  <span className="inline-flex items-center gap-0.5 text-[10px] font-bold text-blue-700 bg-blue-100 px-1.5 py-0.5 rounded">
                                    <ArrowRightLeft size={10} />
                                    {t('proyek:spk.formModal.willTransferBadge')}
                                  </span>
                                )}
                              </div>
                              {k.handledBy && (
                                <div className="flex items-center gap-2 flex-wrap mt-0.5">
                                  <p className="text-[11px] text-amber-700 font-medium leading-snug">
                                    {t('proyek:spk.formModal.handledByMandor', { mandor: k.handledBy.mandorUsername, noSpk: formatShortNoSpk(k.handledBy.noSpk) })}
                                  </p>
                                  {k.transferable && !formData.kavlingIds.includes(k.kavlingId) && (
                                    <button
                                      type="button"
                                      onClick={(e) => {
                                        e.preventDefault();
                                        handleMoveKavlingToCurrentSpk(k.kavlingId);
                                      }}
                                      className="text-[10px] font-bold text-blue-600 hover:text-blue-800 hover:underline"
                                    >
                                      {t('proyek:spk.formModal.moveToThisSpk')}
                                    </button>
                                  )}
                                </div>
                              )}
                            </div>
                          </label>
                        ))}
                    </div>
                  );
                })
              )}
            </div>
          </FormSection>

          <FormSection title={t('proyek:spk.formModal.docsSection')}>
            <FileInput
              label={t('proyek:spk.formModal.uploadSpkPdf')}
              accept=".pdf,application/pdf"
              onChange={(e) => {
                const file = e.target.files?.[0] ?? null;
                setFormData((prev) => ({
                  ...prev,
                  fileSpk: file,
                  existingFileSpk: file ? null : prev.existingFileSpk,
                }));
                e.target.value = '';
              }}
            />
            {hasUploadedFile && (
              <div className="mt-3 flex items-start gap-3 p-3.5 bg-white border border-red-100 rounded-xl shadow-sm">
                <div className="w-10 h-10 rounded-xl bg-red-50 border border-red-100 flex items-center justify-center shrink-0">
                  <FileText size={20} className="text-red-500" />
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-bold text-slate-800 truncate">
                    {formData.fileSpk?.name ?? getFileNameFromUrl(formData.existingFileSpk!)}
                  </p>
                  <p className="text-[10px] font-bold text-red-500 uppercase tracking-widest mt-0.5">
                    PDF
                    {formData.fileSpk && (
                      <span className="text-slate-400 normal-case tracking-normal font-medium ml-2">
                        {formatFileSize(formData.fileSpk.size)}
                      </span>
                    )}
                  </p>
                  {formData.existingFileSpk && !formData.fileSpk && (
                    <button
                      type="button"
                      onClick={() => void openAuthFileInNewTab(formData.existingFileSpk)}
                      className="inline-flex items-center gap-1 text-xs text-blue-600 font-semibold mt-1 hover:underline cursor-pointer"
                    >
                      <ExternalLink size={11} />
                      {t('proyek:spk.formModal.previewSavedDoc')}
                    </button>
                  )}
                  {filePreviewUrl && formData.fileSpk && (
                    <p className="text-xs text-slate-500 mt-0.5">{t('proyek:spk.formModal.readyToUpload')}</p>
                  )}
                </div>
                <button
                  type="button"
                  onClick={clearUploadedFile}
                  className="p-1.5 rounded-lg text-slate-400 hover:text-red-600 hover:bg-red-50 transition-colors shrink-0"
                  title={t('proyek:spk.formModal.deleteFileTooltip')}
                >
                  <X size={15} />
                </button>
              </div>
            )}
            <FileInput
              label={t('proyek:spk.formModal.uploadRabPdf')}
              accept=".pdf,application/pdf"
              onChange={(e) => {
                const file = e.target.files?.[0] ?? null;
                setFormData((prev) => ({
                  ...prev,
                  fileRab: file,
                  existingFileRab: file ? null : prev.existingFileRab,
                }));
                e.target.value = '';
              }}
            />
            {hasUploadedRab && (
              <div className="mt-3 flex items-start gap-3 p-3.5 bg-white border border-emerald-100 rounded-xl shadow-sm">
                <div className="w-10 h-10 rounded-xl bg-emerald-50 border border-emerald-100 flex items-center justify-center shrink-0">
                  <FileText size={20} className="text-emerald-600" />
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-bold text-slate-800 truncate">
                    {formData.fileRab?.name ?? getFileNameFromUrl(formData.existingFileRab!)}
                  </p>
                  <p className="text-[10px] font-bold text-emerald-600 uppercase tracking-widest mt-0.5">
                    RAB · PDF
                    {formData.fileRab && (
                      <span className="text-slate-400 normal-case tracking-normal font-medium ml-2">
                        {formatFileSize(formData.fileRab.size)}
                      </span>
                    )}
                  </p>
                  {formData.existingFileRab && !formData.fileRab && (
                    <button
                      type="button"
                      onClick={() => void openAuthFileInNewTab(formData.existingFileRab)}
                      className="inline-flex items-center gap-1 text-xs text-blue-600 font-semibold mt-1 hover:underline cursor-pointer"
                    >
                      <ExternalLink size={11} />
                      {t('proyek:spk.formModal.previewSavedDoc')}
                    </button>
                  )}
                  {rabPreviewUrl && formData.fileRab && (
                    <p className="text-xs text-slate-500 mt-0.5">{t('proyek:spk.formModal.readyToUpload')}</p>
                  )}
                </div>
                <button
                  type="button"
                  onClick={clearUploadedRab}
                  className="p-1.5 rounded-lg text-slate-400 hover:text-red-600 hover:bg-red-50 transition-colors shrink-0"
                  title={t('proyek:spk.formModal.deleteFileTooltip')}
                >
                  <X size={15} />
                </button>
              </div>
            )}
          </FormSection>
          <div className="flex justify-end gap-3 pt-3 border-t border-slate-100">
            <button
              type="button"
              onClick={closeModal}
              className="px-5 py-2.5 text-sm font-semibold text-slate-500 bg-white border border-slate-200 rounded-xl hover:bg-slate-50 hover:border-slate-300 transition-all"
            >
              {t('proyek:spk.formModal.cancelBtn')}
            </button>
            <button
              type="submit"
              disabled={isSaving}
              className="px-6 py-2.5 text-sm font-bold text-white bg-[#14332D] rounded-xl hover:bg-[#1D473F] disabled:opacity-50 transition-all shadow-sm hover:shadow-blue-200 hover:shadow-md active:scale-95"
            >
              {isSaving ? t('proyek:spk.formModal.savingBtn') : editingId ? t('proyek:spk.formModal.saveChangesBtn') : t('proyek:spk.formModal.createBtn')}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
};

export default SPK;