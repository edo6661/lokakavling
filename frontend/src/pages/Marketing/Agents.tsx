/* eslint-disable @typescript-eslint/no-explicit-any */
import React, { useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import PageSummaryCard from '../../components/shared/PageSummaryCard';
import { summarizeAgents, isAgentDataIncomplete, hasPlaceholderNik, AGENT_PLACEHOLDER_NIK_PREFIXES } from '../../utils/pageSummaries';
import DataTable from "../../components/shared/DataTable";
import Modal from "../../components/shared/Modal";
import Input from "../../components/shared/Input";
import Select from "../../components/shared/Select";
import FileInput from "../../components/shared/FileInput";
import BuktiFileThumbnail from "../../components/shared/BuktiFileThumbnail";
import FilePreviewModal from "../../components/shared/FilePreviewModal";
import PageLoader from "../PageLoader";
import { formatRupiah } from "../../utils/formatters";
import { useToast } from '../../context/ToastContext';
import { useConfirm } from '../../context/ConfirmContext';
import { Edit2, Eye, Key, Trash2, UploadCloud, CheckCircle, FileText, ArrowUpDown, ChevronDown, Banknote, Clock, History, RefreshCw, Users, AlertCircle, UserCheck } from "lucide-react";
import {
  useGetAgents,
  useGetAgentsPaginated,
  useCreateAgent,
  useUpdateAgent,
  useDeleteAgent,
  useUploadAgentDoc,
  useGenerateAgentAccount
} from "../../hooks/queries/useAgent";
import { useGetPenjualan } from "../../hooks/queries/usePenjualan";
import { useGetFeeAgents, useBackfillFeeAgents } from "../../hooks/queries/useFeeAgent";
import { useGetAllAgentPencairan, useAjukanAgentPencairan } from "../../hooks/queries/useAgentPencairan";
import type { FeeAgentData } from "../../services/feeAgent.service";
import type { AgentPencairanData } from "../../services/agentPencairan.service";
import AjukanPencairanModal from "../../components/marketing/AjukanPencairanModal";
import PencairanHistoryModal from "../../components/marketing/PencairanHistoryModal";
import {
  hasAnyEligiblePencairan,
  getPencairanBlockReason,
  formatPencairanTahapLabel,
  getPencairanPaymentStatus,
  getPencairanFeeTotals,
  resolveSaleDetail,
  mergeAgentPenjualanWithEligibleBatal,
  isAgentInHouse,
  getEffectiveMarketingPct,
  IN_HOUSE_FEE_MARKETING_PCT,
  hasAgentClosingFeeConfigured,
  isBatalClosingEligible,
  getTotalNilaiAjb,
  type SaleDetail,
} from "../../utils/agentPencairan";
import type { PencairanKomponenKey } from "../../utils/agentPencairanPreview";
import { buildPencairanAjukanPreview } from "../../utils/agentPencairanPreview";
import { useGetPerusahaanAgents } from "../../hooks/queries/usePerusahaanAgent";
import type { AgentData, CreateAgentDTO, PenjualanAgentData, PicAgentData } from '../../types/models/agent';
import { handleApiError } from '../../utils/errorHandler';
import {
  getNikValidationError,
  isNikDuplicate,
  isNikValueUnchanged,
  sanitizeNikInput,
} from '../../utils/nik';
import CurrencyInput from '../../components/shared/CurrencyInput';
import {
  applyPerusahaanCommercialToAgent,
  getPerusahaanById,
  isAgentPerusahaan,
  resolveAgentForPencairan,
} from '../../utils/agentCommercialProfile';
import { useAuth } from '../../context/AuthContext';

interface AgentFormState {
  id: number | '';
  nik: string;
  nama: string;
  alamat: string;
  noHp: string;
  email: string;
  type: string;
  perusahaanAgentId: number | '';
  namaBank: string;
  noRekening: string;
  atasNamaRekening: string;
  feeMarketingPct: number | '';
  feeClosingNominal: number | '';
  potonganPph: number | '';
  isInHouse: boolean;
  pics: PicAgentData[];
}

const initialFormState: AgentFormState = {
  id: '',
  nik: '',
  nama: '',
  alamat: '',
  noHp: '',
  email: '',
  type: 'PRIBADI',
  perusahaanAgentId: '',
  namaBank: '',
  noRekening: '',
  atasNamaRekening: '',
  feeMarketingPct: '',
  feeClosingNominal: '',
  potonganPph: '',
  isInHouse: false,
  pics: [{ nama: '', noHp: '', alamat: '' }]
};

const getFeeForSale = (feeList: FeeAgentData[], agentId: number, saleId: number, noTransaksi: string) =>
  feeList.find(
    (f) => f.agentId === agentId && (f.penjualanId === saleId || f.noTransaksi === noTransaksi),
  ) ??
  feeList.find(
    (f) => f.penjualanId === saleId || f.noTransaksi === noTransaksi,
  );

const calcAgentFees = (
  agent: AgentData,
  nilaiAjb: number | null | undefined,
  feeRecord?: FeeAgentData
) => {
  const ajb = nilaiAjb ? Number(nilaiAjb) : 0;
  const feeMarketingPct = getEffectiveMarketingPct(agent);
  const potonganPph = Number(agent.potonganPph) || 0;

  const marketingFee = ajb > 0 ? ajb * (feeMarketingPct / 100) : 0;
  const closingFee = isAgentInHouse(agent)
    ? 0
    : Number(feeRecord?.closingNominal) ||
      Number(agent.feeClosingNominal) ||
      0;

  const totalFeePlusClosing = marketingFee + closingFee;
  const potPph = (marketingFee + closingFee) * (potonganPph / 100);

  return {
    fee: marketingFee,
    totalFee: totalFeePlusClosing,
    potPph,
  };
};

const PAGE_SIZE_OPTIONS = [10, 25, 50, 100] as const;
const DEFAULT_PAGE_SIZE = 10;

type AgentTypeFilter = 'PRIBADI' | 'PERUSAHAAN';

interface AgentsProps {
  agentType: AgentTypeFilter;
  showFeeAgentBackfill?: boolean;
}

const Agents = ({ agentType, showFeeAgentBackfill = false }: AgentsProps) => {
  const { t, i18n } = useTranslation(['marketing', 'enums', 'common']);
  const toast = useToast();
  const confirm = useConfirm();
  const { user } = useAuth();
  const isSuperAdmin = user?.role === 'SUPERADMIN';
  const [accountModalAgent, setAccountModalAgent] = useState<AgentData | null>(null);
  const [accountPassword, setAccountPassword] = useState('');
  const [searchParams, setSearchParams] = useSearchParams();
  const page = Number(searchParams.get('page')) || 1;
  const search = searchParams.get('search') || '';
  const orderBy = searchParams.get('orderBy') || '';
  const statusFilter = searchParams.get('status') || '';
  const kelengkapanFilter = searchParams.get('kelengkapan') || '';
  const typeFilter = agentType;
  const limitParam = Number(searchParams.get('limit'));
  const limit = (PAGE_SIZE_OPTIONS as readonly number[]).includes(limitParam)
    ? limitParam
    : DEFAULT_PAGE_SIZE;

  const { data: allAgents = [] } = useGetAgents();

  const { data: agentsResponse, isLoading } = useGetAgentsPaginated({
    page,
    limit,
    search,
    ...(orderBy ? { orderBy } : {}),
    ...(statusFilter ? { status: statusFilter } : {}),
    ...(typeFilter ? { type: typeFilter } : {}),
  });
  const agentData = useMemo(() => agentsResponse?.items ?? [], [agentsResponse?.items]);
  const meta = agentsResponse?.meta;

  const { data: summaryAgentsResponse } = useGetAgentsPaginated({
    page: 1,
    limit: 500,
    ...(typeFilter ? { type: typeFilter } : {}),
  });

  const filteredSummaryAgents = useMemo(() => {
    if (!kelengkapanFilter || agentType !== 'PRIBADI') return [];

    const normalizedSearch = search.trim().toLowerCase();
    const source = summaryAgentsResponse?.items ?? [];

    return source.filter((agent) => {
      if (kelengkapanFilter === 'INCOMPLETE' && !isAgentDataIncomplete(agent)) return false;
      if (
        kelengkapanFilter === 'PLACEHOLDER_NIK' &&
        !hasPlaceholderNik(agent.nik, AGENT_PLACEHOLDER_NIK_PREFIXES)
      ) {
        return false;
      }

      if (!normalizedSearch) return true;

      const haystack = [agent.nama, agent.nik, agent.noHp, agent.email]
        .filter(Boolean)
        .join(' ')
        .toLowerCase();
      return haystack.includes(normalizedSearch);
    });
  }, [kelengkapanFilter, agentType, summaryAgentsResponse?.items, search]);

  const displayAgentData = useMemo(() => {
    if (!kelengkapanFilter || agentType !== 'PRIBADI') return agentData;
    const start = (page - 1) * limit;
    return filteredSummaryAgents.slice(start, start + limit);
  }, [kelengkapanFilter, agentType, agentData, filteredSummaryAgents, page, limit]);

  const displayMeta = useMemo(() => {
    if (!kelengkapanFilter || agentType !== 'PRIBADI') return meta;
    const totalItems = filteredSummaryAgents.length;
    const totalPages = Math.max(1, Math.ceil(totalItems / limit));
    return {
      page,
      limit,
      totalItems,
      totalPages,
      hasNextPage: page < totalPages,
      hasPrevPage: page > 1,
    };
  }, [kelengkapanFilter, agentType, meta, filteredSummaryAgents.length, page, limit]);
  const agentSummary = useMemo(
    () =>
      summarizeAgents(
        summaryAgentsResponse?.items ?? [],
        summaryAgentsResponse?.meta?.totalItems ?? meta?.totalItems,
      ),
    [
      summaryAgentsResponse?.items,
      summaryAgentsResponse?.meta?.totalItems,
      meta?.totalItems,
    ],
  );

  const { data: penjualanResponse } = useGetPenjualan({ limit: 500 });
  const { data: feeData = [] } = useGetFeeAgents();
  const { data: pencairanData = [] } = useGetAllAgentPencairan();
  const { data: perusahaanList = [] } = useGetPerusahaanAgents();
  const penjualanList = useMemo(() => penjualanResponse?.items ?? [], [penjualanResponse?.items]);

  const createMutation = useCreateAgent();
  const updateMutation = useUpdateAgent();
  const deleteMutation = useDeleteAgent();
  const uploadDocMutation = useUploadAgentDoc();
  const ajukanPencairanMutation = useAjukanAgentPencairan();
  const generateAccountMutation = useGenerateAgentAccount();
  const backfillFeeAgentsMutation = useBackfillFeeAgents();

  const pencairanByFeeAgentId = useMemo(() => {
    const map = new Map<number, AgentPencairanData[]>();
    pencairanData.forEach((p) => {
      const list = map.get(p.feeAgentId) ?? [];
      list.push(p);
      map.set(p.feeAgentId, list);
    });
    return map;
  }, [pencairanData]);

  const [isModalOpen, setIsModalOpen] = useState(false);
  const [formData, setFormData] = useState<AgentFormState>(initialFormState);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [isEditing, setIsEditing] = useState(false);
  const [editingOriginalNik, setEditingOriginalNik] = useState('');

  const [isDetailModalOpen, setIsDetailModalOpen] = useState(false);
  const [selectedAgentDetail, setSelectedAgentDetail] = useState<AgentData | null>(null);

  const [isUploadModalOpen, setIsUploadModalOpen] = useState(false);
  const [selectedUploadAgent, setSelectedUploadAgent] = useState<AgentData | null>(null);

  const [selectedDetailPenjualan, setSelectedDetailPenjualan] = useState<any>(null);
  const [previewImage, setPreviewImage] = useState<string | null>(null);
  const [pencairanModal, setPencairanModal] = useState<{
    feeRecord: FeeAgentData;
    agent: AgentData;
    saleLabel: string;
    detail?: SaleDetail;
  } | null>(null);
  const [historyModal, setHistoryModal] = useState<{
    saleLabel: string;
    records: AgentPencairanData[];
    caraPembayaran?: string | null;
  } | null>(null);
  const [historyPreviewUrl, setHistoryPreviewUrl] = useState<string | null>(null);

  const pencairanPreview = useMemo(() => {
    if (!pencairanModal) return null;
    const pencairanList = pencairanByFeeAgentId.get(pencairanModal.feeRecord.id) ?? [];
    return buildPencairanAjukanPreview(
      pencairanModal.agent,
      pencairanModal.feeRecord,
      pencairanList,
      pencairanModal.detail,
    );
  }, [pencairanModal, pencairanByFeeAgentId]);

  const handlePageChange = (newPage: number) => {
    setSearchParams(prev => { prev.set('page', String(newPage)); return prev; });
  };
  const handlePageSizeChange = (newLimit: number) => {
    setSearchParams(prev => {
      if (newLimit === DEFAULT_PAGE_SIZE) prev.delete('limit');
      else prev.set('limit', String(newLimit));
      prev.set('page', '1');
      return prev;
    });
  };
  const handleSearchChange = (newSearch: string) => {
    setSearchParams(prev => {
      if (newSearch) prev.set('search', newSearch); else prev.delete('search');
      prev.set('page', '1'); return prev;
    });
  };
  const handleSortChange = (e: React.ChangeEvent<HTMLSelectElement>) => {
    setSearchParams(prev => {
      if (e.target.value) prev.set('orderBy', e.target.value); else prev.delete('orderBy');
      prev.set('page', '1'); return prev;
    });
  };

  const handleKelengkapanFilterChange = (e: React.ChangeEvent<HTMLSelectElement>) => {
    setSearchParams(prev => {
      if (e.target.value) prev.set('kelengkapan', e.target.value);
      else prev.delete('kelengkapan');
      prev.set('page', '1');
      return prev;
    });
  };


  const hasMissingFeeRecords = useMemo(() => {
    const feePenjualanIds = new Set(feeData.map((f) => f.penjualanId));
    return penjualanList.some((p: any) => {
      const hasAgent = Boolean(p.agent && String(p.agent).trim() !== '');
      if (!hasAgent) return false;
      const penjualanId = p.dbId ?? p.id;
      if (!penjualanId || Number.isNaN(Number(penjualanId))) return false;
      return !feePenjualanIds.has(Number(penjualanId));
    });
  }, [penjualanList, feeData]);

  const pageTitle = agentType === 'PRIBADI' ? t('marketing:agentPribadi.title') : t('marketing:agentPerusahaan.title');

  const handleBackfillFeeAgent = async () => {
    const ok = await confirm({
      title: t('marketing:agents.syncConfirmTitle'),
      message: t('marketing:agents.syncConfirmMsg'),
      confirmLabel: t('marketing:agents.syncCommissionBtn'),
    });
    if (!ok) {
      return;
    }
    try {
      const result = await backfillFeeAgentsMutation.mutateAsync();
      toast.success(result.message);
    } catch (err: unknown) {
      const { message } = handleApiError(err);
      toast.error(message ?? '');
    }
  };

  const filterSelectClass =
    'w-full px-3 py-2.5 bg-[var(--lk-surface)] border border-[var(--lk-border)] hover:border-[var(--lk-border-strong)] rounded-[10px] text-sm font-medium text-[var(--lk-ink)] focus:outline-none focus:ring-2 focus:ring-[var(--lk-primary)]/20 focus:border-[var(--lk-primary)] appearance-none transition-all cursor-pointer';

  const tableToolbar = (
    <>
      {showFeeAgentBackfill && isSuperAdmin && hasMissingFeeRecords && (
        <button
          type="button"
          onClick={handleBackfillFeeAgent}
          disabled={backfillFeeAgentsMutation.isPending}
          className="flex items-center gap-1.5 px-3 py-2.5 text-xs font-semibold whitespace-nowrap border border-[#F3D4A8] bg-[#FEF4E6] text-[#9E5810] rounded-[10px] hover:opacity-90 disabled:opacity-50 shrink-0 cursor-pointer"
          title={t('marketing:agents.syncCommissionTitle')}
        >
          <RefreshCw size={14} className={backfillFeeAgentsMutation.isPending ? 'animate-spin' : ''} />
          {backfillFeeAgentsMutation.isPending ? t('marketing:agents.syncingBtn') : t('marketing:agents.syncCommissionBtn')}
        </button>
      )}
      {agentType === 'PRIBADI' && (
        <div className="relative group w-full sm:w-56">
          <select
            className={`${filterSelectClass} pl-9`}
            value={kelengkapanFilter}
            onChange={handleKelengkapanFilterChange}
            aria-label={t('marketing:agents.filterCompleteness')}
          >
            <option value="">{t('marketing:agents.filterAll')}</option>
            <option value="INCOMPLETE">{t('marketing:agents.filterIncomplete')}</option>
            <option value="PLACEHOLDER_NIK">{t('marketing:agents.filterPlaceholderNik')}</option>
          </select>
          <AlertCircle size={15} className="absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none text-[var(--lk-ink-subtle)]" />
          <ChevronDown size={15} className="absolute right-2.5 top-1/2 -translate-y-1/2 pointer-events-none text-[var(--lk-ink-subtle)]" />
        </div>
      )}
      <div className="relative group w-full sm:w-52">
        <select
          className={`${filterSelectClass} pl-9`}
          value={orderBy}
          onChange={handleSortChange}
          aria-label={t('marketing:agents.sortLabel')}
          disabled={agentType === 'PRIBADI' && !!kelengkapanFilter}
        >
          <option value="">{t('marketing:agents.sortNewest')}</option>
          <option value="nama:asc">{t('marketing:agents.sortNameAsc')}</option>
        </select>
        <ArrowUpDown size={15} className="absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none text-[var(--lk-ink-subtle)]" />
        <ChevronDown size={15} className="absolute right-2.5 top-1/2 -translate-y-1/2 pointer-events-none text-[var(--lk-ink-subtle)]" />
      </div>
    </>
  );

  const handleApprove = async (agent: AgentData) => {
    if (!agent.fileSuratPernyataan) {
      toast.error(t('marketing:agents.validation.statementRequired', { name: agent.nama }));
      return;
    }
    const ok = await confirm({
      title: t('marketing:agents.confirmApproveTitle'),
      message: t('marketing:agents.confirmApproveMsg', { name: agent.nama }),
      confirmLabel: t('common:actions.approve'),
    });
    if (ok) {
      try {
        await updateMutation.mutateAsync({ id: agent.id, data: { status: 'AKTIF' } });
        toast.success(t('marketing:agents.messages.approveSuccess', { name: agent.nama }));
      } catch (error: any) {
        const { message } = handleApiError(error);
        toast.error(message ?? '');
      }
    }
  };

  const columns = [
    { header: t('marketing:agents.cols.nik'), accessor: 'nik' },
    { header: t('marketing:agents.cols.name'), accessor: 'nama', render: (val: string) => <span className="font-bold text-slate-900">{val}</span> },
    ...(agentType === 'PERUSAHAAN'
      ? [{
          header: t('marketing:agents.cols.company'),
          accessor: 'perusahaanAgent',
          render: (_: unknown, row: AgentData) => (
            <span className="text-xs font-semibold text-blue-700 bg-blue-50 px-2 py-0.5 rounded w-fit border border-blue-100">
              {row.perusahaanAgent?.nama || '-'}
            </span>
          ),
        }]
      : []),
    {
      header: t('marketing:agents.cols.status'),
      accessor: 'status',
      render: (val: string) => {
        if (val === 'PENDING') return <span className="px-2 py-1 bg-yellow-100 text-yellow-700 text-[10px] font-bold uppercase tracking-wider rounded border border-yellow-200 shadow-sm">{t('marketing:agents.statusPending')}</span>;
        if (val === 'AKTIF') return <span className="px-2 py-1 bg-green-100 text-green-700 text-[10px] font-bold uppercase tracking-wider rounded border border-green-200 shadow-sm">{t('marketing:agents.statusActive')}</span>;
        return <span className="px-2 py-1 bg-red-100 text-red-700 text-[10px] font-bold uppercase tracking-wider rounded border border-red-200 shadow-sm">{val}</span>;
      }
    },
    {
      header: t('marketing:agents.cols.actions'),
      accessor: 'id',
      render: (_: any, row: AgentData) => (
        <div className="flex items-center gap-1.5">
          {/* 👇 TOMBOL APPROVE 👇 */}
          {row.status === 'PENDING' && (
            <button
              onClick={(e) => { e.stopPropagation(); handleApprove(row); }}
              className="p-1.5 text-white bg-green-500 hover:bg-green-600 rounded-md transition-all cursor-pointer shadow-sm"
              title={t('marketing:agents.tooltips.approve')}
            >
              <CheckCircle size={16} />
            </button>
          )}

          <button onClick={(e) => { e.stopPropagation(); openDetailModal(row); }} className="p-1.5 text-slate-400 hover:text-blue-600 hover:bg-blue-50 rounded-md transition-all cursor-pointer" title={t('marketing:agents.tooltips.detail')}>
            <Eye size={16} />
          </button>
          <button onClick={(e) => { e.stopPropagation(); openModal(row); }} className="p-1.5 text-slate-400 hover:text-blue-600 hover:bg-blue-50 rounded-md transition-all cursor-pointer" title={t('marketing:agents.tooltips.edit')}>
            <Edit2 size={16} />
          </button>
          <button onClick={(e) => { e.stopPropagation(); openUploadModal(row); }} className="p-1.5 text-slate-400 hover:text-emerald-600 hover:bg-emerald-50 rounded-md transition-all cursor-pointer" title={t('marketing:agents.tooltips.uploadDoc')}>
            <UploadCloud size={16} />
          </button>
          <button
            onClick={(e) => { e.stopPropagation(); handleGenerateAccount(row); }}
            className={`p-1.5 rounded-md transition-all cursor-pointer ${row.hasAccount
              ? 'text-amber-600 bg-amber-50 hover:bg-amber-100 hover:text-amber-700'
              : 'text-slate-400 hover:text-blue-600 hover:bg-blue-50'}`}
            title={row.hasAccount ? t('marketing:agents.tooltips.resetPassword') : t('marketing:agents.tooltips.createAccount')}
          >
            <Key size={16} />
          </button>
          <button onClick={(e) => { e.stopPropagation(); handleDelete(row); }} className="p-1.5 text-slate-400 hover:text-red-600 hover:bg-red-50 rounded-md transition-all cursor-pointer" title={t('marketing:agents.tooltips.delete')}>
            <Trash2 size={16} />
          </button>
        </div>
      )
    }
  ];

  const openDetailModal = (item: AgentData) => {
    setSelectedAgentDetail(item);
    setIsDetailModalOpen(true);
  };

  const openUploadModal = (item: AgentData) => {
    setSelectedUploadAgent(item);
    setIsUploadModalOpen(true);
  };

  const openModal = (item?: AgentData) => {
    if (item) {
      const perusahaan = item.perusahaanAgent?.id
        ? getPerusahaanById(perusahaanList, item.perusahaanAgent.id)
        : null;
      const commercial = isAgentPerusahaan(item.type)
        ? applyPerusahaanCommercialToAgent(item, perusahaan)
        : item;
      setFormData({
        id: item.id,
        nik: item.nik,
        nama: item.nama,
        alamat: item.alamat || '',
        noHp: item.noHp,
        email: item.email || '',
        type: item.type || 'PRIBADI',
        perusahaanAgentId: item.perusahaanAgent?.id || '',
        namaBank: commercial.namaBank || '',
        noRekening: commercial.noRekening || '',
        atasNamaRekening: commercial.atasNamaRekening || '',
        feeMarketingPct: commercial.feeMarketingPct ?? '',
        feeClosingNominal: commercial.feeClosingNominal ?? '',
        potonganPph: commercial.potonganPph ?? '',
        isInHouse: item.isInHouse ?? false,
        pics: item.pics && item.pics.length > 0 ? item.pics : [{ nama: '', noHp: '', alamat: '' }]
      });
      setEditingOriginalNik(item.nik);
      setIsEditing(true);
    } else {
      setFormData({ ...initialFormState, type: agentType });
      setEditingOriginalNik('');
      setIsEditing(false);
    }
    setErrors({});
    setIsModalOpen(true);
  };

  const closeModal = () => {
    setIsModalOpen(false);
    setFormData({ ...initialFormState, type: agentType });
  };

  const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => {
    const { name, value } = e.target;
    const nextValue = name === 'nik' ? sanitizeNikInput(value) : value;
    setFormData((prev) => {
      const next = { ...prev, [name]: nextValue };
      if (name === 'perusahaanAgentId' && isAgentPerusahaan(prev.type)) {
        const perusahaan = getPerusahaanById(perusahaanList, value);
        return {
          ...next,
          feeMarketingPct: perusahaan?.feeMarketingPct ?? '',
          feeClosingNominal: perusahaan?.feeClosingNominal ?? '',
          potonganPph: perusahaan?.potonganPph ?? '',
          namaBank: perusahaan?.namaBank ?? '',
          noRekening: perusahaan?.noRekening ?? '',
          atasNamaRekening: perusahaan?.atasNamaRekening ?? '',
        };
      }
      if (name === 'type' && value === 'PERUSAHAAN') {
        return {
          ...next,
          perusahaanAgentId: '',
          feeMarketingPct: '',
          feeClosingNominal: '',
          potonganPph: '',
          namaBank: '',
          noRekening: '',
          atasNamaRekening: '',
        };
      }
      if (name === 'type' && value === 'PRIBADI') {
        return {
          ...next,
          perusahaanAgentId: '',
        };
      }
      return next;
    });

    if (errors[name]) {
      setErrors((prev) => {
        const newErrors = { ...prev };
        delete newErrors[name];
        return newErrors;
      });
    }
  };
  const handleCurrencyChange = (name: string, value: number) => {
    setFormData((prev) => ({ ...prev, [name]: value }));
    if (errors[name]) setErrors((prev) => { const newErrors = { ...prev }; delete newErrors[name]; return newErrors; });
  };

  const handlePICChange = (index: number, e: React.ChangeEvent<HTMLInputElement>) => {
    const { name, value } = e.target;
    setFormData((prev) => {
      const newPics = [...prev.pics];
      newPics[index] = { ...newPics[index], [name]: value };
      return { ...prev, pics: newPics };
    });

    const errorKey = `pics.${index}.${name}`;
    if (errors[errorKey]) {
      setErrors((prev) => {
        const newErrors = { ...prev };
        delete newErrors[errorKey];
        return newErrors;
      });
    }
  };

  const handleAddPIC = () => {
    setFormData((prev) => ({
      ...prev,
      pics: [...prev.pics, { nama: '', noHp: '', alamat: '' }]
    }));
  };

  const handleRemovePIC = (index: number) => {
    setFormData((prev) => ({
      ...prev,
      pics: prev.pics.filter((_, i) => i !== index)
    }));
  };

  const canChangeAgentType = agentType === 'PRIBADI' && isEditing;
  const effectiveAgentType: AgentTypeFilter = canChangeAgentType
    ? (formData.type as AgentTypeFilter)
    : agentType;
  const isFormPerusahaan = effectiveAgentType === 'PERUSAHAAN';

  const validateForm = () => {
    const newErrors: Record<string, string> = {};
    const nikError = getNikValidationError(formData.nik, t('marketing:agents.formValidation.nikField'), {
      unchangedFrom: isEditing ? editingOriginalNik : undefined,
    });
    if (nikError) newErrors.nik = nikError;
    else if (
      isNikDuplicate(formData.nik, allAgents, {
        excludeId: isEditing && formData.id ? Number(formData.id) : undefined,
        field: 'nik',
        ignorePlaceholderPrefixes: AGENT_PLACEHOLDER_NIK_PREFIXES,
        unchangedFrom: isEditing ? editingOriginalNik : undefined,
      })
    ) {
      newErrors.nik = t('marketing:agents.formValidation.nikDuplicate');
    }
    if (!formData.nama.trim()) newErrors.nama = t('marketing:agents.formValidation.nameRequired');
    if (!formData.noHp.trim()) newErrors.noHp = t('marketing:agents.formValidation.phoneRequired');
    if (isFormPerusahaan && !formData.perusahaanAgentId) newErrors.perusahaanAgentId = t('marketing:agents.formValidation.companyRequired');

    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!validateForm()) return;

    const picMapping: number[] = [];
    const validPics: PicAgentData[] = [];

    formData.pics.forEach((pic, index) => {
      if (pic.nama.trim() !== '' || pic.noHp.trim() !== '') {
        picMapping.push(index);
        validPics.push(pic);
      }
    });

    const isPerusahaan = isFormPerusahaan;

    const basePayload = {
      nama: formData.nama,
      noHp: formData.noHp,
      email: formData.email || undefined,
      alamat: formData.alamat || undefined,
      type: effectiveAgentType,
      perusahaanAgentId: isPerusahaan ? Number(formData.perusahaanAgentId) : undefined,
      namaBank: isPerusahaan ? null : (formData.namaBank || null),
      noRekening: isPerusahaan ? null : (formData.noRekening || null),
      atasNamaRekening: isPerusahaan ? null : (formData.atasNamaRekening || null),
      pics: validPics.length > 0 ? validPics : undefined,
    };

    const commercialPayload: Partial<CreateAgentDTO> = {};
    if (!isPerusahaan) {
      commercialPayload.isInHouse = formData.isInHouse;
      if (formData.isInHouse) {
        commercialPayload.feeMarketingPct = IN_HOUSE_FEE_MARKETING_PCT;
        commercialPayload.feeClosingNominal = 0;
      } else {
        if (formData.feeMarketingPct !== '') {
          commercialPayload.feeMarketingPct = Number(formData.feeMarketingPct);
        }
        if (formData.feeClosingNominal !== '') {
          commercialPayload.feeClosingNominal = Number(formData.feeClosingNominal);
        }
      }
      if (formData.potonganPph !== '') {
        commercialPayload.potonganPph = Number(formData.potonganPph);
      }
    }

    const nikUnchanged = isEditing && isNikValueUnchanged(formData.nik, editingOriginalNik);

    try {
      if (isEditing && formData.id) {
        const updateData: Partial<CreateAgentDTO> = { ...basePayload, ...commercialPayload };
        if (!nikUnchanged) {
          updateData.nik = sanitizeNikInput(formData.nik);
        }
        await updateMutation.mutateAsync({ id: formData.id as number, data: updateData });
      } else {
        await createMutation.mutateAsync({
          ...basePayload,
          ...commercialPayload,
          nik: sanitizeNikInput(formData.nik),
        });
      }
      closeModal();
    } catch (error: any) {
      const { message, errors: backendErrors } = handleApiError(error);

      if (backendErrors && Array.isArray(backendErrors)) {
        const fieldErrors: Record<string, string> = {};

        backendErrors.forEach((err: { field: string; message: string }) => {
          const fieldName = err.field.replace(/\[(\d+)\]/g, '.$1');
          const parts = fieldName.split('.');

          if (parts[0] === 'pics' && parts.length >= 3) {
            const backendIdx = parseInt(parts[1], 10);
            const frontendIdx = picMapping[backendIdx] !== undefined ? picMapping[backendIdx] : backendIdx;
            const propName = parts.slice(2).join('.');
            fieldErrors[`pics.${frontendIdx}.${propName}`] = err.message;
          } else {
            fieldErrors[err.field] = err.message;
          }
        });

        setErrors(fieldErrors);
      } else {
        toast.error(message ?? '');
      }
    }
  };

  const handleDelete = async (item: AgentData) => {
    const ok = await confirm({
      title: t('common:confirm.deleteTitle'),
      message: t('marketing:agents.messages.deleteConfirm', { name: item.nama }),
      variant: 'danger',
      confirmLabel: t('common:actions.delete'),
    });
    if (ok) {
      try {
        await deleteMutation.mutateAsync(item.id);
        toast.success(t('marketing:agents.messages.deleteSuccess'));
      } catch (error: any) {
        const { message } = handleApiError(error);
        toast.error(message ?? '');
      }
    }
  };

  const handleGenerateAccount = (agent: AgentData) => {
    if (!agent.email) {
      toast.error(t('marketing:agents.validation.emailRequiredForAccount'));
      return;
    }
    setAccountModalAgent(agent);
    setAccountPassword('');
  };

  const handleSubmitGenerateAccount = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!accountModalAgent) return;
    if (accountPassword.trim().length < 6) {
      toast.error(t('marketing:agents.validation.passwordMin'));
      return;
    }

    try {
      const res = await generateAccountMutation.mutateAsync({
        id: accountModalAgent.id,
        password: accountPassword.trim(),
      });
      toast.success(
        res.message ||
          t('marketing:agents.messages.accountCreated', {
            name: accountModalAgent.nama,
            email: accountModalAgent.email,
          }),
      );
      setAccountModalAgent(null);
      setAccountPassword('');
    } catch (error: any) {
      const { message } = handleApiError(error);
      toast.error(message ?? '');
    }
  };

  const openAjukanPencairanModal = (
    feeRecord: FeeAgentData,
    saleLabel: string,
    agent: AgentData,
    detail?: SaleDetail,
  ) => {
    const pencairanList = pencairanByFeeAgentId.get(feeRecord.id) ?? [];
    if (!hasAnyEligiblePencairan(agent, feeRecord, pencairanList, detail)) {
      toast.info(
        getPencairanBlockReason(agent, feeRecord, pencairanList, detail) ??
          t('marketing:agents.validation.notEligiblePencairan'),
      );
      return;
    }
    setPencairanModal({ feeRecord, saleLabel, agent, detail });
  };

  const handleConfirmAjukanPencairan = async (selected: Set<PencairanKomponenKey>) => {
    if (!pencairanModal) return;
    try {
      await ajukanPencairanMutation.mutateAsync({
        feeAgentId: pencairanModal.feeRecord.id,
        includeClosing: selected.has('closing'),
        includeMarketing: selected.has('marketing'),
      });
      toast.success(t('marketing:agents.messages.pencairanSubmitted'));
      setPencairanModal(null);
    } catch (err: unknown) {
      const { message } = handleApiError(err);
      toast.error(message ?? '');
    }
  };

  const handleUploadDoc = async (docType: string, e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !selectedUploadAgent) return;
    if (!file.type.startsWith('image/') && file.type !== 'application/pdf') {
      toast.error(t('marketing:agents.validation.invalidFileType'));
      e.target.value = '';
      return;
    }
    try {
      await uploadDocMutation.mutateAsync({ id: selectedUploadAgent.id, docType, file });
      toast.success(t('marketing:agents.messages.docUploaded'));

      setSelectedUploadAgent(prev => prev ? { ...prev, [docType]: URL.createObjectURL(file) } : prev);
      if (selectedAgentDetail?.id === selectedUploadAgent.id) {
        setSelectedAgentDetail(prev => prev ? { ...prev, [docType]: URL.createObjectURL(file) } : prev);
      }
    } catch (err: any) {
      const { message } = handleApiError(err);
      toast.error(message ?? '');
    } finally {
      e.target.value = '';
    }
  };

  const expandedRowRender = (row: AgentData) => {
    const commercial = resolveAgentForPencairan(row, perusahaanList);
    const relatedSales = mergeAgentPenjualanWithEligibleBatal(row, penjualanList);
    const needsFeeSetup =
      !isAgentInHouse(commercial) &&
      !hasAgentClosingFeeConfigured(commercial) &&
      relatedSales.some((sale) =>
        isBatalClosingEligible(resolveSaleDetail(sale, penjualanList)),
      );
    return (
      <div className="p-5 bg-white rounded-xl border border-slate-200 shadow-sm">
        <h4 className="text-sm font-bold text-slate-800 mb-2 border-b border-slate-100 pb-2">
          {t('marketing:agents.expanded.salesHistoryTitle')} <span className="text-blue-600">{row.nama}</span>
        </h4>
        {needsFeeSetup && (
          <div className="mb-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 rounded-lg border border-amber-200 bg-amber-50 px-4 py-3">
            <p className="text-xs text-amber-900 leading-relaxed">
              <span className="font-bold">{t('marketing:agents.expanded.feeIncomplete')}</span>{' '}
              {t('marketing:agents.expanded.feeIncompletePrefix')} <span className="font-semibold">{t('marketing:agents.expanded.feeClosingLabel')}</span>,{' '}
              <span className="font-semibold">{t('marketing:agents.expanded.feeMarketingLabel')}</span>, {t('marketing:agents.expanded.and')}{' '}
              <span className="font-semibold">{t('marketing:agents.expanded.pphCutLabel')}</span> {t('marketing:agents.expanded.feeIncompleteSuffix')}
              {t('marketing:agents.syncNote')}
            </p>
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                openModal(row);
              }}
              className="shrink-0 px-3 py-1.5 text-[10px] font-bold uppercase text-amber-900 bg-white border border-amber-300 rounded-lg hover:bg-amber-100 transition-colors cursor-pointer"
            >
              {t('marketing:agents.expanded.setFeeBtn')}
            </button>
          </div>
        )}
        <p className="text-[10px] text-slate-500 mb-4 flex flex-wrap gap-x-4 gap-y-1">
          {isAgentInHouse(commercial) && (
            <span className="inline-flex items-center rounded-full bg-violet-100 px-2 py-0.5 text-[10px] font-bold text-violet-700">
              {t('marketing:agents.expanded.inHouseBadge')}
            </span>
          )}
          <span>
            {t('marketing:agents.expanded.feeMarketingColon')}{" "}
            <span className="font-semibold text-slate-600 tabular-nums">
              {isAgentInHouse(commercial)
                ? t('marketing:agents.expanded.inHousePct', { pct: IN_HOUSE_FEE_MARKETING_PCT })
                : commercial.feeMarketingPct != null
                  ? `${commercial.feeMarketingPct}%`
                  : "-"}
            </span>
          </span>
          <span>
            {t('marketing:agents.expanded.feeClosingColon')}{" "}
            <span className="font-semibold text-slate-600 tabular-nums">
              {isAgentInHouse(commercial)
                ? '-'
                : commercial.feeClosingNominal != null
                  ? formatRupiah(commercial.feeClosingNominal)
                  : "-"}
            </span>
          </span>
          <span>
            {t('marketing:agents.expanded.pphCutColon')}{" "}
            <span className="font-semibold text-slate-600 tabular-nums">
              {commercial.potonganPph != null ? `${commercial.potonganPph}%` : "-"}
            </span>
          </span>
        </p>
        {relatedSales.length > 0 ? (
          <div className="overflow-x-auto custom-scrollbar">
            <table className="w-full text-left text-sm min-w-[900px]">
              <thead className="text-[11px] text-slate-500 uppercase bg-slate-50">
                <tr>
                  <th className="px-4 py-3 rounded-l-lg font-bold">{t('marketing:agents.expanded.cols.customer')}</th>
                  <th className="px-4 py-3 font-bold">{t('marketing:agents.expanded.cols.blok')}</th>
                  <th className="px-4 py-3 font-bold">{t('marketing:agents.expanded.cols.no')}</th>
                  <th className="px-4 py-3 text-right font-bold">{t('marketing:agents.expanded.cols.sellingPrice')}</th>
                  <th className="px-4 py-3 text-right font-bold">{t('marketing:agents.expanded.cols.nilaiAjb')}</th>
                  <th className="px-4 py-3 text-right font-bold">{t('marketing:agents.expanded.cols.fee')}</th>
                  <th className="px-4 py-3 text-right font-bold">{t('marketing:agents.expanded.cols.totalFee')}</th>
                  <th className="px-4 py-3 text-right font-bold">{t('marketing:agents.expanded.cols.pphCut')}</th>
                  <th className="px-4 py-3 text-center font-bold">{t('marketing:agents.expanded.cols.paid')}</th>
                  <th className="px-4 py-3 rounded-r-lg text-center font-bold w-24">{t('marketing:agents.expanded.cols.actions')}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-50">
                {relatedSales.map((sale: PenjualanAgentData) => {
                  const detail = resolveSaleDetail(sale, penjualanList);
                  const saleDetailForModal = {
                    ...sale,
                    ...detail,
                    kavling: {
                      ...sale.kavling,
                      ...detail.kavling,
                    },
                  };
                  const openSaleDetailModal = () => setSelectedDetailPenjualan(saleDetailForModal);
                  const nilaiAjb = getTotalNilaiAjb(detail?.progressPenjualan) || null;
                  const feeRecord = getFeeForSale(feeData, row.id, sale.id, sale.noTransaksi);
                  const pencairanList = feeRecord ? (pencairanByFeeAgentId.get(feeRecord.id) ?? []) : [];
                  const { fee, totalFee, potPph } = calcAgentFees(commercial, nilaiAjb, feeRecord);
                  const feeTotals = feeRecord
                    ? getPencairanFeeTotals(commercial, feeRecord, detail)
                    : undefined;
                  const paymentStatus = getPencairanPaymentStatus(
                    pencairanList,
                    feeTotals,
                  );
                  const saleLabel = `${sale.customer?.nama || "-"} — ${t('marketing:agents.expanded.blokUnitLabel', { blok: sale.kavling?.blok || "-", unit: sale.kavling?.nomorUnit || "-" })}`;
                  const canAjukan = feeRecord
                    ? hasAnyEligiblePencairan(commercial, feeRecord, pencairanList, detail)
                    : false;
                  const blockReason = getPencairanBlockReason(
                    commercial,
                    feeRecord,
                    pencairanList,
                    detail
                  );
                  const waitingPencairan = pencairanList.filter(
                    (p) => p.status === "MENUNGGU_PEMBAYARAN"
                  );

                  return (
                  <tr
                    key={sale.id}
                    className="hover:bg-slate-50/80 transition-colors group"
                  >
                    <td
                      className="px-4 py-3 font-medium cursor-pointer"
                      onClick={openSaleDetailModal}
                    >
                      {sale.customer?.nama || '-'}
                    </td>
                    <td
                      className="px-4 py-3 cursor-pointer"
                      onClick={openSaleDetailModal}
                    >
                       {sale.kavling?.blok}
                    </td>
                    <td
                      className="px-4 py-3 cursor-pointer"
                      onClick={openSaleDetailModal}
                    >
                       {sale.kavling?.nomorUnit}
                    </td>
                    <td
                      className="px-4 py-3 text-right font-bold text-slate-700 cursor-pointer"
                      onClick={openSaleDetailModal}
                    >
                      {formatRupiah(sale.hargaJual)}
                    </td>
                    <td
                      className="px-4 py-3 text-right text-slate-700 cursor-pointer"
                      onClick={openSaleDetailModal}
                    >
                      {nilaiAjb ? formatRupiah(nilaiAjb) : '-'}
                    </td>
                    <td
                      className="px-4 py-3 text-right font-medium text-slate-800 cursor-pointer"
                      onClick={openSaleDetailModal}
                    >
                      {nilaiAjb ? formatRupiah(fee) : '-'}
                    </td>
                    <td
                      className="px-4 py-3 text-right font-medium text-slate-800 cursor-pointer"
                      onClick={openSaleDetailModal}
                    >
                      {formatRupiah(totalFee)}
                    </td>
                    <td
                      className="px-4 py-3 text-right font-medium text-slate-800 cursor-pointer"
                      onClick={openSaleDetailModal}
                    >
                      {formatRupiah(potPph)}
                    </td>
                    <td
                      className="px-4 py-3 text-center cursor-pointer"
                      onClick={openSaleDetailModal}
                    >
                      <div className="flex flex-col items-center gap-0.5">
                        <span className={`px-2.5 py-1 rounded-md text-[10px] font-bold uppercase tracking-wider ${paymentStatus.className}`}>
                          {paymentStatus.label}
                        </span>
                        {paymentStatus.hint && (
                          <span className="text-[9px] text-slate-500 leading-tight max-w-[110px]">
                            {paymentStatus.hint}
                          </span>
                        )}
                      </div>
                    </td>
                    <td className="px-4 py-3 text-center">
                      <div className="flex flex-col items-center justify-center gap-1 min-w-[88px]">
                        <div className="flex items-center justify-center gap-1">
                          {canAjukan && (
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                openAjukanPencairanModal(feeRecord!, saleLabel, commercial, detail);
                              }}
                              disabled={ajukanPencairanMutation.isPending}
                              className="inline-flex items-center gap-1 px-2 py-1 text-[10px] font-bold uppercase text-blue-700 bg-blue-50 border border-blue-200 rounded-md hover:bg-blue-100 transition-all cursor-pointer disabled:opacity-50"
                              title={t('marketing:agents.expanded.submitPencairanTooltip')}
                            >
                              <Banknote size={14} />
                              {t('marketing:agents.expanded.submitBtn')}
                            </button>
                          )}
                          {pencairanList.length > 0 && (
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                setHistoryModal({
                                  saleLabel,
                                  records: pencairanList,
                                  caraPembayaran: detail?.caraPembayaran,
                                });
                              }}
                              className="p-1.5 text-slate-500 hover:text-indigo-600 hover:bg-indigo-50 rounded-md transition-all"
                              title={t('marketing:agents.expanded.historyTooltip')}
                            >
                              <History size={16} />
                            </button>
                          )}
                          {waitingPencairan.map((p) => (
                            <span
                              key={p.id}
                              className="p-1.5 text-amber-500"
                              title={t('marketing:agents.expanded.waitingFinance', { label: formatPencairanTahapLabel(p.tahap, detail?.caraPembayaran) })}
                            >
                              <Clock size={16} />
                            </span>
                          ))}
                          {pencairanList.some((p) => p.status === "SUDAH_DIBAYAR") && (
                            <span
                              className="p-1.5 text-green-600"
                              title={t('marketing:agents.expanded.paidByFinanceTooltip')}
                            >
                              <CheckCircle size={16} />
                            </span>
                          )}
                        </div>
                        {!canAjukan && blockReason && (
                          <span
                            className="text-[9px] leading-tight text-slate-500 max-w-[120px] text-center"
                            title={blockReason}
                          >
                            {blockReason}
                          </span>
                        )}
                      </div>
                    </td>
                  </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        ) : (
          <p className="text-sm text-slate-500 italic py-4 text-center bg-slate-50 rounded-lg border border-dashed border-slate-200">
            {t('marketing:agents.expanded.noSalesHistory')}
          </p>
        )}
      </div>
    );
  };

  if (isLoading) return <PageLoader />;

  return (
    <div className="space-y-6 animate-in fade-in duration-500">
      <PageSummaryCard
        title={agentType === 'PRIBADI' ? t('marketing:agents.summary.titlePribadi') : t('marketing:agents.summary.titlePerusahaan')}
        subtitle={t('marketing:agents.summary.subtitle')}
        headerIcon={Users}
        items={[
          {
            value: agentSummary.total,
            label: t('marketing:agents.summary.totalAgent'),
            icon: Users,
          },
          {
            value: agentSummary.incompleteData,
            label: t('marketing:agents.summary.incompleteData'),
            icon: AlertCircle,
            iconBgClassName: 'bg-amber-50',
            iconClassName: 'text-amber-600',
            valueClassName: 'text-amber-700',
            borderHoverClassName: 'hover:border-amber-300',
          },
          {
            value: agentSummary.placeholderNik,
            label: t('marketing:agents.summary.placeholderNik'),
            icon: FileText,
            iconBgClassName: 'bg-red-50',
            iconClassName: 'text-red-600',
            valueClassName: 'text-red-600',
            borderHoverClassName: 'hover:border-red-300',
          },
          ...(agentType !== 'PRIBADI'
            ? [{
                value: agentSummary.activeCount,
                label: t('marketing:agents.summary.activeStatus'),
                icon: UserCheck,
                iconBgClassName: 'bg-emerald-50',
                iconClassName: 'text-emerald-600',
                valueClassName: 'text-emerald-700',
                borderHoverClassName: 'hover:border-emerald-300',
              }]
            : []),
        ]}
        footer={
          agentSummary.missingBank > 0
            ? t('marketing:agents.summary.missingBankFootnote', { count: agentSummary.missingBank })
            : undefined
        }
      />

      <DataTable
        title={pageTitle}
        columns={columns}
        data={displayAgentData}
        onAdd={() => openModal()}
        expandedRowRender={expandedRowRender}
        serverSide={true}
        toolbarPrefix={tableToolbar}
        searchTerm={search}
        onSearchChange={handleSearchChange}
        page={page}
        totalPages={displayMeta?.totalPages || 1}
        onPageChange={handlePageChange}
        pageSize={limit}
        pageSizeOptions={[...PAGE_SIZE_OPTIONS]}
        onPageSizeChange={handlePageSizeChange}
      />

      <Modal isOpen={isModalOpen} onClose={closeModal} title={isEditing ? t('marketing:agents.formModal.editTitle') : t('marketing:agents.formModal.addTitle')}>
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="bg-white p-4 rounded-xl border border-gray-100 shadow-sm">
            <h4 className="text-sm font-semibold text-gray-800 mb-4 border-b pb-2">{t('marketing:agents.formModal.mainInfo')}</h4>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {canChangeAgentType && (
                <Select
                  label={t('marketing:agents.formModal.agentType')}
                  name="type"
                  value={formData.type}
                  onChange={handleChange}
                  options={[
                    { value: 'PRIBADI', label: t('marketing:agents.formModal.typePribadi') },
                    { value: 'PERUSAHAAN', label: t('marketing:agents.formModal.typePerusahaan') },
                  ]}
                />
              )}

              {isFormPerusahaan && (
                <Select
                  label={t('marketing:agents.formModal.selectCompany')}
                  name="perusahaanAgentId"
                  value={formData.perusahaanAgentId || ''}
                  onChange={handleChange}
                  error={errors.perusahaanAgentId}
                  options={[
                    { value: '', label: t('marketing:agents.formModal.selectCompanyPlaceholder') },
                    ...perusahaanList.map(p => ({ value: p.id, label: p.nama }))
                  ]}
                />
              )}

              <Input label={t('marketing:agents.formModal.nikLabel')} name="nik" value={formData.nik} onChange={handleChange} error={errors.nik} placeholder={t('marketing:agents.formModal.nikPlaceholder')} maxLength={16} inputMode="numeric" />
              <Input label={t('marketing:agents.formModal.nameLabel')} name="nama" value={formData.nama} onChange={handleChange} error={errors.nama} placeholder={t('marketing:agents.formModal.namePlaceholder')} />
              <Input label={t('marketing:agents.formModal.phoneLabel')} name="noHp" value={formData.noHp} onChange={handleChange} error={errors.noHp} placeholder="08xxxxxxxxxx" />
              <Input label={t('marketing:agents.formModal.emailLabel')} name="email" type="email" value={formData.email} onChange={handleChange} error={errors.email} placeholder="email@example.com" />
              <div className="md:col-span-2">
                {isFormPerusahaan ? (
                  <div className="rounded-xl border border-blue-100 bg-blue-50/50 p-4 space-y-3">
                    <p className="text-xs font-bold text-blue-800 uppercase tracking-wide">
                      {t('marketing:agents.formModal.autoFeeTitle')}
                    </p>
                    {!formData.perusahaanAgentId ? (
                      <p className="text-sm text-slate-600">{t('marketing:agents.formModal.selectCompanyFirst')}</p>
                    ) : (
                      <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-sm">
                        <div>
                          <p className="text-[10px] font-bold text-slate-500 uppercase">{t('marketing:agents.formModal.feeMarketing')}</p>
                          <p className="font-semibold text-slate-900">{formData.feeMarketingPct !== '' ? `${formData.feeMarketingPct}%` : '-'}</p>
                        </div>
                        <div>
                          <p className="text-[10px] font-bold text-slate-500 uppercase">{t('marketing:agents.formModal.feeClosing')}</p>
                          <p className="font-semibold text-slate-900">{formData.feeClosingNominal !== '' ? formatRupiah(Number(formData.feeClosingNominal)) : '-'}</p>
                        </div>
                        <div>
                          <p className="text-[10px] font-bold text-slate-500 uppercase">{t('marketing:agents.formModal.pphCutShort')}</p>
                          <p className="font-semibold text-slate-900">{formData.potonganPph !== '' ? `${formData.potonganPph}%` : '-'}</p>
                        </div>
                        <div className="md:col-span-3 pt-2 border-t border-blue-100 grid grid-cols-1 md:grid-cols-3 gap-3">
                          <div>
                            <p className="text-[10px] font-bold text-slate-500 uppercase">{t('marketing:agents.formModal.bank')}</p>
                            <p className="font-semibold text-slate-900">{formData.namaBank || '-'}</p>
                          </div>
                          <div>
                            <p className="text-[10px] font-bold text-slate-500 uppercase">{t('marketing:agents.formModal.accountNo')}</p>
                            <p className="font-semibold text-slate-900">{formData.noRekening || '-'}</p>
                          </div>
                          <div>
                            <p className="text-[10px] font-bold text-slate-500 uppercase">{t('marketing:agents.formModal.accountHolder')}</p>
                            <p className="font-semibold text-slate-900">{formData.atasNamaRekening || '-'}</p>
                          </div>
                        </div>
                      </div>
                    )}
                    <p className="text-[11px] text-slate-500">
                      {t('marketing:agents.formModal.editCompanyNote')}
                    </p>
                  </div>
                ) : (
                  <>
                    <label className="flex items-start gap-3 rounded-lg border border-violet-200 bg-violet-50/60 px-4 py-3 cursor-pointer mb-4">
                      <input
                        type="checkbox"
                        checked={formData.isInHouse}
                        onChange={(e) => {
                          const checked = e.target.checked;
                          setFormData((prev) => ({
                            ...prev,
                            isInHouse: checked,
                            feeMarketingPct: checked ? IN_HOUSE_FEE_MARKETING_PCT : '',
                            feeClosingNominal: checked ? 0 : '',
                          }));
                        }}
                        className="mt-0.5 h-4 w-4 rounded border-slate-300 text-violet-700 focus:ring-violet-500"
                      />
                      <span>
                        <span className="block text-sm font-bold text-slate-900">{t('marketing:agents.formModal.inHouseTitle')}</span>
                        <span className="block text-xs text-slate-500 mt-0.5">
                          {t('marketing:agents.formModal.inHouseDesc')}
                        </span>
                      </span>
                    </label>
                    <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                      <Input
                        label={t('marketing:agents.formModal.feeMarketingPct')}
                        name="feeMarketingPct"
                        type="number"
                        step="any"
                        value={formData.isInHouse ? IN_HOUSE_FEE_MARKETING_PCT : formData.feeMarketingPct}
                        onChange={handleChange}
                        placeholder={t('marketing:agents.formModal.feePlaceholder')}
                        disabled={formData.isInHouse}
                      />
                      <div className="w-full">
                        <CurrencyInput
                          label={t('marketing:agents.formModal.feeClosingRp')}
                          name="feeClosingNominal"
                          value={formData.isInHouse ? 0 : Number(formData.feeClosingNominal) || 0}
                          onValueChange={(_, val) => handleCurrencyChange('feeClosingNominal', val)}
                          placeholder="0"
                          disabled={formData.isInHouse}
                        />
                      </div>
                      <Input
                        label={t('marketing:agents.formModal.pphCutPct')}
                        name="potonganPph"
                        type="number"
                        step="any"
                        value={formData.potonganPph}
                        onChange={handleChange}
                        placeholder={t('marketing:agents.formModal.feePlaceholder')}
                      />
                    </div>
                    <div className="mt-4 pt-4 border-t border-gray-100">
                      <h4 className="text-xs font-bold text-slate-500 uppercase tracking-widest mb-3">{t('marketing:agents.formModal.bankSection')}</h4>
                      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                        <Input label={t('marketing:agents.formModal.bankName')} name="namaBank" value={formData.namaBank} onChange={handleChange} error={errors.namaBank} placeholder={t('marketing:agents.formModal.bankNamePlaceholder')} />
                        <Input label={t('marketing:agents.formModal.accountNumber')} name="noRekening" value={formData.noRekening} onChange={handleChange} error={errors.noRekening} placeholder={t('marketing:agents.formModal.accountNumberPlaceholder')} />
                        <Input label={t('marketing:agents.formModal.accountHolderLabel')} name="atasNamaRekening" value={formData.atasNamaRekening} onChange={handleChange} error={errors.atasNamaRekening} placeholder={t('marketing:agents.formModal.accountHolderPlaceholder')} />
                      </div>
                    </div>
                  </>
                )}
              </div>
              <div className="md:col-span-2">
                <Input label={t('marketing:agents.formModal.addressLabel')} name="alamat" value={formData.alamat} onChange={handleChange} error={errors.alamat} placeholder={t('marketing:agents.formModal.addressPlaceholder')} />
              </div>
            </div>
          </div>

          <div className="bg-gray-50 p-4 rounded-xl border border-gray-200">
            <div className="flex justify-between items-center mb-4">
              <div>
                <h4 className="text-sm font-semibold text-gray-800">{t('marketing:agents.formModal.picSection')}</h4>
                <p className="text-xs text-gray-500">{t('marketing:agents.formModal.picDesc')}</p>
              </div>
              <button type="button" onClick={handleAddPIC} className="px-3 py-1.5 text-xs font-bold text-white bg-slate-800 hover:bg-black rounded-lg transition-colors cursor-pointer shadow-sm">
                {t('marketing:agents.formModal.addPic')}
              </button>
            </div>

            <div className="space-y-4">
              {formData.pics.map((pic, index) => (
                <div key={index} className="p-4 bg-white border border-gray-200 rounded-lg relative shadow-sm">
                  {formData.pics.length > 1 && (
                    <button type="button" onClick={() => handleRemovePIC(index)} className="absolute top-3 right-3 text-red-500 hover:text-red-700 text-xs font-bold cursor-pointer">{t('marketing:agents.formModal.deletePic')}</button>
                  )}
                  <p className="text-xs font-bold text-gray-400 mb-3 uppercase tracking-wider">{t('marketing:agents.formModal.picNumber')}{index + 1}</p>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <Input
                      label={t('marketing:agents.formModal.picName')}
                      name="nama"
                      value={pic.nama}
                      onChange={(e) => handlePICChange(index, e)}
                      error={errors[`pics.${index}.nama`]}
                      placeholder={t('marketing:agents.formModal.picNamePlaceholder')}
                    />
                    <Input
                      label={t('marketing:agents.formModal.picPhone')}
                      name="noHp"
                      value={pic.noHp}
                      onChange={(e) => handlePICChange(index, e)}
                      error={errors[`pics.${index}.noHp`]}
                      placeholder="08xxxxxxxxxx"
                    />
                    <div className="md:col-span-2">
                      <Input
                        label={t('marketing:agents.formModal.picAddress')}
                        name="alamat"
                        value={pic.alamat || ''}
                        onChange={(e) => handlePICChange(index, e)}
                        error={errors[`pics.${index}.alamat`]}
                        placeholder={t('marketing:agents.formModal.picAddressPlaceholder')}
                      />
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="flex justify-end gap-3 pt-4 border-t border-gray-200 mt-6">
            <button type="button" onClick={closeModal} disabled={createMutation.isPending || updateMutation.isPending} className="px-4 py-2 text-sm font-medium text-gray-700 bg-white border border-gray-300 rounded-lg hover:bg-gray-50 cursor-pointer disabled:opacity-50 transition-colors">
              {t('marketing:agents.formModal.cancel')}
            </button>
            <button type="submit" disabled={createMutation.isPending || updateMutation.isPending} className="px-6 py-2 text-sm font-bold text-white bg-black rounded-lg hover:bg-gray-800 cursor-pointer disabled:opacity-50 transition-colors shadow-md">
              {createMutation.isPending || updateMutation.isPending ? t('marketing:agents.formModal.saving') : t('marketing:agents.formModal.save')}
            </button>
          </div>
        </form>
      </Modal>

      {/* MODAL UPLOAD DOKUMEN AGENT */}
      <Modal isOpen={isUploadModalOpen} onClose={() => setIsUploadModalOpen(false)} title={t('marketing:agents.uploadModal.title', { name: selectedUploadAgent?.nama })}>
        {selectedUploadAgent && (
          <div className="space-y-6">
            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-4">
              {(selectedUploadAgent.type === 'PRIBADI'
                ? ['fileSuratPernyataan', 'fileKtp', 'fileNpwp', 'kwitansiBookingFee']
                : ['fileSuratPernyataan', 'fileSuratKeterangan', 'fileKtpDirektur', 'fileNpwpPerusahaan']
              ).map((type) => (
                <div key={type} className="flex flex-col gap-3 p-4 border rounded-2xl bg-slate-50/50 hover:bg-white transition-all group shadow-sm">
                  <span className="text-[10px] font-black uppercase tracking-[0.1em] text-slate-500 text-center">
                    {type.replace('file', '').replace(/([A-Z])/g, ' $1').trim()}
                  </span>
                  {selectedUploadAgent[type as keyof AgentData] ? (
                    <BuktiFileThumbnail
                      url={selectedUploadAgent[type as keyof AgentData] as string}
                      onClick={() => setPreviewImage(selectedUploadAgent[type as keyof AgentData] as string)}
                      alt={type}
                      className="aspect-[4/3] w-full"
                    />
                  ) : (
                    <div className="aspect-[4/3] w-full rounded-xl border-2 border-dashed flex items-center justify-center overflow-hidden relative border-slate-300 bg-slate-100">
                      <span className="text-[10px] font-bold text-slate-400 italic">{t('marketing:agents.uploadModal.empty')}</span>
                    </div>
                  )}
                  <FileInput
                    label={t('marketing:agents.uploadModal.uploadOrReplace')}
                    accept="image/*,.pdf"
                    onChange={(e) => handleUploadDoc(type, e)}
                    disabled={uploadDocMutation.isPending}
                  />
                </div>
              ))}
            </div>
            <div className="flex justify-end pt-4 border-t border-slate-200">
              <button onClick={() => setIsUploadModalOpen(false)} className="px-6 py-2.5 bg-black text-white rounded-xl font-bold text-xs uppercase tracking-widest hover:bg-slate-800 cursor-pointer transition-all">
                {t('marketing:agents.uploadModal.close')}
              </button>
            </div>
          </div>
        )}
      </Modal>

      {/* MODAL DETAIL AGENT */}
      <Modal isOpen={isDetailModalOpen} onClose={() => setIsDetailModalOpen(false)} title={t('marketing:agents.detailModal.title')}>
        {selectedAgentDetail && (
          <div className="space-y-6">
            <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-sm ring-1 ring-slate-900/5">
              <div className="flex justify-between items-center mb-4 border-b border-slate-100 pb-2">
                <h4 className="text-[11px] font-bold text-slate-400 uppercase tracking-widest">{t('marketing:agents.detailModal.biodata')}</h4>
                <div className="flex gap-2">
                  <span className={`px-2 py-1 rounded-md text-[10px] uppercase font-bold tracking-wider ${selectedAgentDetail.status === 'PENDING' ? 'bg-yellow-100 text-yellow-700' : 'bg-green-100 text-green-700'}`}>{selectedAgentDetail.status}</span>
                  <span className="px-2 py-1 bg-slate-100 rounded-md text-[10px] uppercase font-bold tracking-wider">{selectedAgentDetail.type}</span>
                </div>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-y-4 gap-x-6">
                {/* 👇 DETAIL PERUSAHAAN 👇 */}
                {selectedAgentDetail.type === 'PERUSAHAAN' && selectedAgentDetail.perusahaanAgent && (
                  <div className="md:col-span-2 p-3 bg-blue-50 border border-blue-100 rounded-xl mb-2">
                    <p className="text-[10px] text-blue-500 uppercase font-bold mb-1">{t('marketing:agents.detailModal.parentCompany')}</p>
                    <p className="text-sm font-black text-blue-900">{selectedAgentDetail.perusahaanAgent.nama}</p>
                  </div>
                )}
                <div>
                  <p className="text-[10px] text-slate-500 uppercase font-bold mb-1">{t('marketing:agents.detailModal.agentName')}</p>
                  <p className="text-sm font-bold text-slate-900">{selectedAgentDetail.nama}</p>
                </div>
                <div>
                  <p className="text-[10px] text-slate-500 uppercase font-bold mb-1">{t('marketing:agents.detailModal.nik')}</p>
                  <p className="text-sm font-medium text-slate-800 tabular-nums">{selectedAgentDetail.nik}</p>
                </div>
                <div>
                  <p className="text-[10px] text-slate-500 uppercase font-bold mb-1">{t('marketing:agents.detailModal.phone')}</p>
                  <p className="text-sm font-medium text-slate-800 tabular-nums">{selectedAgentDetail.noHp}</p>
                </div>
                <div>
                  <p className="text-[10px] text-slate-500 uppercase font-bold mb-1">{t('marketing:agents.detailModal.email')}</p>
                  <p className="text-sm font-medium text-slate-800">{selectedAgentDetail.email || '-'}</p>
                </div>
                <div>
                  <p className="text-[10px] text-slate-500 uppercase font-bold mb-1">{t('marketing:agents.detailModal.agentType')}</p>
                  <p className="text-sm font-medium text-slate-800">
                    {isAgentInHouse(selectedAgentDetail) ? t('marketing:agents.detailModal.inHouse') : t('marketing:agents.detailModal.external')}
                  </p>
                </div>
                <div>
                  <p className="text-[10px] text-slate-500 uppercase font-bold mb-1">{t('marketing:agents.detailModal.feeMarketingPct')}</p>
                  <p className="text-sm font-medium text-slate-800 tabular-nums">
                    {isAgentInHouse(selectedAgentDetail)
                      ? t('marketing:agents.expanded.inHousePct', { pct: IN_HOUSE_FEE_MARKETING_PCT })
                      : `${selectedAgentDetail.feeMarketingPct ?? '-'} %`}
                  </p>
                </div>
                <div>
                  <p className="text-[10px] text-slate-500 uppercase font-bold mb-1">{t('marketing:agents.detailModal.feeClosingRp')}</p>
                  <p className="text-sm font-medium text-slate-800 tabular-nums">
                    {isAgentInHouse(selectedAgentDetail)
                      ? '-'
                      : selectedAgentDetail.feeClosingNominal != null
                        ? formatRupiah(selectedAgentDetail.feeClosingNominal)
                        : '-'}
                  </p>
                </div>
                <div>
                  <p className="text-[10px] text-slate-500 uppercase font-bold mb-1">{t('marketing:agents.detailModal.pphCutPct')}</p>
                  <p className="text-sm font-medium text-slate-800 tabular-nums">{selectedAgentDetail.potonganPph ?? '-'} %</p>
                </div>
                <div className="md:col-span-2">
                  <p className="text-[10px] text-slate-500 uppercase font-bold mb-1">{t('marketing:agents.detailModal.address')}</p>
                  <p className="text-sm font-medium text-slate-800 leading-relaxed">{selectedAgentDetail.alamat || '-'}</p>
                </div>
                <div className="md:col-span-2 mt-2 p-4 bg-slate-50 rounded-xl border border-slate-100 flex flex-col md:flex-row justify-between md:items-center gap-4">
                  <div>
                    <p className="text-[10px] text-slate-500 uppercase font-bold mb-1">{t('marketing:agents.detailModal.bankAgent')}</p>
                    <p className="text-sm font-bold text-slate-900">{selectedAgentDetail.namaBank || '-'}</p>
                  </div>
                  <div>
                    <p className="text-[10px] text-slate-500 uppercase font-bold mb-1">{t('marketing:agents.detailModal.accountNumber')}</p>
                    <p className="text-lg font-black text-blue-600 font-mono tabular-nums">{selectedAgentDetail.noRekening || '-'}</p>
                  </div>
                  <div>
                    <p className="text-[10px] text-slate-500 uppercase font-bold mb-1">{t('marketing:agents.detailModal.accountHolder')}</p>
                    <p className="text-sm font-bold text-slate-900">{selectedAgentDetail.atasNamaRekening || '-'}</p>
                  </div>
                </div>
              </div>
            </div>

            {selectedAgentDetail.type && (
              <div className="bg-slate-50 p-5 rounded-2xl border border-slate-200 shadow-sm mt-4">
                <h4 className="text-[11px] font-bold text-slate-400 uppercase tracking-widest mb-4 border-b border-slate-100 pb-2">{t('marketing:agents.detailModal.docsTitle')}</h4>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-4">
                  {(selectedAgentDetail.type === 'PRIBADI'
                    ? ['fileSuratPernyataan', 'fileKtp', 'fileNpwp', 'kwitansiBookingFee']
                    : ['fileSuratPernyataan', 'fileSuratKeterangan', 'fileKtpDirektur', 'fileNpwpPerusahaan']
                  ).map((type) => (
                    <div key={type} className="flex flex-col gap-2">
                      <span className="text-[9px] font-black uppercase text-slate-400 text-center">
                        {type.replace('file', '').replace(/([A-Z])/g, ' $1').trim()}
                      </span>
                      {selectedAgentDetail[type as keyof AgentData] ? (
                        <BuktiFileThumbnail
                          url={selectedAgentDetail[type as keyof AgentData] as string}
                          onClick={() => setPreviewImage(selectedAgentDetail[type as keyof AgentData] as string)}
                          alt={type}
                          className="aspect-[4/3] w-full"
                        />
                      ) : (
                        <div className="aspect-[4/3] rounded-xl border flex items-center justify-center overflow-hidden border-slate-100 bg-slate-50">
                          <span className="text-[10px] font-bold text-slate-300 italic text-center px-2">{t('marketing:agents.detailModal.notUploaded')}</span>
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            )}

            {selectedAgentDetail.pics && selectedAgentDetail.pics.length > 0 && (
              <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-sm">
                <h4 className="text-[11px] font-bold text-slate-400 uppercase tracking-widest mb-4 border-b border-slate-100 pb-2">{t('marketing:agents.detailModal.picTitle')}</h4>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  {selectedAgentDetail.pics.map((pic, idx) => (
                    <div key={pic.id || idx} className="bg-slate-50 p-4 rounded-xl border border-slate-100 shadow-sm hover:border-blue-100 transition-colors">
                      <p className="text-sm font-bold text-slate-800 mb-1">{pic.nama}</p>
                      <p className="text-xs text-slate-500 tabular-nums mb-1">📞 {pic.noHp}</p>
                      <p className="text-xs text-slate-400 truncate">📍 {pic.alamat || '-'}</p>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* 👇 MENAMPILKAN TANDA TANGAN PENDAFTARAN AGENT 👇 */}
            {selectedAgentDetail.ttdData && (
              <div className="bg-slate-50 p-5 rounded-2xl border border-slate-200 shadow-sm mt-4 text-center">
                <h4 className="text-[11px] font-bold text-slate-400 uppercase tracking-widest mb-4 border-b border-slate-100 pb-2">{t('marketing:agents.detailModal.signatureTitle')}</h4>
                <div className="bg-white border-2 border-dashed border-slate-300 rounded-xl p-2 inline-block">
                  <img src={selectedAgentDetail.ttdData} alt={t('marketing:agents.detailModal.signatureAlt')} className="h-24 object-contain" />
                </div>
              </div>
            )}

            <div className="flex justify-end pt-2">
              <button
                onClick={() => setIsDetailModalOpen(false)}
                className="px-6 py-2.5 bg-slate-900 text-white rounded-xl font-bold text-sm hover:bg-slate-800 transition-colors cursor-pointer shadow-md"
              >
                {t('marketing:agents.detailModal.close')}
              </button>
            </div>
          </div>
        )}
      </Modal>

      {/* MODAL LIGHTBOX PREVIEW GAMBAR */}
      <FilePreviewModal
        isOpen={!!previewImage}
        onClose={() => setPreviewImage(null)}
        url={previewImage}
        title={t('marketing:agents.previewTitle')}
      />

      {/* MODAL DETAIL PENJUALAN KETIKA ROW DI KLIK */}
      <Modal isOpen={!!selectedDetailPenjualan} onClose={() => setSelectedDetailPenjualan(null)} title={t('marketing:agents.saleDetailModal.title')}>
        {selectedDetailPenjualan && (
          <div className="space-y-5 animate-in fade-in duration-300">
            <div className="bg-slate-50 p-5 rounded-xl border border-slate-200">
              <div className="flex justify-between items-start mb-4 border-b border-slate-200 pb-4">
                <div>
                  <p className="text-xs font-bold text-slate-400 uppercase tracking-widest mb-1">{t('marketing:agents.saleDetailModal.customer')}</p>
                  <p className="text-lg font-black text-slate-900">{selectedDetailPenjualan.nama || selectedDetailPenjualan.customer?.nama || '-'}</p>
                </div>
                <div className="text-right">
                  <span className={`px-3 py-1.5 rounded-md text-[10px] font-bold uppercase tracking-wider ${selectedDetailPenjualan.status === 'LUNAS' ? 'bg-green-100 text-green-800' :
                    selectedDetailPenjualan.status === 'BATAL' ? 'bg-red-100 text-red-800' : 'bg-blue-100 text-blue-800'
                    }`}>
                    {selectedDetailPenjualan.status}
                  </span>
                </div>
              </div>
              <div className="grid grid-cols-2 gap-y-5 gap-x-4">
                <div>
                  <p className="text-[10px] font-bold text-slate-400 uppercase">{t('marketing:agents.saleDetailModal.kavling')}</p>
                  <p className="text-sm font-semibold text-slate-800">
                    {selectedDetailPenjualan.perumahan || selectedDetailPenjualan.kavling?.perumahan?.nama} - {t('marketing:agents.saleDetailModal.blokUnit', { blok: selectedDetailPenjualan.blok || selectedDetailPenjualan.kavling?.blok, unit: selectedDetailPenjualan.nomorUnit || selectedDetailPenjualan.kavling?.nomorUnit })}
                  </p>
                </div>
                <div>
                  <p className="text-[10px] font-bold text-slate-400 uppercase">{t('marketing:agents.saleDetailModal.paymentMethod')}</p>
                  <p className="text-sm font-semibold text-slate-800">
                    {selectedDetailPenjualan.caraPembayaran?.replace('_', ' ') || '-'}
                  </p>
                </div>
                <div>
                  <p className="text-[10px] font-bold text-slate-400 uppercase">{t('marketing:agents.saleDetailModal.sellingPrice')}</p>
                  <p className="text-sm font-bold text-blue-700">
                    {selectedDetailPenjualan.hargaJual ? formatRupiah(selectedDetailPenjualan.hargaJual) : '-'}
                  </p>
                </div>
                <div>
                  <p className="text-[10px] font-bold text-slate-400 uppercase">{t('marketing:agents.saleDetailModal.transactionDate')}</p>
                  <p className="text-sm font-semibold text-slate-800">
                    {selectedDetailPenjualan.tanggal ? new Date(selectedDetailPenjualan.tanggal).toLocaleDateString(i18n.language === 'en' ? 'en-US' : 'id-ID', { day: 'numeric', month: 'long', year: 'numeric' }) : '-'}
                  </p>
                </div>
              </div>
            </div>
            <div className="flex justify-end pt-2">
              <button onClick={() => setSelectedDetailPenjualan(null)} className="px-6 py-2.5 text-sm font-bold text-white bg-slate-900 rounded-xl hover:bg-black transition-colors cursor-pointer shadow-md">
                {t('marketing:agents.saleDetailModal.close')}
              </button>
            </div>
          </div>
        )}
      </Modal>

      <AjukanPencairanModal
        isOpen={!!pencairanModal}
        onClose={() => setPencairanModal(null)}
        preview={pencairanPreview}
        saleLabel={pencairanModal?.saleLabel ?? ""}
        pencairanHistory={
          pencairanModal
            ? (pencairanByFeeAgentId.get(pencairanModal.feeRecord.id) ?? [])
            : []
        }
        caraPembayaran={pencairanModal?.detail?.caraPembayaran}
        isSubmitting={ajukanPencairanMutation.isPending}
        onConfirm={(selected) => void handleConfirmAjukanPencairan(selected)}
      />

      <PencairanHistoryModal
        isOpen={!!historyModal}
        onClose={() => {
          setHistoryModal(null);
          setHistoryPreviewUrl(null);
        }}
        title={t('marketing:agents.historyModalTitle')}
        subtitle={historyModal?.saleLabel}
        records={historyModal?.records ?? []}
        caraPembayaran={historyModal?.caraPembayaran}
        previewUrl={historyPreviewUrl}
        onPreviewBukti={setHistoryPreviewUrl}
        onClosePreview={() => setHistoryPreviewUrl(null)}
      />

      <Modal
        isOpen={!!accountModalAgent}
        onClose={() => {
          setAccountModalAgent(null);
          setAccountPassword('');
        }}
        title={
          accountModalAgent?.hasAccount
            ? t('marketing:agents.accountModal.resetTitle')
            : t('marketing:agents.accountModal.createTitle')
        }
      >
        {accountModalAgent && (
          <form onSubmit={handleSubmitGenerateAccount} className="space-y-4">
            <div
              className="rounded-[12px] border p-4 text-sm"
              style={{ backgroundColor: 'var(--lk-surface-muted)', borderColor: 'var(--lk-border)' }}
            >
              <p className="font-bold text-[var(--lk-ink)]">{accountModalAgent.nama}</p>
              <p className="mt-1 font-mono text-xs text-[var(--lk-ink-muted)]">
                {accountModalAgent.email}
              </p>
            </div>
            <Input
              label={t('marketing:agents.accountModal.passwordLabel')}
              type="text"
              value={accountPassword}
              onChange={(e) => setAccountPassword(e.target.value)}
              placeholder={t('marketing:agents.accountModal.passwordPlaceholder')}
              required
            />
            <div
              className="flex justify-end gap-3 border-t pt-4"
              style={{ borderColor: 'var(--lk-border)' }}
            >
              <button
                type="button"
                onClick={() => {
                  setAccountModalAgent(null);
                  setAccountPassword('');
                }}
                className="cursor-pointer rounded-[10px] border bg-[var(--lk-surface)] px-4 py-2 text-sm font-semibold text-[var(--lk-ink-muted)] hover:bg-[var(--lk-surface-muted)]"
                style={{ borderColor: 'var(--lk-border)' }}
              >
                {t('common:actions.cancel')}
              </button>
              <button
                type="submit"
                disabled={generateAccountMutation.isPending}
                className="cursor-pointer rounded-[10px] bg-[var(--lk-primary)] px-5 py-2 text-sm font-semibold text-white hover:bg-[var(--lk-primary-hover)] disabled:opacity-50"
              >
                {generateAccountMutation.isPending
                  ? t('marketing:agents.accountModal.savingBtn')
                  : t('marketing:agents.accountModal.submitBtn')}
              </button>
            </div>
          </form>
        )}
      </Modal>

    </div>
  );
};

export default Agents;