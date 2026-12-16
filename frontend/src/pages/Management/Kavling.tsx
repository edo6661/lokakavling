import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import {
  UserCircle, ChevronDown, ChevronUp, Filter, ArrowUpDown,
  PieChart, CheckCircle2, Clock, Ban, Building2, FileText,
  Map, ScrollText, UploadCloud, FileSpreadsheet, Table2, MapPin, Edit2, Plus,
} from 'lucide-react';
import { useTranslation } from 'react-i18next';
import DataTable from '../../components/shared/DataTable';
import Modal from '../../components/shared/Modal';
import Input from '../../components/shared/Input';
import Select from '../../components/shared/Select';
import EmptyState from '../../components/shared/EmptyState';
import QueryErrorState from '../../components/shared/QueryErrorState';
import KavlingSitePlan from '../../components/management/KavlingSitePlan';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { useConfirm } from '../../context/ConfirmContext';
import {
  useGetKavlings, useCreateKavling, useUpdateKavling,
  useDeleteKavling, useUploadKavlingDocument,
  useUploadKavlingSertifikatTambahanDocument,
} from '../../hooks/queries/useKavling';
import { useGetPerumahan } from '../../hooks/queries/usePerumahan';
import { useGetBankRekening } from '../../hooks/queries/useBankRekening';
import type { KavlingData, CreateKavlingDTO, JenisKavling } from '../../services/kavling.service';
import { kavlingService } from '../../services/kavling.service';
import CurrencyInput from '../../components/shared/CurrencyInput';
import { isBuktiPdfUrl, openAuthFileInNewTab } from '../../utils/fileUrl';
import { InlineFilePreview } from '../../components/shared/FilePreviewModal';
import { handleApiError } from '../../utils/errorHandler';
import { formatCurrencyIdr } from '../../utils/i18nFormatters';

interface KavlingFormState {
  id: number | '';
  perumahanId: number | '';
  blok: string;
  nomorUnit: string;
  namaTipe: string;
  luasBangunan: number | '';
  luasTanah: number | '';
  hargaDasar: number | '';
  status: string;
  jenisKavling: JenisKavling;
  rekeningTujuanId: number | '';
  jumlahSertifikatTanah: number;
}

const initialFormState: KavlingFormState = {
  id: '',
  perumahanId: '',
  blok: '',
  nomorUnit: '',
  namaTipe: '',
  luasBangunan: '',
  luasTanah: '',
  hargaDasar: '',
  status: 'AVAILABLE',
  jenisKavling: 'PERUMAHAN',
  rekeningTujuanId: '',
  jumlahSertifikatTanah: 1,
};

const GENERIC_KAVLING_TIPE_OPTIONS = [
  'Tipe 36/72',
  'Tipe 45/84',
  'Tipe 60/105',
  'Tipe 72/120',
  'Ruko 2 Lantai',
  'Kavling Siap Bangun',
];

const KAVLING_STATUS_BADGE_CLASS: Record<string, string> = {
  AVAILABLE: 'bg-[#E8F5EE] text-[#1B6B4F] border-[#B8DFCA]',
  BOOKING: 'bg-[#FEF4E6] text-[#9E5810] border-[#F3D4A8]',
  TERJUAL: 'bg-[#EAF2F8] text-[#23537D] border-[#BDD6EA]',
  HOLD: 'bg-[#EFECE5] text-[#4E5753] border-[#D7D2C7]',
};

const Kavling = () => {
  const { t } = useTranslation(['management', 'enums', 'common']);
  const toast = useToast();
  const confirm = useConfirm();
  const { selectedPerumahan } = useAuth();
  const blobPdfMapRef = useRef<Record<string, boolean>>({});

  useEffect(() => {
    const map = blobPdfMapRef.current;
    return () => {
      Object.keys(map).forEach((blobUrl) => URL.revokeObjectURL(blobUrl));
    };
  }, []);

  const [isSummaryExpanded, setIsSummaryExpanded] = useState(false);
  const [isFilterExpanded, setIsFilterExpanded] = useState(true);

  const [searchParams, setSearchParams] = useSearchParams();
  const viewMode = searchParams.get('view') === 'siteplan' ? 'siteplan' : 'table';
  const page = Number(searchParams.get('page')) || 1;
  const search = searchParams.get('search') || '';
  const statusFilter = searchParams.get('status') || '';
  const jenisKavlingFilter = searchParams.get('jenisKavling') || '';
  const orderBy = searchParams.get('orderBy') || '';
  const limit = viewMode === 'siteplan' ? 200 : 10;

  const { data: perumahanList = [] } = useGetPerumahan();
  const { data: bankList = [] } = useGetBankRekening();
  const {
    data: kavlingResponse,
    isLoading,
    isError,
    refetch,
  } = useGetKavlings({
    page: viewMode === 'siteplan' ? 1 : page,
    limit,
    search,
    perumahanId: selectedPerumahan ? Number(selectedPerumahan.id) : undefined,
    status: statusFilter !== '' ? statusFilter : undefined,
    jenisKavling: jenisKavlingFilter !== '' ? (jenisKavlingFilter as JenisKavling) : undefined,
    orderBy: orderBy !== '' ? orderBy : undefined,
  });

  const kavlingData = useMemo(() => kavlingResponse?.items || [], [kavlingResponse?.items]);
  const meta = kavlingResponse?.meta;
  const summary = meta?.summary || {};

  const createMutation = useCreateKavling();
  const updateMutation = useUpdateKavling();
  const deleteMutation = useDeleteKavling();
  const uploadDocMutation = useUploadKavlingDocument();
  const uploadTambahanDocMutation = useUploadKavlingSertifikatTambahanDocument();

  const [isModalOpen, setIsModalOpen] = useState(false);
  const [formData, setFormData] = useState<KavlingFormState>(initialFormState);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [isEditing, setIsEditing] = useState(false);

  const [selectedDocKavling, setSelectedDocKavling] = useState<KavlingData | null>(null);
  const [docModalStep, setDocModalStep] = useState<string | null>(null);
  const [sitePlanDetail, setSitePlanDetail] = useState<KavlingData | null>(null);
  const [isExporting, setIsExporting] = useState(false);
  const [isExportingPengeluaran, setIsExportingPengeluaran] = useState(false);

  const tipeOptions = useMemo(() => {
    const existingTypes = kavlingData.map((k) => k.namaTipe).filter(Boolean);
    return Array.from(
      new Set([...GENERIC_KAVLING_TIPE_OPTIONS, ...existingTypes, formData.namaTipe].filter(Boolean)),
    );
  }, [kavlingData, formData.namaTipe]);

  const setViewMode = (mode: 'table' | 'siteplan') => {
    setSearchParams((prev) => {
      if (mode === 'siteplan') prev.set('view', 'siteplan');
      else prev.delete('view');
      prev.set('page', '1');
      return prev;
    });
  };

  const renderKavlingStatusBadge = (status: string) => {
    const key = status?.toUpperCase() ?? '';
    const badgeClass = KAVLING_STATUS_BADGE_CLASS[key] ?? 'bg-[#EFECE5] text-[#4E5753] border-[#D7D2C7]';
    const label = t(`enums:kavlingStatus.${key}`, { defaultValue: status });
    return (
      <span className={`px-2.5 py-0.5 rounded-full text-[11px] font-bold border ${badgeClass}`}>
        {label}
      </span>
    );
  };

  const handleExportExcel = async () => {
    setIsExporting(true);
    try {
      await kavlingService.exportExcel({
        search: search || undefined,
        perumahanId: selectedPerumahan ? Number(selectedPerumahan.id) : undefined,
        status: statusFilter !== '' ? statusFilter : undefined,
        jenisKavling: jenisKavlingFilter !== '' ? (jenisKavlingFilter as JenisKavling) : undefined,
        orderBy: orderBy !== '' ? orderBy : undefined,
      });
    } catch (error: unknown) {
      toast.error(handleApiError(error).message || t('common:errors.unexpected'));
    } finally {
      setIsExporting(false);
    }
  };

  const handleExportPengeluaranExcel = async () => {
    setIsExportingPengeluaran(true);
    try {
      await kavlingService.exportPengeluaranExcel({
        search: search || undefined,
        perumahanId: selectedPerumahan ? Number(selectedPerumahan.id) : undefined,
        status: statusFilter !== '' ? statusFilter : undefined,
        jenisKavling: jenisKavlingFilter !== '' ? (jenisKavlingFilter as JenisKavling) : undefined,
        orderBy: orderBy !== '' ? orderBy : undefined,
      });
    } catch (error: unknown) {
      toast.error(handleApiError(error).message || t('common:errors.unexpected'));
    } finally {
      setIsExportingPengeluaran(false);
    }
  };

  const handlePageChange = (newPage: number) => {
    setSearchParams((prev) => {
      prev.set('page', String(newPage));
      return prev;
    });
  };

  const handleCurrencyChange = (name: string, value: number) => {
    setFormData((prev) => ({ ...prev, [name]: value }));
    if (errors[name]) {
      setErrors((prev) => {
        const newErrors = { ...prev };
        delete newErrors[name];
        return newErrors;
      });
    }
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
      if (e.target.value) prev.set('status', e.target.value);
      else prev.delete('status');
      prev.set('page', '1');
      return prev;
    });
  };

  const handleJenisKavlingFilterChange = (e: React.ChangeEvent<HTMLSelectElement>) => {
    setSearchParams((prev) => {
      if (e.target.value) prev.set('jenisKavling', e.target.value);
      else prev.delete('jenisKavling');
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

  const hasDocForType = (
    row: KavlingData,
    docType: 'filePbg' | 'fileSertifikatTanah' | 'fileNopPbb',
  ) => {
    if (row[docType]) return true;
    return row.sertifikatTanahTambahan?.some((item) => item[docType]) ?? false;
  };

  const DokumenIcons = ({ row }: { row: KavlingData }) => {
    const IconNode = ({
      active,
      icon: IconComp,
      title,
      step,
    }: {
      active: boolean;
      icon: React.ComponentType<{ size?: number; strokeWidth?: number }>;
      title: string;
      step: string;
    }) => (
      <button
        type="button"
        title={title}
        aria-label={title}
        onClick={(e) => {
          e.stopPropagation();
          setSelectedDocKavling(row);
          setDocModalStep(step);
        }}
        className={`p-1.5 rounded-lg border transition-all duration-200 flex items-center justify-center cursor-pointer ${
          active
            ? 'bg-[#E8F5EE] border-[#B8DFCA] text-[#1B6B4F] hover:bg-[#d7eee2]'
            : 'bg-[#F6F4EF] border-[#E2DDD3] text-[#6E7B77] hover:bg-[#EFECE5]'
        }`}
      >
        <IconComp size={14} strokeWidth={active ? 2.4 : 1.7} />
      </button>
    );

    const pbgOk = hasDocForType(row, 'filePbg');
    const tanahOk = hasDocForType(row, 'fileSertifikatTanah');
    const pbbOk = hasDocForType(row, 'fileNopPbb');

    return (
      <div className="flex items-center gap-1">
        <IconNode active={pbgOk} icon={FileText} title={t('management:kavling.docs.pbg')} step="PBG" />
        <div className={`w-2 h-0.5 rounded-full ${pbgOk && tanahOk ? 'bg-[#B8DFCA]' : 'bg-[#E2DDD3]'}`} />
        <IconNode active={tanahOk} icon={ScrollText} title={t('management:kavling.docs.sertifikat')} step="SERTIFIKAT" />
        <div className={`w-2 h-0.5 rounded-full ${tanahOk && pbbOk ? 'bg-[#B8DFCA]' : 'bg-[#E2DDD3]'}`} />
        <IconNode active={pbbOk} icon={Map} title={t('management:kavling.docs.nop')} step="NOP" />
      </div>
    );
  };

  const columns = [
    {
      header: t('management:kavling.cols.blok'),
      accessor: 'blok',
      sortable: true,
      render: (val: string) => <span className="font-mono font-bold text-[#16221F]">{val}</span>,
    },
    {
      header: t('management:kavling.cols.no'),
      accessor: 'nomorUnit',
      sortable: true,
      render: (val: string) => <span className="font-mono font-semibold text-[#16221F]">{val}</span>,
    },
    {
      header: t('management:kavling.cols.jenis'),
      accessor: 'jenisKavling',
      render: (val: JenisKavling) => {
        const isRuko = val === 'RUKO';
        const label = isRuko
          ? t('management:kavling.jenisRuko')
          : t('management:kavling.jenisPerumahan');
        return (
          <span
            className={`px-2.5 py-0.5 rounded-full text-[11px] font-bold border ${
              isRuko
                ? 'bg-[#FBF0E4] text-[#9E5810] border-[#F3D4A8]'
                : 'bg-[#E6EFEA] text-[#14332D] border-[#B8DFCA]'
            }`}
          >
            {label}
          </span>
        );
      },
    },
    { header: t('management:kavling.cols.tipe'), accessor: 'namaTipe', sortable: true },
    {
      header: t('management:kavling.cols.lbLt'),
      accessor: 'luasBangunan',
      render: (_: unknown, row: KavlingData) => (
        <span className="tabular-nums text-[#52605C] font-medium">
          {row.luasBangunan} / {row.luasTanah} m²
        </span>
      ),
    },
    {
      header: t('management:kavling.cols.hargaDasar'),
      accessor: 'hargaDasar',
      sortable: true,
      render: (val: number) => (
        <span className="tabular-nums font-bold text-[#16221F]">{formatCurrencyIdr(val)}</span>
      ),
    },
    {
      header: t('management:kavling.cols.dokumen'),
      accessor: 'id',
      render: (_: unknown, row: KavlingData) => <DokumenIcons row={row} />,
    },
    {
      header: t('management:kavling.cols.status'),
      accessor: 'status',
      sortable: true,
      render: (val: string) => renderKavlingStatusBadge(val),
    },
  ];

  const expandedRowRender = (row: KavlingData) => {
    const activeSale = row.penjualan?.[0];
    const statusKey = row.status?.toUpperCase();
    const isBookedOrSold = ['BOOKING', 'TERJUAL'].includes(statusKey);
    const isTerjual = statusKey === 'TERJUAL';
    const panelClass = isTerjual
      ? 'bg-[#EAF2F8] border border-[#BDD6EA]'
      : 'bg-[#FEF4E6] border border-[#F3D4A8]';
    const iconClass = isTerjual
      ? 'bg-white text-[#23537D]'
      : 'bg-white text-[#9E5810]';
    const labelClass = isTerjual ? 'text-[#23537D]' : 'text-[#9E5810]';

    return (
      <div className="p-4 bg-[#F6F4EF]/60 border-t border-[#E2DDD3]">
        {isBookedOrSold && activeSale ? (
          <div className={`flex items-center gap-4 p-4 rounded-[12px] max-w-lg ${panelClass}`}>
            <div className={`w-11 h-11 rounded-full flex items-center justify-center shrink-0 ${iconClass}`}>
              <UserCircle size={22} aria-hidden="true" />
            </div>
            <div>
              <p className={`text-[11px] font-bold uppercase tracking-wider mb-0.5 ${labelClass}`}>
                {isTerjual
                  ? t('management:kavling.expanded.buyerInfo')
                  : t('management:kavling.expanded.bookerInfo')}
              </p>
              <p className="text-sm font-bold text-[#16221F]">
                {activeSale.customer?.nama || t('management:kavling.expanded.unknown')}
              </p>
              <p className="text-xs font-medium text-[#52605C] mt-0.5 tabular-nums">
                {t('management:kavling.expanded.phone', { phone: activeSale.customer?.noHp || '-' })}
              </p>
            </div>
          </div>
        ) : (
          <div className="max-w-lg bg-white border border-[#E2DDD3] rounded-[12px] p-3">
            <EmptyState
              compact
              icon={UserCircle}
              title={t('management:kavling.expanded.noSaleTitle')}
              description={t('management:kavling.expanded.noSaleDesc')}
            />
          </div>
        )}
      </div>
    );
  };

  const openModal = (item?: KavlingData) => {
    if (item) {
      setFormData({
        id: item.id,
        perumahanId: item.perumahanId,
        blok: item.blok,
        nomorUnit: item.nomorUnit,
        namaTipe: item.namaTipe,
        luasBangunan: item.luasBangunan,
        luasTanah: item.luasTanah,
        hargaDasar: item.hargaDasar,
        status: item.status,
        jenisKavling: item.jenisKavling,
        rekeningTujuanId: item.rekeningTujuanId || '',
        jumlahSertifikatTanah: item.jumlahSertifikatTanah ?? 1,
      });
      setIsEditing(true);
    } else {
      setFormData({
        ...initialFormState,
        perumahanId: selectedPerumahan ? Number(selectedPerumahan.id) : '',
      });
      setIsEditing(false);
    }
    setErrors({});
    setIsModalOpen(true);
  };

  const closeModal = () => {
    setIsModalOpen(false);
    setFormData(initialFormState);
  };

  const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => {
    const { name, value, type } = e.target;
    const parsedValue =
      type === 'number' || name === 'jumlahSertifikatTanah'
        ? (value === '' ? '' : Number(value))
        : value;
    setFormData((prev) => ({ ...prev, [name]: parsedValue as never }));
    if (errors[name]) {
      setErrors((prev) => {
        const newErrors = { ...prev };
        delete newErrors[name];
        return newErrors;
      });
    }
  };

  const validateForm = () => {
    const newErrors: Record<string, string> = {};
    if (!formData.perumahanId) newErrors.perumahanId = t('management:kavling.validation.perumahanRequired');
    if (!formData.blok.trim()) newErrors.blok = t('management:kavling.validation.blokRequired');
    if (!formData.nomorUnit.trim()) newErrors.nomorUnit = t('management:kavling.validation.nomorUnitRequired');
    if (!formData.namaTipe.trim()) newErrors.namaTipe = t('management:kavling.validation.tipeRequired');
    if (formData.luasBangunan === '' || formData.luasBangunan < 0) {
      newErrors.luasBangunan = t('management:kavling.validation.lbInvalid');
    }
    if (formData.luasTanah === '' || formData.luasTanah <= 0) {
      newErrors.luasTanah = t('management:kavling.validation.ltInvalid');
    }
    if (formData.hargaDasar === '' || formData.hargaDasar <= 0) {
      newErrors.hargaDasar = t('management:kavling.validation.hargaInvalid');
    }
    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!validateForm()) return;
    const payload: CreateKavlingDTO = {
      perumahanId: Number(formData.perumahanId),
      blok: formData.blok,
      nomorUnit: formData.nomorUnit,
      namaTipe: formData.namaTipe,
      luasBangunan: Number(formData.luasBangunan),
      luasTanah: Number(formData.luasTanah),
      hargaDasar: Number(formData.hargaDasar),
      status: formData.status,
      jenisKavling: formData.jenisKavling,
      rekeningTujuanId: formData.rekeningTujuanId !== '' ? Number(formData.rekeningTujuanId) : undefined,
      jumlahSertifikatTanah: formData.jumlahSertifikatTanah,
    };
    try {
      if (isEditing && formData.id !== '') {
        await updateMutation.mutateAsync({ id: formData.id as number, data: payload });
        toast.success(t('management:kavling.messages.updateSuccess'));
      } else {
        await createMutation.mutateAsync(payload);
        toast.success(t('management:kavling.messages.createSuccess'));
      }
      closeModal();
    } catch (error: unknown) {
      const { message, errors: backendErrors } = handleApiError(error);
      if (backendErrors && Array.isArray(backendErrors)) {
        const fieldErrors: Record<string, string> = {};
        backendErrors.forEach((err: { field: string; message: string }) => {
          fieldErrors[err.field] = err.message;
        });
        setErrors(fieldErrors);
      } else {
        toast.error(message || t('common:errors.unexpected'));
      }
    }
  };

  const handleDelete = async (item: KavlingData) => {
    const ok = await confirm({
      variant: 'danger',
      message: t('management:kavling.messages.deleteConfirm', {
        blok: item.blok,
        unit: item.nomorUnit,
      }),
    });
    if (!ok) return;

    try {
      await deleteMutation.mutateAsync(item.id);
      toast.success(t('management:kavling.messages.deleteSuccess'));
    } catch (error: unknown) {
      toast.error(handleApiError(error).message || t('common:errors.unexpected'));
    }
  };

  const getDocUrl = (
    kavling: KavlingData,
    docType: 'filePbg' | 'fileSertifikatTanah' | 'fileNopPbb',
    urutan: number,
  ) => {
    if (urutan === 1) return kavling[docType] ?? null;
    const row = kavling.sertifikatTanahTambahan?.find((item) => item.urutan === urutan);
    return row?.[docType] ?? null;
  };

  const handleUploadDoc = async (
    docType: 'filePbg' | 'fileSertifikatTanah' | 'fileNopPbb',
    file: File,
    urutan = 1,
  ) => {
    if (!selectedDocKavling) return;

    if (!file.type.startsWith('image/') && file.type !== 'application/pdf') {
      toast.error(t('management:kavling.docs.invalidFileType'));
      return;
    }

    const previewUrl = URL.createObjectURL(file);
    blobPdfMapRef.current[previewUrl] = file.type === 'application/pdf';

    try {
      if (urutan === 1) {
        await uploadDocMutation.mutateAsync({ id: selectedDocKavling.id, docType, file });
        setSelectedDocKavling((prev) =>
          prev ? { ...prev, [docType]: previewUrl } : prev,
        );
      } else {
        await uploadTambahanDocMutation.mutateAsync({
          id: selectedDocKavling.id,
          urutan,
          docType,
          file,
        });
        setSelectedDocKavling((prev) => {
          if (!prev) return prev;
          const existing = [...(prev.sertifikatTanahTambahan ?? [])];
          const idx = existing.findIndex((item) => item.urutan === urutan);
          const nextRow = {
            id: idx >= 0 ? existing[idx]?.id ?? 0 : 0,
            kavlingId: selectedDocKavling.id,
            urutan,
            filePbg: idx >= 0 ? existing[idx]?.filePbg ?? null : null,
            fileSertifikatTanah: idx >= 0 ? existing[idx]?.fileSertifikatTanah ?? null : null,
            fileNopPbb: idx >= 0 ? existing[idx]?.fileNopPbb ?? null : null,
            nopd: idx >= 0 ? existing[idx]?.nopd ?? null : null,
            [docType]: previewUrl,
          };
          if (idx >= 0) existing[idx] = { ...existing[idx], ...nextRow };
          else existing.push(nextRow);
          return { ...prev, sertifikatTanahTambahan: existing };
        });
      }
      toast.success(t('management:kavling.docs.uploadSuccess'));
    } catch (err: unknown) {
      toast.error(handleApiError(err).message || t('common:errors.unexpected'));
    }
  };

  const renderFileBox = (
    title: string,
    docType: 'filePbg' | 'fileSertifikatTanah' | 'fileNopPbb',
    url: string | null | undefined,
    urutan = 1,
  ) => {
    const isPdf = url
      ? url.startsWith('blob:')
        ? Boolean(blobPdfMapRef.current[url])
        : isBuktiPdfUrl(url)
      : false;
    const isUploading =
      uploadDocMutation.isPending || uploadTambahanDocMutation.isPending;

    return (
      <div className="bg-white p-4 rounded-[12px] border border-[#E2DDD3] flex flex-col gap-3">
        <div className="flex justify-between items-center gap-2">
          <div className="flex flex-col">
            <h5 className="text-xs font-bold text-[#16221F] uppercase tracking-wider">{title}</h5>
            {urutan > 1 && (
              <span className="text-[11px] font-semibold text-[#14332D]">
                {t('management:kavling.docs.certIndex', { index: urutan })}
              </span>
            )}
          </div>
          <label
            className={`flex items-center justify-center gap-2 px-3 py-1.5 bg-[#F6F4EF] text-[#16221F] text-xs font-semibold rounded-[10px] border border-[#E2DDD3] transition-colors ${
              isUploading
                ? 'opacity-50 cursor-not-allowed'
                : 'hover:bg-[#E6EFEA] hover:border-[#14332D]/30 cursor-pointer'
            }`}
          >
            <UploadCloud size={14} aria-hidden="true" />
            {url ? t('management:kavling.docs.replaceFile') : t('management:kavling.docs.uploadFile')}
            <input
              type="file"
              accept="image/*,.pdf"
              className="hidden"
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (file) handleUploadDoc(docType, file, urutan);
                e.target.value = '';
              }}
              disabled={isUploading}
            />
          </label>
        </div>

        {url ? (
          <div className="w-full h-64 bg-[#F6F4EF] rounded-[10px] border border-[#E2DDD3] overflow-hidden relative group">
            <InlineFilePreview url={url} title={title} isPdf={isPdf} />
            <div className="absolute inset-0 bg-[#14332D]/40 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center pointer-events-none">
              <button
                type="button"
                onClick={() => void openAuthFileInNewTab(url)}
                className="pointer-events-auto px-4 py-2 bg-white text-[#16221F] text-xs font-bold rounded-[10px] shadow-md hover:bg-[#F6F4EF] transition-colors cursor-pointer"
              >
                {t('management:kavling.docs.openNewTab')}
              </button>
            </div>
          </div>
        ) : (
          <div className="w-full h-24 bg-[#F6F4EF]/60 rounded-[10px] border border-dashed border-[#C9C2B4] flex flex-col items-center justify-center text-[#6E7B77] gap-1">
            <span className="text-xs font-medium">{t('management:kavling.docs.emptyDoc')}</span>
          </div>
        )}
      </div>
    );
  };

  const renderDocStepPanels = (
    docType: 'filePbg' | 'fileSertifikatTanah' | 'fileNopPbb',
    title: string,
  ) => {
    if (!selectedDocKavling) return null;
    const jumlah = Math.max(1, selectedDocKavling.jumlahSertifikatTanah ?? 1);

    return (
      <div className="space-y-5">
        {Array.from({ length: jumlah }, (_, idx) => idx + 1).map((urutan) => (
          <div key={`${docType}-${urutan}`}>
            {jumlah > 1 && (
              <p className="text-xs font-bold text-[#14332D] uppercase tracking-wider mb-2.5">
                {t('management:kavling.docs.certIndex', { index: urutan })}
              </p>
            )}
            {renderFileBox(title, docType, getDocUrl(selectedDocKavling, docType, urutan), urutan)}
          </div>
        ))}
      </div>
    );
  };

  const filteredBanks = bankList.filter((b) =>
    formData.perumahanId ? b.perumahanId === Number(formData.perumahanId) : true,
  );

  if (isError) {
    return (
      <div className="max-w-[1600px] mx-auto py-8">
        <QueryErrorState onRetry={() => refetch()} />
      </div>
    );
  }

  return (
    <div className="max-w-[1600px] mx-auto space-y-6">
      {/* Page Header & View Mode Switcher */}
      <div className="bg-white rounded-[14px] border border-[#E2DDD3] px-5 py-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="font-heading text-xl sm:text-2xl font-bold text-[#16221F] tracking-tight">
            {t('management:kavling.title')}
          </h1>
          <p className="text-xs sm:text-sm text-[#52605C] mt-0.5 font-medium">
            {t('management:kavling.subtitle')}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <div
            role="tablist"
            aria-label={t('management:kavling.title')}
            className="inline-flex p-1 rounded-full bg-[#EFECE5] border border-[#E2DDD3]"
          >
            <button
              type="button"
              role="tab"
              aria-selected={viewMode === 'table'}
              onClick={() => setViewMode('table')}
              className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-xs font-semibold transition-all cursor-pointer ${
                viewMode === 'table'
                  ? 'bg-[#14332D] text-white shadow-sm'
                  : 'text-[#52605C] hover:text-[#16221F]'
              }`}
            >
              <Table2 size={14} aria-hidden="true" />
              {t('management:kavling.viewTable')}
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={viewMode === 'siteplan'}
              onClick={() => setViewMode('siteplan')}
              className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-xs font-semibold transition-all cursor-pointer ${
                viewMode === 'siteplan'
                  ? 'bg-[#14332D] text-white shadow-sm'
                  : 'text-[#52605C] hover:text-[#16221F]'
              }`}
            >
              <MapPin size={14} aria-hidden="true" />
              {t('management:kavling.viewSitePlan')}
            </button>
          </div>

          {viewMode === 'siteplan' && (
            <button
              type="button"
              onClick={() => openModal()}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-[10px] bg-[#14332D] hover:bg-[#1D473F] text-white text-xs font-semibold transition-colors cursor-pointer"
            >
              <Plus size={15} aria-hidden="true" />
              {t('common:actions.add')}
            </button>
          )}
        </div>
      </div>

      {/* Summary Accordion */}
      <div className="bg-white rounded-[14px] border border-[#E2DDD3] overflow-hidden">
        <button
          type="button"
          className="w-full p-4 border-b border-[#E2DDD3] flex justify-between items-center cursor-pointer bg-[#F6F4EF]/60 hover:bg-[#F6F4EF] transition-colors"
          onClick={() => setIsSummaryExpanded(!isSummaryExpanded)}
        >
          <div className="flex items-center gap-2.5">
            <PieChart size={18} className="text-[#14332D]" aria-hidden="true" />
            <h2 className="font-bold text-[#16221F] text-sm tracking-tight">
              {t('management:kavling.summaryTitle')}
            </h2>
          </div>
          {isSummaryExpanded ? (
            <ChevronUp size={18} className="text-[#52605C]" aria-hidden="true" />
          ) : (
            <ChevronDown size={18} className="text-[#52605C]" aria-hidden="true" />
          )}
        </button>
        {isSummaryExpanded && (
          <div className="p-5 grid grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-4">
            <div className="bg-white border border-[#E2DDD3] p-4 rounded-[12px]">
              <div className="flex items-center gap-2 mb-2">
                <div className="w-8 h-8 rounded-[10px] bg-[#E6EFEA] flex items-center justify-center">
                  <Building2 size={16} className="text-[#14332D]" aria-hidden="true" />
                </div>
                <p className="text-xs font-bold text-[#52605C] uppercase">{t('management:kavling.totalUnit')}</p>
              </div>
              <p className="text-2xl font-extrabold text-[#16221F] tabular-nums">{meta?.totalItems || 0}</p>
            </div>
            <div className="bg-[#E8F5EE] border border-[#B8DFCA] p-4 rounded-[12px]">
              <div className="flex items-center gap-2 mb-2">
                <div className="w-8 h-8 rounded-[10px] bg-white flex items-center justify-center">
                  <CheckCircle2 size={16} className="text-[#1B6B4F]" aria-hidden="true" />
                </div>
                <p className="text-xs font-bold text-[#1B6B4F] uppercase">{t('enums:kavlingStatus.AVAILABLE')}</p>
              </div>
              <p className="text-2xl font-extrabold text-[#1B6B4F] tabular-nums">{summary['AVAILABLE'] || 0}</p>
            </div>
            <div className="bg-[#FEF4E6] border border-[#F3D4A8] p-4 rounded-[12px]">
              <div className="flex items-center gap-2 mb-2">
                <div className="w-8 h-8 rounded-[10px] bg-white flex items-center justify-center">
                  <Clock size={16} className="text-[#9E5810]" aria-hidden="true" />
                </div>
                <p className="text-xs font-bold text-[#9E5810] uppercase">{t('enums:kavlingStatus.BOOKING')}</p>
              </div>
              <p className="text-2xl font-extrabold text-[#9E5810] tabular-nums">{summary['BOOKING'] || 0}</p>
            </div>
            <div className="bg-[#EAF2F8] border border-[#BDD6EA] p-4 rounded-[12px]">
              <div className="flex items-center gap-2 mb-2">
                <div className="w-8 h-8 rounded-[10px] bg-white flex items-center justify-center">
                  <CheckCircle2 size={16} className="text-[#23537D]" aria-hidden="true" />
                </div>
                <p className="text-xs font-bold text-[#23537D] uppercase">{t('enums:kavlingStatus.TERJUAL')}</p>
              </div>
              <p className="text-2xl font-extrabold text-[#23537D] tabular-nums">{summary['TERJUAL'] || 0}</p>
            </div>
            <div className="bg-[#EFECE5] border border-[#D7D2C7] p-4 rounded-[12px]">
              <div className="flex items-center gap-2 mb-2">
                <div className="w-8 h-8 rounded-[10px] bg-white flex items-center justify-center">
                  <Ban size={16} className="text-[#4E5753]" aria-hidden="true" />
                </div>
                <p className="text-xs font-bold text-[#4E5753] uppercase">{t('enums:kavlingStatus.HOLD')}</p>
              </div>
              <p className="text-2xl font-extrabold text-[#4E5753] tabular-nums">{summary['HOLD'] || 0}</p>
            </div>
          </div>
        )}
      </div>

      {/* Filter & Export */}
      <div className="bg-white rounded-[14px] border border-[#E2DDD3] overflow-hidden">
        <button
          type="button"
          className="w-full p-4 border-b border-[#E2DDD3] flex justify-between items-center cursor-pointer bg-[#F6F4EF]/60 hover:bg-[#F6F4EF] transition-colors"
          onClick={() => setIsFilterExpanded(!isFilterExpanded)}
        >
          <div className="flex items-center gap-2.5">
            <Filter size={18} className="text-[#14332D]" aria-hidden="true" />
            <h2 className="font-bold text-[#16221F] text-sm tracking-tight">
              {t('management:kavling.filterTitle')}
            </h2>
          </div>
          {isFilterExpanded ? (
            <ChevronUp size={18} className="text-[#52605C]" aria-hidden="true" />
          ) : (
            <ChevronDown size={18} className="text-[#52605C]" aria-hidden="true" />
          )}
        </button>
        {isFilterExpanded && (
          <div className="p-5 space-y-4 bg-white">
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div className="relative">
                <label
                  htmlFor="kavling-filter-jenis"
                  className="text-[11px] font-bold text-[#52605C] uppercase tracking-wider mb-1.5 block"
                >
                  {t('management:kavling.filterJenis')}
                </label>
                <select
                  id="kavling-filter-jenis"
                  className="w-full px-3.5 py-2.5 bg-white border border-[#E2DDD3] rounded-[10px] text-sm font-medium text-[#16221F] focus:outline-none focus:ring-2 focus:ring-[#14332D]/15 focus:border-[#14332D] appearance-none"
                  value={jenisKavlingFilter}
                  onChange={handleJenisKavlingFilterChange}
                >
                  <option value="">{t('management:kavling.allJenis')}</option>
                  <option value="PERUMAHAN">{t('management:kavling.jenisPerumahan')}</option>
                  <option value="RUKO">{t('management:kavling.jenisRuko')}</option>
                </select>
                <ChevronDown size={16} className="absolute right-3 top-9 pointer-events-none text-[#6E7B77]" aria-hidden="true" />
              </div>

              <div className="relative">
                <label
                  htmlFor="kavling-filter-status"
                  className="text-[11px] font-bold text-[#52605C] uppercase tracking-wider mb-1.5 block"
                >
                  {t('management:kavling.filterStatus')}
                </label>
                <select
                  id="kavling-filter-status"
                  className="w-full px-3.5 py-2.5 bg-white border border-[#E2DDD3] rounded-[10px] text-sm font-medium text-[#16221F] focus:outline-none focus:ring-2 focus:ring-[#14332D]/15 focus:border-[#14332D] appearance-none"
                  value={statusFilter}
                  onChange={handleStatusFilterChange}
                >
                  <option value="">{t('management:kavling.allStatus')}</option>
                  <option value="AVAILABLE">{t('enums:kavlingStatus.AVAILABLE')}</option>
                  <option value="BOOKING">{t('enums:kavlingStatus.BOOKING')}</option>
                  <option value="TERJUAL">{t('enums:kavlingStatus.TERJUAL')}</option>
                  <option value="HOLD">{t('enums:kavlingStatus.HOLD')}</option>
                </select>
                <ChevronDown size={16} className="absolute right-3 top-9 pointer-events-none text-[#6E7B77]" aria-hidden="true" />
              </div>

              <div className="relative">
                <label
                  htmlFor="kavling-sort-by"
                  className="text-[11px] font-bold text-[#52605C] uppercase tracking-wider mb-1.5 block"
                >
                  {t('management:kavling.sortBy')}
                </label>
                <select
                  id="kavling-sort-by"
                  className="w-full pl-9 pr-8 py-2.5 bg-white border border-[#E2DDD3] rounded-[10px] text-sm font-medium text-[#16221F] focus:outline-none focus:ring-2 focus:ring-[#14332D]/15 focus:border-[#14332D] appearance-none"
                  value={orderBy}
                  onChange={handleSortChange}
                >
                  <option value="">{t('management:kavling.sortNewest')}</option>
                  <option value="hargaDasar:asc">{t('management:kavling.sortPriceAsc')}</option>
                  <option value="hargaDasar:desc">{t('management:kavling.sortPriceDesc')}</option>
                  <option value="luasBangunan:desc">{t('management:kavling.sortLbDesc')}</option>
                  <option value="blok:asc">{t('management:kavling.sortBlokAsc')}</option>
                </select>
                <ArrowUpDown size={15} className="absolute left-3 top-9 pointer-events-none text-[#6E7B77]" aria-hidden="true" />
                <ChevronDown size={16} className="absolute right-3 top-9 pointer-events-none text-[#6E7B77]" aria-hidden="true" />
              </div>
            </div>

            <div className="flex flex-wrap justify-end gap-2.5">
              <button
                type="button"
                onClick={handleExportPengeluaranExcel}
                disabled={isExportingPengeluaran}
                className="inline-flex items-center gap-2 px-4 py-2 bg-[#C87D32] hover:bg-[#AE6A26] disabled:opacity-60 disabled:cursor-not-allowed text-white text-xs font-bold rounded-[10px] transition-colors cursor-pointer"
              >
                <FileSpreadsheet size={16} aria-hidden="true" />
                {isExportingPengeluaran ? t('management:kavling.exporting') : t('management:kavling.exportExpense')}
              </button>
              <button
                type="button"
                onClick={handleExportExcel}
                disabled={isExporting}
                className="inline-flex items-center gap-2 px-4 py-2 bg-[#1B6B4F] hover:bg-[#14523C] disabled:opacity-60 disabled:cursor-not-allowed text-white text-xs font-bold rounded-[10px] transition-colors cursor-pointer"
              >
                <FileSpreadsheet size={16} aria-hidden="true" />
                {isExporting ? t('management:kavling.exporting') : t('management:kavling.exportExcel')}
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Main Content: Site Plan Visual or DataTable */}
      {viewMode === 'siteplan' ? (
        <KavlingSitePlan
          kavlings={kavlingData}
          isLoading={isLoading}
          onSelectKavling={(kavling) => setSitePlanDetail(kavling)}
        />
      ) : (
        <DataTable
          title={t('management:kavling.tableTitle')}
          columns={columns}
          data={kavlingData}
          isLoading={isLoading}
          onAdd={() => openModal()}
          onEdit={(item) => openModal(item as KavlingData)}
          onDelete={(item) => handleDelete(item as KavlingData)}
          expandedRowRender={expandedRowRender}
          serverSide={true}
          searchTerm={search}
          onSearchChange={handleSearchChange}
          searchPlaceholder={t('management:kavling.searchPlaceholder')}
          page={page}
          totalPages={meta?.totalPages || 1}
          onPageChange={handlePageChange}
        />
      )}

      {/* Site Plan Detail Modal */}
      <Modal
        isOpen={Boolean(sitePlanDetail)}
        onClose={() => setSitePlanDetail(null)}
        title={
          sitePlanDetail
            ? t('management:kavling.sitePlan.detailTitle', {
                code: `${sitePlanDetail.blok}-${sitePlanDetail.nomorUnit}`,
              })
            : ''
        }
      >
        {sitePlanDetail && (
          <div className="space-y-5">
            <div className="p-4 rounded-[12px] bg-[#14332D] text-white flex items-center justify-between gap-4">
              <div>
                <p className="text-[11px] text-[#CBD7D3] uppercase tracking-wider font-semibold">
                  {sitePlanDetail.namaTipe}
                </p>
                <p className="font-mono text-2xl font-extrabold mt-0.5">
                  {sitePlanDetail.blok}-{sitePlanDetail.nomorUnit}
                </p>
              </div>
              <div className="text-right space-y-1">
                {renderKavlingStatusBadge(sitePlanDetail.status)}
                <p className="text-sm font-bold tabular-nums">
                  {formatCurrencyIdr(sitePlanDetail.hargaDasar)}
                </p>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3 text-sm">
              <div className="p-3 rounded-[10px] bg-[#F6F4EF] border border-[#E2DDD3]">
                <p className="text-[11px] font-bold text-[#52605C] uppercase">
                  {t('management:kavling.cols.lbLt')}
                </p>
                <p className="font-bold text-[#16221F] tabular-nums mt-0.5">
                  {sitePlanDetail.luasBangunan} / {sitePlanDetail.luasTanah} m²
                </p>
              </div>
              <div className="p-3 rounded-[10px] bg-[#F6F4EF] border border-[#E2DDD3]">
                <p className="text-[11px] font-bold text-[#52605C] uppercase">
                  {t('management:kavling.cols.jenis')}
                </p>
                <p className="font-bold text-[#16221F] mt-0.5">
                  {sitePlanDetail.jenisKavling === 'RUKO'
                    ? t('management:kavling.jenisRuko')
                    : t('management:kavling.jenisPerumahan')}
                </p>
              </div>
            </div>

            {expandedRowRender(sitePlanDetail)}

            <div>
              <p className="text-xs font-bold text-[#52605C] uppercase tracking-wider mb-2">
                {t('management:kavling.cols.dokumen')}
              </p>
              <DokumenIcons row={sitePlanDetail} />
            </div>

            <div className="flex justify-end gap-2.5 pt-3 border-t border-[#E2DDD3]">
              <button
                type="button"
                onClick={() => setSitePlanDetail(null)}
                className="px-4 py-2 text-xs font-semibold text-[#16221F] bg-white border border-[#E2DDD3] rounded-[10px] hover:bg-[#F6F4EF] cursor-pointer"
              >
                {t('common:actions.close')}
              </button>
              <button
                type="button"
                onClick={() => {
                  const target = sitePlanDetail;
                  setSitePlanDetail(null);
                  openModal(target);
                }}
                className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-[#14332D] hover:bg-[#1D473F] rounded-[10px] cursor-pointer"
              >
                <Edit2 size={14} aria-hidden="true" />
                {t('management:kavling.sitePlan.editUnit')}
              </button>
            </div>
          </div>
        )}
      </Modal>

      {/* Add / Edit Kavling Modal */}
      <Modal
        isOpen={isModalOpen}
        onClose={closeModal}
        title={isEditing ? t('management:kavling.form.editTitle') : t('management:kavling.form.addTitle')}
      >
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="bg-[#F6F4EF]/70 p-4 rounded-[12px] border border-[#E2DDD3]">
            <h4 className="text-sm font-bold text-[#16221F] mb-4 border-b border-[#E2DDD3] pb-2">
              {t('management:kavling.form.sectionInfo')}
            </h4>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <Select
                label={t('management:kavling.form.perumahan')}
                name="perumahanId"
                value={formData.perumahanId}
                onChange={handleChange}
                options={[
                  { value: '', label: t('management:kavling.form.selectPerumahan') },
                  ...perumahanList.map((p) => ({ value: p.id, label: p.nama })),
                ]}
                error={errors.perumahanId}
                disabled={isEditing}
              />
              <Select
                label={t('management:kavling.form.status')}
                name="status"
                value={formData.status}
                onChange={handleChange}
                options={[
                  { value: 'AVAILABLE', label: t('enums:kavlingStatus.AVAILABLE') },
                  { value: 'BOOKING', label: t('enums:kavlingStatus.BOOKING') },
                  { value: 'TERJUAL', label: t('enums:kavlingStatus.TERJUAL') },
                  { value: 'HOLD', label: t('enums:kavlingStatus.HOLD') },
                ]}
              />
              <Select
                label={t('management:kavling.form.jenis')}
                name="jenisKavling"
                value={formData.jenisKavling}
                onChange={handleChange}
                options={[
                  { value: 'PERUMAHAN', label: t('management:kavling.jenisPerumahan') },
                  { value: 'RUKO', label: t('management:kavling.jenisRuko') },
                ]}
              />
              <Select
                label={t('management:kavling.form.certCount')}
                name="jumlahSertifikatTanah"
                value={formData.jumlahSertifikatTanah}
                onChange={handleChange}
                options={[
                  { value: 1, label: t('management:kavling.form.cert1') },
                  { value: 2, label: t('management:kavling.form.cert2') },
                ]}
              />
              <Input
                label={t('management:kavling.form.blok')}
                name="blok"
                value={formData.blok}
                onChange={handleChange}
                error={errors.blok}
                placeholder={t('management:kavling.form.blokPlaceholder')}
              />
              <Input
                label={t('management:kavling.form.nomorUnit')}
                name="nomorUnit"
                value={formData.nomorUnit}
                onChange={handleChange}
                error={errors.nomorUnit}
                placeholder={t('management:kavling.form.nomorUnitPlaceholder')}
              />
              <div className="md:col-span-2">
                <Select
                  label={t('management:kavling.form.tipe')}
                  name="namaTipe"
                  value={formData.namaTipe}
                  onChange={handleChange}
                  options={[
                    { value: '', label: t('management:kavling.form.selectTipe') },
                    ...tipeOptions.map((item) => ({ value: item, label: item })),
                  ]}
                  error={errors.namaTipe}
                />
              </div>
              <Input
                label={t('management:kavling.form.luasBangunan')}
                type="number"
                name="luasBangunan"
                value={formData.luasBangunan}
                onChange={handleChange}
                error={errors.luasBangunan}
                placeholder={t('management:kavling.form.luasBangunanPlaceholder')}
              />
              <Input
                label={t('management:kavling.form.luasTanah')}
                type="number"
                name="luasTanah"
                value={formData.luasTanah}
                onChange={handleChange}
                error={errors.luasTanah}
                placeholder={t('management:kavling.form.luasTanahPlaceholder')}
              />
              <CurrencyInput
                label={t('management:kavling.form.hargaDasar')}
                name="hargaDasar"
                value={Number(formData.hargaDasar) || 0}
                onValueChange={handleCurrencyChange}
                error={errors.hargaDasar}
                placeholder="0"
              />
              <div className="md:col-span-2">
                <Select
                  label={t('management:kavling.form.rekeningTujuan')}
                  name="rekeningTujuanId"
                  value={formData.rekeningTujuanId}
                  onChange={handleChange}
                  options={[
                    { value: '', label: t('management:kavling.form.selectRekening') },
                    ...filteredBanks.map((b) => ({
                      value: b.id,
                      label: `${b.namaBank} - ${b.noRekening} (${b.atasNama})`,
                    })),
                  ]}
                  error={errors.rekeningTujuanId}
                />
              </div>
            </div>
          </div>

          <div className="flex justify-end gap-3 pt-4 border-t border-[#E2DDD3] mt-6">
            <button
              type="button"
              onClick={closeModal}
              disabled={createMutation.isPending || updateMutation.isPending}
              className="px-4 py-2 text-sm font-semibold text-[#16221F] bg-white border border-[#E2DDD3] rounded-[10px] hover:bg-[#F6F4EF] transition-colors cursor-pointer disabled:opacity-50"
            >
              {t('common:actions.cancel')}
            </button>
            <button
              type="submit"
              disabled={createMutation.isPending || updateMutation.isPending}
              className="px-4 py-2 text-sm font-semibold text-white bg-[#14332D] rounded-[10px] hover:bg-[#1D473F] transition-colors cursor-pointer disabled:opacity-50"
            >
              {createMutation.isPending || updateMutation.isPending
                ? t('management:kavling.form.savingBtn')
                : t('management:kavling.form.saveBtn')}
            </button>
          </div>
        </form>
      </Modal>

      {/* Document Management Modal */}
      <Modal
        isOpen={!!docModalStep}
        onClose={() => {
          setDocModalStep(null);
          setSelectedDocKavling(null);
        }}
        title={t('management:kavling.docs.modalTitle')}
      >
        {selectedDocKavling && (
          <div className="space-y-6">
            <div className="p-4 bg-[#14332D] rounded-[12px] text-white flex justify-between items-center">
              <div>
                <p className="text-[11px] text-[#CBD7D3] font-bold uppercase tracking-wider mb-1">
                  {t('management:kavling.cols.blok')} - {t('management:kavling.cols.no')}
                </p>
                <p className="font-mono text-xl font-extrabold">
                  {selectedDocKavling.blok}-{selectedDocKavling.nomorUnit}
                </p>
              </div>
              <div className="text-right">
                <p className="text-[11px] text-[#CBD7D3] font-bold uppercase tracking-wider mb-1">
                  {t('management:kavling.cols.tipe')}
                </p>
                <p className="text-sm font-bold text-white">{selectedDocKavling.namaTipe}</p>
                {(selectedDocKavling.jumlahSertifikatTanah ?? 1) > 1 && (
                  <p className="text-xs text-[#F6C38A] font-semibold mt-1">
                    {t('management:kavling.docs.certCount', {
                      count: selectedDocKavling.jumlahSertifikatTanah,
                    })}
                  </p>
                )}
              </div>
            </div>

            {docModalStep === 'PBG' &&
              renderDocStepPanels('filePbg', t('management:kavling.docs.pbgFull'))}
            {docModalStep === 'SERTIFIKAT' &&
              renderDocStepPanels('fileSertifikatTanah', t('management:kavling.docs.sertifikatFull'))}
            {docModalStep === 'NOP' &&
              renderDocStepPanels('fileNopPbb', t('management:kavling.docs.nopFull'))}

            <div className="flex justify-end pt-4 sticky bottom-0 bg-white border-t border-[#E2DDD3] mt-6 -mx-4 -mb-4 px-4 py-4 z-20">
              <button
                type="button"
                onClick={() => {
                  setDocModalStep(null);
                  setSelectedDocKavling(null);
                }}
                className="px-5 py-2 bg-[#14332D] text-white rounded-[10px] font-semibold text-sm hover:bg-[#1D473F] transition-colors cursor-pointer"
              >
                {t('management:kavling.docs.closeBtn')}
              </button>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
};

export default Kavling;
