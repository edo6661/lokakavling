import React, { useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { useToast } from '../../context/ToastContext';
import { useConfirm } from '../../context/ConfirmContext';
import {
  Search,
  Eye,
  Edit2,
  Trash2,
  MapPin,
  ListChecks,
  Plus,
  FileText,
  X,
  ExternalLink,
  ArrowUpDown,
} from 'lucide-react';
import DataTable from '../../components/shared/DataTable';
import Modal from '../../components/shared/Modal';
import Input from '../../components/shared/Input';
import CurrencyInput from '../../components/shared/CurrencyInput';
import Select from '../../components/shared/Select';
import FileInput from '../../components/shared/FileInput';
import PageLoader from '../PageLoader';
import { formatRupiah, formatDate, formatTanpaDesimal } from '../../utils/formatters';
import { openAuthFileInNewTab } from '../../utils/fileUrl';
import { getTodayWibString } from '../../utils/wibDate';
import { handleApiError } from '../../utils/errorHandler';
import { useAuth } from '../../context/AuthContext';
import { usePermission } from '../../hooks/usePermission';
import { useGetMandors } from '../../hooks/queries/useProgressProyek';
import { useGetBankRekening } from '../../hooks/queries/useBankRekening';
import { useGetZonaList, useCreateZona, useUpdateZona, useDeleteZona } from '../../hooks/queries/useZona';
import {
  useGetPekerjaanInfraList,
  useCreatePekerjaanInfra,
  useUpdatePekerjaanInfra,
  useDeletePekerjaanInfra,
} from '../../hooks/queries/usePekerjaanInfra';
import {
  useCreateSpk,
  useDeleteSpk,
  useGetSpkPaginated,
  useUpdateSpk,
} from '../../hooks/queries/useSpk';
import type { GetSpkParams, SpkData, SpkTerminSchemeKey, SpkCustomTerminStep } from '../../services/spk.service';
import {
  SPK_INFRA_TERMIN_SCHEME_OPTIONS,
  getSpkTerminSchemeLabel,
  validateCustomTerminConfig,
} from '../../utils/spkTerminScheme';
import { CustomTerminBuilder } from '../../components/proyek/CustomTerminBuilder';
import type { ZonaData } from '../../services/zona.service';
import type { PekerjaanInfraData } from '../../services/pekerjaanInfra.service';
import SpkPembayaranPanel from '../../components/proyek/SpkPembayaranPanel';
import CollapsibleDetailSection from '../../components/shared/CollapsibleDetailSection';
import {
  groupPekerjaanByKategori,
  isStandardPekerjaanKategori,
  PEKERJAAN_INFRA_KATEGORI_LABEL,
  type PekerjaanInfraKategori,
} from '../../constants/pekerjaanInfra';

interface InfraFormState {
  noSpk: string;
  tanggalSpk: string;
  judulPekerjaan: string;
  nilaiKontrak: number | '';
  bankRekeningPtId: number | '';
  terminScheme: SpkTerminSchemeKey;
  terminConfig: SpkCustomTerminStep[];
  progressOverride: number | '';
  notesPekerjaan: string;
  jatuhTempo: string;
  mandorId: number | '';
  zonaId: number | '';
  pekerjaanInfraIds: number[];
  fileSpk: File | null;
  existingFileSpk: string | null;
}

const todayIso = () => getTodayWibString();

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

interface GroupedInfraSpkByMandor {
  id: number;
  mandorId: number;
  mandorUsername: string;
  jumlahSpk: number;
  totalPekerjaan: number;
  totalNilaiKontrak: number;
  spkSelesai: number;
  records: SpkData[];
}

const initialFormState = (): InfraFormState => ({
  noSpk: '',
  tanggalSpk: todayIso(),
  judulPekerjaan: '',
  nilaiKontrak: '',
  bankRekeningPtId: '',
  terminScheme: 'INFRA_20_6',
  terminConfig: [],
  progressOverride: '',
  notesPekerjaan: '',
  jatuhTempo: '',
  mandorId: '',
  zonaId: '',
  pekerjaanInfraIds: [],
  fileSpk: null,
  existingFileSpk: null,
});

const formatShortNoSpk = (noSpk: string): string => {
  const trimmed = noSpk.trim();
  if (!trimmed) return '';
  if (trimmed.includes('/')) {
    const head = trimmed.split('/')[0] ?? '';
    const d = head.replace(/\D/g, '');
    return d ? d.padStart(3, '0') : head;
  }
  const digitGroups = trimmed.match(/\d+/g);
  if (digitGroups?.length) {
    const seq = digitGroups.find((g) => g.length >= 2 && g.length <= 3) ?? digitGroups[0];
    return seq.replace(/\D/g, '').padStart(3, '0');
  }
  return trimmed.slice(0, 3);
};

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

const clampPercent = (value: number) => Math.min(100, Math.max(0, value));

const initialZonaForm = () => ({
  nama: '',
  hgb: '',
  luas: '',
  deskripsi: '',
});

const SpkInfrastrukturPanel = () => {
  const { t } = useTranslation(['proyek', 'common']);
  const toast = useToast();
  const confirm = useConfirm();
  const { user, selectedPerumahan } = useAuth();
  const { canRead: canReadSpk } = usePermission('SPK');
  const canManageSpk = user?.role !== 'MANDOR';
  const canEditSpkProgress = canManageSpk;
  const isAdminRole = user?.role === 'ADMIN' || user?.role === 'SUPERADMIN';

  const [searchParams, setSearchParams] = useSearchParams();
  const page = Number(searchParams.get('page')) || 1;
  const search = searchParams.get('search') || '';
  const orderBy = (searchParams.get('orderBy') || 'mandor:asc') as GetSpkParams['orderBy'];
  const limit = 25;

  const { data: spkResponse, isLoading } = useGetSpkPaginated({
    page,
    limit,
    search: search || undefined,
    orderBy,
    jenis: 'INFRASTRUKTUR',
  }, { enabled: !isAdminRole });

  const { data: adminSpkResponse, isLoading: loadingAdminSpk } = useGetSpkPaginated({
    page: 1,
    limit: 500,
    search: search || undefined,
    orderBy,
    jenis: 'INFRASTRUKTUR',
  }, { enabled: isAdminRole });

  const { data: zonaList = [], isLoading: loadingZona } = useGetZonaList();
  const { data: pekerjaanList = [], isLoading: loadingPekerjaan } = useGetPekerjaanInfraList();
  const { data: mandorList = [] } = useGetMandors();
  const { data: bankList = [] } = useGetBankRekening();

  const createMutation = useCreateSpk();
  const updateMutation = useUpdateSpk();
  const deleteMutation = useDeleteSpk();
  const createZonaMutation = useCreateZona();
  const updateZonaMutation = useUpdateZona();
  const deleteZonaMutation = useDeleteZona();
  const createPekerjaanMutation = useCreatePekerjaanInfra();
  const updatePekerjaanMutation = useUpdatePekerjaanInfra();
  const deletePekerjaanMutation = useDeletePekerjaanInfra();

  const [isModalOpen, setIsModalOpen] = useState(false);
  const [isDetailOpen, setIsDetailOpen] = useState(false);
  const [isZonaModalOpen, setIsZonaModalOpen] = useState(false);
  const [isPekerjaanModalOpen, setIsPekerjaanModalOpen] = useState(false);
  const [detailItem, setDetailItem] = useState<SpkData | null>(null);
  const [formData, setFormData] = useState<InfraFormState>(initialFormState);
  const [zonaForm, setZonaForm] = useState(initialZonaForm);
  const [editingZonaId, setEditingZonaId] = useState<number | null>(null);
  const [newPekerjaanNama, setNewPekerjaanNama] = useState('');
  const [newPekerjaanKategori, setNewPekerjaanKategori] =
    useState<PekerjaanInfraKategori>('LAINNYA');
  const [editingPekerjaan, setEditingPekerjaan] = useState<PekerjaanInfraData | null>(null);
  const [errors, setErrors] = useState<Partial<Record<string, string>>>({});
  const [zonaErrors, setZonaErrors] = useState<Partial<Record<string, string>>>({});
  const [editingId, setEditingId] = useState<number | null>(null);
  const [pekerjaanSearch, setPekerjaanSearch] = useState('');
  const [kasbonQuickSpk, setKasbonQuickSpk] = useState<SpkData | null>(null);
  const [historiKasbonSpk, setHistoriKasbonSpk] = useState<SpkData | null>(null);
  const [spkProgressInput, setSpkProgressInput] = useState<string>('');

  const spkData = useMemo(() => spkResponse?.items ?? [], [spkResponse?.items]);
  const adminSpkList = useMemo(() => adminSpkResponse?.items ?? [], [adminSpkResponse?.items]);
  const displaySpkData = isAdminRole ? adminSpkList : spkData;
  const meta = isAdminRole ? adminSpkResponse?.meta : spkResponse?.meta;

  const bankOptions = useMemo(() => {
    return selectedPerumahan
      ? bankList.filter((b) => b.perumahanId === Number(selectedPerumahan.id))
      : bankList;
  }, [bankList, selectedPerumahan]);

  const bankShortLabelById = useMemo(() => {
    const map = new Map<number, string>();
    bankList.forEach((b) => map.set(b.id, formatKsoShortLabel(b.atasNama)));
    return map;
  }, [bankList]);

  const filteredPekerjaanList = useMemo(() => {
    const q = pekerjaanSearch.trim().toLowerCase();
    if (!q) return pekerjaanList;
    return pekerjaanList.filter((p) => p.nama.toLowerCase().includes(q));
  }, [pekerjaanList, pekerjaanSearch]);

  const groupedPekerjaanList = useMemo(
    () => groupPekerjaanByKategori(filteredPekerjaanList),
    [filteredPekerjaanList],
  );

  const standardPekerjaanIds = useMemo(
    () =>
      pekerjaanList
        .filter((p) => isStandardPekerjaanKategori(p.kategori))
        .map((p) => p.id),
    [pekerjaanList],
  );

  const usedZonaByMandor = useMemo(() => {
    const map = new Map<number, Set<number>>();
    displaySpkData.forEach((s) => {
      if (s.zonaId && s.id !== editingId) {
        const mandorIds = map.get(s.zonaId) ?? new Set<number>();
        mandorIds.add(s.mandorId);
        map.set(s.zonaId, mandorIds);
      }
    });
    return map;
  }, [displaySpkData, editingId]);

  const isZonaTakenByMandor = (zonaId: number, mandorId: number | '') => {
    if (mandorId === '') return false;
    return usedZonaByMandor.get(zonaId)?.has(Number(mandorId)) ?? false;
  };

  const zonaOptions = useMemo(
    () =>
      zonaList
        .filter((z) => {
          if (z.id === formData.zonaId) return true;
          if (formData.mandorId === '') return true;
          return !(usedZonaByMandor.get(z.id)?.has(Number(formData.mandorId)) ?? false);
        })
        .map((z) => ({ value: String(z.id), label: z.nama })),
    [zonaList, formData.zonaId, formData.mandorId, usedZonaByMandor],
  );

  const filePreviewUrl = useMemo(
    () => (formData.fileSpk ? URL.createObjectURL(formData.fileSpk) : null),
    [formData.fileSpk],
  );

  useEffect(() => {
    return () => {
      if (filePreviewUrl) URL.revokeObjectURL(filePreviewUrl);
    };
  }, [filePreviewUrl]);

  const handleOrderByChange = (e: React.ChangeEvent<HTMLSelectElement>) => {
    setSearchParams((prev) => {
      prev.set('orderBy', e.target.value);
      prev.set('page', '1');
      return prev;
    });
  };

  const clearUploadedFile = () => {
    setFormData((prev) => ({ ...prev, fileSpk: null, existingFileSpk: null }));
  };

  const hasUploadedFile = !!formData.fileSpk || !!formData.existingFileSpk;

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

  const openCreateModal = () => {
    setEditingId(null);
    setFormData({
      ...initialFormState(),
      pekerjaanInfraIds: standardPekerjaanIds,
    });
    setErrors({});
    setPekerjaanSearch('');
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
      terminScheme: item.terminScheme ?? 'INFRA_20_6',
      terminConfig: item.terminConfig
        ? (Array.isArray(item.terminConfig) ? item.terminConfig : JSON.parse(String(item.terminConfig)))
        : [],
      progressOverride: item.progressOverride ?? '',
      notesPekerjaan: item.notesPekerjaan || '',
      jatuhTempo: item.jatuhTempo ? item.jatuhTempo.split('T')[0]! : '',
      mandorId: item.mandorId,
      zonaId: item.zonaId ?? '',
      pekerjaanInfraIds: item.pekerjaanInfraItems.map((p) => p.pekerjaanInfraId),
      fileSpk: null,
      existingFileSpk: item.fileSpk,
    });
    setErrors({});
    setPekerjaanSearch('');
    setIsModalOpen(true);
  };

  const openDetail = (item: SpkData) => {
    setDetailItem(item);
    setIsDetailOpen(true);
  };

  const closeModal = () => {
    setIsModalOpen(false);
    setFormData(initialFormState());
    setEditingId(null);
  };

  const togglePekerjaan = (id: number) => {
    setFormData((prev) => ({
      ...prev,
      pekerjaanInfraIds: prev.pekerjaanInfraIds.includes(id)
        ? prev.pekerjaanInfraIds.filter((x) => x !== id)
        : [...prev.pekerjaanInfraIds, id],
    }));
    if (errors.pekerjaanInfraIds) {
      setErrors((prev) => ({ ...prev, pekerjaanInfraIds: undefined }));
    }
  };

  const toggleGroupPekerjaan = (ids: number[], checked: boolean) => {
    setFormData((prev) => {
      const set = new Set(prev.pekerjaanInfraIds);
      for (const id of ids) {
        if (checked) set.add(id);
        else set.delete(id);
      }
      return { ...prev, pekerjaanInfraIds: [...set] };
    });
    if (errors.pekerjaanInfraIds) {
      setErrors((prev) => ({ ...prev, pekerjaanInfraIds: undefined }));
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
    if (!formData.zonaId) newErrors.zonaId = t('proyek:spk.validation.zonaRequired');
    else if (
      formData.mandorId &&
      isZonaTakenByMandor(Number(formData.zonaId), formData.mandorId)
    ) {
      newErrors.zonaId = t('proyek:spk.validation.zonaDuplicate');
    }
    if (formData.pekerjaanInfraIds.length === 0) {
      newErrors.pekerjaanInfraIds = t('proyek:spk.validation.minOneWork');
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

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!validateForm()) return;

    const payload = {
      jenis: 'INFRASTRUKTUR' as const,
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
      zonaId: Number(formData.zonaId),
      pekerjaanInfraIds: formData.pekerjaanInfraIds,
      terminScheme: formData.terminScheme,
      terminConfig: formData.terminScheme === 'CUSTOM' ? formData.terminConfig : null,
      fileSpk: formData.fileSpk,
    };

    try {
      if (editingId) {
        await updateMutation.mutateAsync({ id: editingId, data: payload });
      } else {
        await createMutation.mutateAsync(payload);
      }
      closeModal();
    } catch (err: unknown) {
      toast.error(handleApiError(err).message ?? t('proyek:common.errorGeneric'));
    }
  };

  const handleDelete = async (item: SpkData) => {
    const confirmed = await confirm({
      title: t('proyek:spk.confirmDeleteTitle'),
      message: t('proyek:spk.confirmDeleteInfraMessage', { noSpk: item.noSpk }),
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

  const openZonaModal = () => {
    setEditingZonaId(null);
    setZonaForm(initialZonaForm());
    setZonaErrors({});
    setIsZonaModalOpen(true);
  };

  const openEditZona = (zona: ZonaData) => {
    setEditingZonaId(zona.id);
    setZonaForm({
      nama: zona.nama,
      hgb: zona.hgb,
      luas: zona.luas,
      deskripsi: zona.deskripsi,
    });
    setZonaErrors({});
    setIsZonaModalOpen(true);
  };

  const validateZonaForm = () => {
    const next: Partial<Record<string, string>> = {};
    if (!zonaForm.nama.trim()) next.nama = t('proyek:spk.validation.zonaNameRequired');
    if (!zonaForm.hgb.trim()) next.hgb = t('proyek:spk.validation.hgbRequired');
    if (!zonaForm.luas.trim()) next.luas = t('proyek:spk.validation.areaRequired');
    if (!zonaForm.deskripsi.trim()) next.deskripsi = t('proyek:spk.validation.descRequired');
    setZonaErrors(next);
    return Object.keys(next).length === 0;
  };

  const handleSaveZona = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!validateZonaForm()) return;
    const payload = {
      nama: zonaForm.nama.trim(),
      hgb: zonaForm.hgb.trim(),
      luas: zonaForm.luas.trim(),
      deskripsi: zonaForm.deskripsi.trim(),
    };
    try {
      if (editingZonaId) {
        await updateZonaMutation.mutateAsync({ id: editingZonaId, data: payload });
      } else {
        const created = await createZonaMutation.mutateAsync(payload);
        if (isModalOpen) {
          setFormData((p) => ({ ...p, zonaId: created.id }));
        }
      }
      setEditingZonaId(null);
      setZonaForm(initialZonaForm());
    } catch (err: unknown) {
      toast.error(handleApiError(err).message ?? t('proyek:common.errorGeneric'));
    }
  };

  const handleDeleteZona = async (zona: ZonaData) => {
    const confirmed = await confirm({
      title: t('proyek:spk.confirmDeleteZonaTitle'),
      message: t('proyek:spk.confirmDeleteZonaMessage', { nama: zona.nama }),
      confirmLabel: t('common:action.delete'),
      variant: 'danger',
    });
    if (!confirmed) return;
    try {
      await deleteZonaMutation.mutateAsync(zona.id);
      if (formData.zonaId === zona.id) {
        setFormData((p) => ({ ...p, zonaId: '' }));
      }
    } catch (err: unknown) {
      toast.error(handleApiError(err).message ?? t('proyek:common.errorGeneric'));
    }
  };

  const handleAddPekerjaan = async () => {
    const nama = newPekerjaanNama.trim();
    if (!nama) return;
    try {
      const created = await createPekerjaanMutation.mutateAsync({
        nama,
        kategori: newPekerjaanKategori,
      });
      setNewPekerjaanNama('');
      if (isModalOpen) {
        setFormData((p) => ({
          ...p,
          pekerjaanInfraIds: [...p.pekerjaanInfraIds, created.id],
        }));
      }
    } catch (err: unknown) {
      toast.error(handleApiError(err).message ?? t('proyek:common.errorGeneric'));
    }
  };

  const handleSavePekerjaanEdit = async () => {
    if (!editingPekerjaan) return;
    const nama = editingPekerjaan.nama.trim();
    if (!nama) return;
    try {
      await updatePekerjaanMutation.mutateAsync({
        id: editingPekerjaan.id,
        data: { nama },
      });
      setEditingPekerjaan(null);
    } catch (err: unknown) {
      toast.error(handleApiError(err).message ?? t('proyek:common.errorGeneric'));
    }
  };

  const handleDeletePekerjaan = async (item: PekerjaanInfraData) => {
    const confirmed = await confirm({
      title: t('proyek:spk.confirmDeleteWorkTitle'),
      message: t('proyek:spk.confirmDeleteWorkMessage', { nama: item.nama }),
      confirmLabel: t('common:action.delete'),
      variant: 'danger',
    });
    if (!confirmed) return;
    try {
      await deletePekerjaanMutation.mutateAsync(item.id);
      setFormData((p) => ({
        ...p,
        pekerjaanInfraIds: p.pekerjaanInfraIds.filter((id) => id !== item.id),
      }));
    } catch (err: unknown) {
      toast.error(handleApiError(err).message ?? t('proyek:common.errorGeneric'));
    }
  };

  const canAjukanPembayaranFor = (spk: SpkData) => {
    if (!user) return false;
    if (user.role === 'MANDOR') return spk.mandorId === user.id;
    return canReadSpk;
  };

  const [prevDetailSync, setPrevDetailSync] = useState<{ id: number; progress: number } | null>(null);
  const currentDetailProgress = Number(detailItem?.progress ?? 0);
  if (detailItem && (prevDetailSync?.id !== detailItem.id || prevDetailSync?.progress !== currentDetailProgress)) {
    setPrevDetailSync({ id: detailItem.id, progress: currentDetailProgress });
    setSpkProgressInput(String(clampPercent(currentDetailProgress)));
  }

  const freshDetailItem = detailItem ? displaySpkData.find((s) => s.id === detailItem.id) : undefined;
  if (freshDetailItem && freshDetailItem !== detailItem) {
    setDetailItem(freshDetailItem);
  }

  const columns = [
    {
      header: t('proyek:spk.cols.no'),
      accessor: 'noSpk',
      render: (val: string) => (
        <span className="font-bold text-slate-900 font-mono text-xs" title={val}>
          {formatShortNoSpk(val)}
        </span>
      ),
    },
    {
      header: t('proyek:spk.cols.mandor'),
      accessor: 'mandor',
      render: (_: unknown, row: SpkData) => (
        <span className="text-xs font-semibold text-slate-700">{row.mandor.username}</span>
      ),
    },
    {
      header: t('proyek:spk.cols.zona'),
      accessor: 'zona',
      render: (_: unknown, row: SpkData) => (
        <div className="max-w-[180px]">
          <p className="text-xs font-bold text-slate-800 truncate">{row.zona?.nama ?? '-'}</p>
          <p className="text-[10px] text-slate-500 truncate">{row.zona?.hgb ?? ''}</p>
        </div>
      ),
    },
    {
      header: t('proyek:spk.cols.kso'),
      accessor: 'bankRekeningPtId',
      render: (val: number | null) => (
        <span className="text-xs font-bold text-slate-600">
          {val ? (bankShortLabelById.get(val) ?? '-') : '-'}
        </span>
      ),
    },
    {
      header: t('proyek:spk.cols.work'),
      accessor: 'pekerjaanInfraItems',
      render: (_: unknown, row: SpkData) => (
        <span className="text-xs text-slate-600">{t('proyek:spk.itemCount', { count: row.pekerjaanInfraItems.length })}</span>
      ),
    },
    {
      header: t('proyek:spk.cols.contractValue'),
      accessor: 'nilaiKontrak',
      render: (val: number, row: SpkData) => {
        const canAjukanKasbon = canAjukanPembayaranFor(row);
        return (
          <div className="flex items-center gap-1">
            <span className="text-xs font-bold text-slate-800 tabular-nums whitespace-nowrap">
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
      render: (_: unknown, row: SpkData) => {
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
  ];

  const spkDetailColumns = columns;

  const groupedSpkByMandor = useMemo((): GroupedInfraSpkByMandor[] => {
    const groups = new Map<number, GroupedInfraSpkByMandor>();

    adminSpkList.forEach((spk) => {
      if (!groups.has(spk.mandorId)) {
        groups.set(spk.mandorId, {
          id: spk.mandorId,
          mandorId: spk.mandorId,
          mandorUsername: spk.mandor?.username ?? t('proyek:spk.mandorFallback', { id: spk.mandorId }),
          jumlahSpk: 0,
          totalPekerjaan: 0,
          totalNilaiKontrak: 0,
          spkSelesai: 0,
          records: [],
        });
      }
      const group = groups.get(spk.mandorId)!;
      group.records.push(spk);
      group.jumlahSpk += 1;
      group.totalPekerjaan += spk.pekerjaanInfraItems.length;
      group.totalNilaiKontrak += Number(spk.nilaiKontrak ?? 0);
      if (Number(spk.progress ?? 0) === 100) group.spkSelesai += 1;
    });

    let result = Array.from(groups.values());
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
      render: (val: string) => (
        <span className="font-bold text-slate-900 text-sm">{val}</span>
      ),
    },
    {
      header: t('proyek:spk.cols.spk'),
      accessor: 'jumlahSpk',
      className: 'text-center',
      render: (val: number, row: GroupedInfraSpkByMandor) => (
        <div className="text-center">
          <span className="px-2 py-1 bg-slate-100 text-slate-700 rounded-md text-xs font-bold tabular-nums">
            {val}x
          </span>
          <p className="text-[10px] text-slate-500 mt-1">{t('proyek:spk.spkCompletedCount', { count: row.spkSelesai })}</p>
        </div>
      ),
    },
    {
      header: t('proyek:spk.cols.work'),
      accessor: 'totalPekerjaan',
      className: 'text-center',
      render: (val: number) => (
        <span className="text-xs font-bold text-slate-800 tabular-nums">{val}</span>
      ),
    },
    {
      header: t('proyek:spk.cols.contractValue'),
      accessor: 'totalNilaiKontrak',
      render: (val: number) => (
        <span className="text-xs font-bold text-slate-800 tabular-nums">{formatRupiah(val)}</span>
      ),
    },
  ];

  const expandedMandorRowRender = (row: GroupedInfraSpkByMandor) => (
    <div className="p-4 bg-white rounded-xl border border-slate-200 shadow-sm space-y-3">
      <h4 className="text-sm font-bold text-slate-800 border-b border-slate-100 pb-2">
        {t('proyek:spk.spkInfraListPrefix')} <span className="text-blue-600">{row.mandorUsername}</span>
      </h4>
      <div className="overflow-x-auto rounded-lg border border-slate-200">
        <table className="w-full text-sm text-left border-collapse table-auto">
          <thead>
            <tr className="bg-slate-50 text-slate-500 text-[10px] uppercase font-bold tracking-wider">
              {spkDetailColumns.map((col) => (
                <th key={col.accessor} className="px-3 py-2.5 whitespace-nowrap">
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
                  <td key={col.accessor} className="px-3 py-2.5 text-slate-700 font-medium align-top whitespace-nowrap">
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
                    <button type="button" onClick={() => openDetail(spk)} className="p-1.5 text-slate-400 hover:text-blue-600 hover:bg-blue-50 rounded-md" title={t('proyek:spk.detailTooltip')}>
                      <Eye size={16} />
                    </button>
                    {canManageSpk && (
                      <>
                        <button type="button" onClick={() => openEditModal(spk)} className="p-1.5 text-slate-400 hover:text-blue-600 hover:bg-blue-50 rounded-md" title={t('proyek:spk.editTooltip')}>
                          <Edit2 size={16} />
                        </button>
                        <button type="button" onClick={() => handleDelete(spk)} className="p-1.5 text-slate-400 hover:text-red-600 hover:bg-red-50 rounded-md" title={t('proyek:spk.deleteTooltip')}>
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

  if ((isAdminRole ? loadingAdminSpk : isLoading) && displaySpkData.length === 0) {
    return <PageLoader />;
  }

  const isSaving = createMutation.isPending || updateMutation.isPending;

  const masterToolbar = canManageSpk ? (
    <div className="flex flex-wrap gap-2">
      <button
        type="button"
        onClick={openZonaModal}
        className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-bold text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-50"
      >
        <MapPin size={14} />
        {t('proyek:spk.infraMaster.manageZonaBtn', { count: zonaList.length })}
      </button>
      <button
        type="button"
        onClick={() => {
          setNewPekerjaanNama('');
          setEditingPekerjaan(null);
          setIsPekerjaanModalOpen(true);
        }}
        className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-bold text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-50"
      >
        <ListChecks size={14} />
        {t('proyek:spk.infraMaster.manageWorkBtn', { count: pekerjaanList.length })}
      </button>
    </div>
  ) : null;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-xs text-slate-500">
          {t('proyek:spk.infraMaster.manualHint')}
        </p>
        {masterToolbar}
      </div>

      {isAdminRole ? (
        <DataTable
          title={t('proyek:spk.infraTitle')}
          columns={mandorGroupColumns}
          data={groupedSpkByMandor}
          expandedRowRender={expandedMandorRowRender}
          serverSide
          searchTerm={search}
          onSearchChange={handleSearchChange}
          searchPlaceholder={t('proyek:spk.infraSearchPlaceholder')}
          toolbarPrefix={tableToolbar}
          onAdd={canManageSpk ? openCreateModal : undefined}
          dense
        />
      ) : (
        <DataTable
          title={t('proyek:spk.infraListTitle')}
          data={spkData}
          columns={columns}
          serverSide
          searchTerm={search}
          onSearchChange={handleSearchChange}
          searchPlaceholder={t('proyek:spk.infraListSearchPlaceholder')}
          toolbarPrefix={tableToolbar}
          page={page}
          totalPages={meta?.totalPages ?? 1}
          onPageChange={handlePageChange}
          onAdd={canManageSpk ? openCreateModal : undefined}
          onDetail={openDetail}
          onEdit={canManageSpk ? openEditModal : undefined}
          onDelete={canManageSpk ? handleDelete : undefined}
          onRowClick={setHistoriKasbonSpk}
          dense
        />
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

      <Modal
        isOpen={isDetailOpen}
        onClose={() => setIsDetailOpen(false)}
        title={detailItem ? t('proyek:spk.detailModal.titleWithNo', { noSpk: detailItem.noSpk }) : t('proyek:spk.detailModal.title')}
        size="lg"
      >
        {detailItem && (
          <div className="space-y-4">
            <div className="grid grid-cols-2 md:grid-cols-5 gap-3 text-xs">
              <div>
                <p className="text-slate-500">{t('proyek:spk.detailModal.mandor')}</p>
                <p className="font-bold text-slate-800">{detailItem.mandor.username}</p>
              </div>
              <div>
                <p className="text-slate-500">{t('proyek:spk.detailModal.contractValue')}</p>
                <p className="font-bold text-slate-800">{formatRupiah(detailItem.nilaiKontrak)}</p>
              </div>
              <div>
                <p className="text-slate-500">{t('proyek:spk.detailModal.progress')}</p>
                <p className="font-bold text-blue-700">{detailItem.progress}%</p>
              </div>
              <div>
                <p className="text-slate-500">{t('proyek:spk.detailModal.spkDate')}</p>
                <p className="font-bold text-slate-800">{formatDate(detailItem.tanggalSpk)}</p>
              </div>
              <div>
                <p className="text-slate-500">{t('proyek:spk.detailModal.terminScheme')}</p>
                <p className="font-semibold text-slate-800">{getSpkTerminSchemeLabel(detailItem)}</p>
              </div>
            </div>

            {detailItem.zona && (
              <CollapsibleDetailSection title={t('proyek:spk.detailModal.zonaSection')} defaultOpen>
                <div className="space-y-1 text-xs text-slate-700">
                  <p><span className="font-semibold">{t('proyek:spk.detailModal.zonaName')}</span> {detailItem.zona.nama}</p>
                  <p><span className="font-semibold">{t('proyek:spk.detailModal.zonaHgb')}</span> {detailItem.zona.hgb}</p>
                  <p><span className="font-semibold">{t('proyek:spk.detailModal.zonaArea')}</span> {detailItem.zona.luas}</p>
                  <p><span className="font-semibold">{t('proyek:spk.detailModal.zonaDesc')}</span> {detailItem.zona.deskripsi}</p>
                </div>
              </CollapsibleDetailSection>
            )}

            <CollapsibleDetailSection title={t('proyek:spk.detailModal.workCount', { count: detailItem.pekerjaanInfraItems.length })} defaultOpen>
              <div className="space-y-4">
                {groupPekerjaanByKategori(detailItem.pekerjaanInfraItems).map((group) => (
                  <div key={group.kategori}>
                    <p className="text-[10px] font-bold text-slate-500 uppercase tracking-wider mb-1.5">
                      {group.label}
                    </p>
                    <ol className="list-decimal list-inside space-y-1 text-xs text-slate-700">
                      {group.items.map((p) => (
                        <li key={p.id}>{p.nama}</li>
                      ))}
                    </ol>
                  </div>
                ))}
              </div>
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
                      disabled={updateMutation.isPending}
                      className="px-2.5 py-1 text-[10px] font-bold rounded bg-[#14332D] text-white hover:bg-[#1D473F] disabled:opacity-50 disabled:cursor-not-allowed"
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
              </div>
            </CollapsibleDetailSection>

            <SpkPembayaranPanel
              spk={detailItem}
              canAjukan={canAjukanPembayaranFor(detailItem)}
            />
          </div>
        )}
      </Modal>

      <Modal
        isOpen={isModalOpen}
        onClose={closeModal}
        title={editingId ? t('proyek:spk.formModal.editInfraTitle') : t('proyek:spk.formModal.createInfraTitle')}
        size="lg"
      >
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <Input
              label={t('proyek:spk.formModal.noSpk')}
              name="noSpk"
              value={formData.noSpk}
              onChange={(e) => setFormData((p) => ({ ...p, noSpk: e.target.value }))}
              error={errors.noSpk}
              required
            />
            <Input
              label={t('proyek:spk.formModal.spkDate')}
              name="tanggalSpk"
              type="date"
              value={formData.tanggalSpk}
              onChange={(e) => setFormData((p) => ({ ...p, tanggalSpk: e.target.value }))}
              required
            />
            <Input
              label={t('proyek:spk.formModal.jobTitle')}
              name="judulPekerjaan"
              value={formData.judulPekerjaan}
              onChange={(e) => setFormData((p) => ({ ...p, judulPekerjaan: e.target.value }))}
              error={errors.judulPekerjaan}
              className="md:col-span-2"
              required
            />
            <CurrencyInput
              label={t('proyek:spk.formModal.contractValue')}
              name="nilaiKontrak"
              value={formData.nilaiKontrak}
              onValueChange={(_name, val) =>
                setFormData((p) => ({ ...p, nilaiKontrak: val }))
              }
              error={errors.nilaiKontrak}
            />
            <Select
              label={t('proyek:spk.formModal.ksoAccountLabel')}
              name="bankRekeningPtId"
              value={String(formData.bankRekeningPtId)}
              onChange={(e) =>
                setFormData((p) => ({
                  ...p,
                  bankRekeningPtId: e.target.value === '' ? '' : Number(e.target.value),
                }))
              }
              options={[
                { value: '', label: t('proyek:spk.formModal.selectCompanyAccount') },
                ...bankOptions.map((b) => ({
                  value: String(b.id),
                  label: `${formatKsoShortLabel(b.atasNama)} · ${b.noRekening}`,
                })),
              ]}
            />
            <div className="md:col-span-2">
              <Select
                label={t('proyek:spk.formModal.terminSchemePayment')}
                name="terminScheme"
                value={formData.terminScheme}
                disabled={!!editingId}
                onChange={(e) => {
                  const val = e.target.value as SpkTerminSchemeKey;
                  setFormData((p) => ({
                    ...p,
                    terminScheme: val,
                  }));
                  if (errors.terminScheme) {
                    setErrors((prev) => ({ ...prev, terminScheme: undefined }));
                  }
                }}
                options={SPK_INFRA_TERMIN_SCHEME_OPTIONS.map((option) => ({
                  value: option.value,
                  label: `${option.label} — ${option.description}`,
                }))}
              />
              {editingId && (
                <p className="text-xs text-slate-500 leading-relaxed mt-1">
                  {t('proyek:spk.formModal.terminImmutableNote')}{' '}
                  <strong>{getSpkTerminSchemeLabel(formData.terminScheme)}</strong>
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
                  disabled={!!editingId}
                />
              </div>
            )}
            <Select
              label={t('proyek:spk.formModal.mandor')}
              name="mandorId"
              value={String(formData.mandorId)}
              onChange={(e) => {
                const nextMandorId: InfraFormState['mandorId'] =
                  e.target.value === '' ? '' : Number(e.target.value);
                setFormData((p) => {
                  const shouldClearZona =
                    p.zonaId !== '' &&
                    nextMandorId !== '' &&
                    isZonaTakenByMandor(Number(p.zonaId), nextMandorId);
                  return {
                    ...p,
                    mandorId: nextMandorId,
                    zonaId: shouldClearZona ? '' : p.zonaId,
                  };
                });
                if (errors.mandorId || errors.zonaId) {
                  setErrors((prev) => ({
                    ...prev,
                    mandorId: undefined,
                    zonaId: undefined,
                  }));
                }
              }}
              error={errors.mandorId}
              options={[
                { value: '', label: t('proyek:spk.formModal.selectMandor') },
                ...mandorList.map((m) => ({ value: String(m.id), label: m.username })),
              ]}
              required
            />
            <div className="md:col-span-2 flex items-center gap-3">
              <div className="flex-1 min-w-0">
                <Select
                  label={t('proyek:spk.formModal.zona')}
                  name="zonaId"
                  value={String(formData.zonaId)}
                  onChange={(e) =>
                    setFormData((p) => ({
                      ...p,
                      zonaId: e.target.value === '' ? '' : Number(e.target.value),
                    }))
                  }
                  error={errors.zonaId}
                  options={[
                    { value: '', label: zonaOptions.length === 0 ? t('proyek:spk.formModal.noZonaAvailable') : t('proyek:spk.formModal.selectZona') },
                    ...zonaOptions.map((z) => {
                      const full = zonaList.find((item) => item.id === Number(z.value));
                      return {
                        value: z.value,
                        label: full ? `${full.nama} · ${full.luas}` : z.label,
                      };
                    }),
                  ]}
                  required
                  className="mb-0"
                />
              </div>
              {canManageSpk && (
                <button
                  type="button"
                  onClick={openZonaModal}
                  className="shrink-0 px-4 py-2.5 text-xs font-bold text-blue-700 border border-blue-200 rounded-xl hover:bg-blue-50 transition-colors whitespace-nowrap"
                >
                  {t('proyek:spk.formModal.addZonaBtn')}
                </button>
              )}
            </div>
            {canManageSpk && editingId && (
              <Input
                label={t('proyek:spk.formModal.progressOverride')}
                name="progressOverride"
                type="number"
                min={0}
                max={100}
                value={String(formData.progressOverride)}
                onChange={(e) =>
                  setFormData((p) => ({
                    ...p,
                    progressOverride: e.target.value === '' ? '' : Number(e.target.value),
                  }))
                }
              />
            )}
            <Input
              label={t('proyek:spk.formModal.dueDate')}
              name="jatuhTempo"
              type="date"
              value={formData.jatuhTempo}
              onChange={(e) => setFormData((p) => ({ ...p, jatuhTempo: e.target.value }))}
            />
          </div>

          <div className="rounded-xl border border-slate-200 p-4 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <p className="text-xs font-bold text-slate-600 uppercase tracking-wider">
                {t('proyek:spk.formModal.workListLabel')}
              </p>
              <span className="text-xs text-slate-500">
                {t('proyek:spk.formModal.workSelectedCount', { count: formData.pekerjaanInfraIds.length })}
              </span>
            </div>
            {errors.pekerjaanInfraIds && (
              <p className="text-xs text-red-600">{errors.pekerjaanInfraIds}</p>
            )}
            <div className="relative">
              <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                value={pekerjaanSearch}
                onChange={(e) => setPekerjaanSearch(e.target.value)}
                placeholder={t('proyek:spk.formModal.searchWorkPlaceholder')}
                className="w-full pl-9 pr-3 py-2 text-sm text-slate-900 border border-slate-200 rounded-lg bg-white placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-400"
              />
            </div>
            <div className="max-h-64 overflow-y-auto space-y-4">
              {groupedPekerjaanList.length === 0 ? (
                <p className="text-xs text-slate-500 py-4 text-center">
                  {t('proyek:spk.formModal.noWorkHint')}
                </p>
              ) : (
                groupedPekerjaanList.map((group) => {
                  const groupIds = group.items.map((p) => p.id);
                  const selectedInGroup = groupIds.filter((id) =>
                    formData.pekerjaanInfraIds.includes(id),
                  ).length;
                  const allSelected =
                    groupIds.length > 0 && selectedInGroup === groupIds.length;

                  return (
                    <div key={group.kategori} className="rounded-lg border border-slate-100 p-3">
                      <div className="flex items-center justify-between gap-2 mb-2">
                        <p className="text-[11px] font-bold text-slate-600 uppercase tracking-wider">
                          {group.label}
                        </p>
                        <button
                          type="button"
                          onClick={() => toggleGroupPekerjaan(groupIds, !allSelected)}
                          className="text-[10px] font-bold text-blue-600 hover:text-blue-800"
                        >
                          {allSelected ? t('proyek:spk.formModal.unselectAll') : t('proyek:spk.formModal.selectAll')}
                        </button>
                      </div>
                      <div className="space-y-1">
                        {group.items.map((p) => (
                          <label
                            key={p.id}
                            className="flex items-start gap-2 p-2 rounded-lg hover:bg-slate-50 cursor-pointer"
                          >
                            <input
                              type="checkbox"
                              checked={formData.pekerjaanInfraIds.includes(p.id)}
                              onChange={() => togglePekerjaan(p.id)}
                              className="mt-0.5"
                            />
                            <span className="text-xs text-slate-700">{p.nama}</span>
                          </label>
                        ))}
                      </div>
                    </div>
                  );
                })
              )}
            </div>
            {canManageSpk && (
              <div className="flex flex-col sm:flex-row gap-2 pt-1 items-center">
                <Select
                  label=""
                  name="newPekerjaanKategori"
                  value={newPekerjaanKategori}
                  onChange={(e) =>
                    setNewPekerjaanKategori(e.target.value as PekerjaanInfraKategori)
                  }
                  className="mb-0 sm:w-40"
                  options={[
                    { value: 'LAINNYA', label: PEKERJAAN_INFRA_KATEGORI_LABEL.LAINNYA },
                    { value: 'SALURAN', label: PEKERJAAN_INFRA_KATEGORI_LABEL.SALURAN },
                    { value: 'JALAN', label: PEKERJAAN_INFRA_KATEGORI_LABEL.JALAN },
                  ]}
                />
                <input
                  type="text"
                  value={newPekerjaanNama}
                  onChange={(e) => setNewPekerjaanNama(e.target.value)}
                  placeholder={t('proyek:spk.formModal.addNewWorkPlaceholder')}
                  className="flex-1 px-3 py-2.5 text-xs text-slate-900 border border-slate-200 rounded-lg bg-white placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-400"
                />
                <button
                  type="button"
                  onClick={handleAddPekerjaan}
                  disabled={!newPekerjaanNama.trim() || createPekerjaanMutation.isPending}
                  className="px-3 py-2.5 text-xs font-bold text-white bg-[#14332D] rounded-lg disabled:opacity-50 self-end"
                >
                  <Plus size={14} />
                </button>
              </div>
            )}
          </div>

          <Input
            label={t('proyek:spk.formModal.workNotes')}
            name="notesPekerjaan"
            value={formData.notesPekerjaan}
            onChange={(e) => setFormData((p) => ({ ...p, notesPekerjaan: e.target.value }))}
          />

          <FileInput
            label={t('proyek:spk.formModal.uploadSpkPdf')}
            accept=".pdf,application/pdf"
            onChange={(e) => {
              const file = e.target.files?.[0] ?? null;
              setFormData((p) => ({
                ...p,
                fileSpk: file,
                existingFileSpk: file ? null : p.existingFileSpk,
              }));
              e.target.value = '';
            }}
          />
          {hasUploadedFile && (
            <div className="mt-1 flex items-start gap-3 p-3.5 bg-white border border-red-100 rounded-xl shadow-sm">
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
                  <button
                    type="button"
                    onClick={() => void openAuthFileInNewTab(filePreviewUrl)}
                    className="inline-flex items-center gap-1 text-xs text-blue-600 font-semibold mt-1 hover:underline cursor-pointer"
                  >
                    <ExternalLink size={11} />
                    {t('proyek:spk.formModal.previewNewFile')}
                  </button>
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

          <div className="flex justify-end gap-3 pt-2">
            <button
              type="button"
              onClick={closeModal}
              className="px-5 py-2.5 text-sm font-semibold text-slate-500 border border-slate-200 rounded-xl"
            >
              {t('proyek:spk.formModal.cancelBtn')}
            </button>
            <button
              type="submit"
              disabled={isSaving}
              className="px-6 py-2.5 text-sm font-bold text-white bg-[#14332D] rounded-xl disabled:opacity-50"
            >
              {isSaving ? t('proyek:spk.formModal.savingBtn') : editingId ? t('proyek:spk.formModal.saveChangesBtn') : t('proyek:spk.formModal.createBtn')}
            </button>
          </div>
        </form>
      </Modal>

      <Modal
        isOpen={isZonaModalOpen}
        onClose={() => setIsZonaModalOpen(false)}
        title={t('proyek:spk.infraMaster.zonaModalTitle')}
        size="lg"
      >
        <div className="space-y-4">
          <form onSubmit={handleSaveZona} className="grid grid-cols-1 md:grid-cols-2 gap-3 p-4 bg-slate-50 rounded-xl border border-slate-200">
            <Input
              label={t('proyek:spk.infraMaster.zonaName')}
              value={zonaForm.nama}
              onChange={(e) => setZonaForm((p) => ({ ...p, nama: e.target.value }))}
              error={zonaErrors.nama}
              required
            />
            <Input
              label={t('proyek:spk.infraMaster.hgb')}
              value={zonaForm.hgb}
              onChange={(e) => setZonaForm((p) => ({ ...p, hgb: e.target.value }))}
              error={zonaErrors.hgb}
              placeholder="HGB 271 (26 JULI 2028)"
              required
            />
            <Input
              label={t('proyek:spk.infraMaster.area')}
              value={zonaForm.luas}
              onChange={(e) => setZonaForm((p) => ({ ...p, luas: e.target.value }))}
              error={zonaErrors.luas}
              placeholder="13.880 M2"
              required
            />
            <Input
              label={t('proyek:spk.infraMaster.description')}
              value={zonaForm.deskripsi}
              onChange={(e) => setZonaForm((p) => ({ ...p, deskripsi: e.target.value }))}
              error={zonaErrors.deskripsi}
              className="md:col-span-2"
              required
            />
            <div className="md:col-span-2 flex justify-end gap-2">
              {editingZonaId && (
                <button
                  type="button"
                  onClick={() => {
                    setEditingZonaId(null);
                    setZonaForm(initialZonaForm());
                  }}
                  className="px-4 py-2 text-xs font-semibold text-slate-500 border border-slate-200 rounded-lg"
                >
                  {t('proyek:spk.infraMaster.cancelEdit')}
                </button>
              )}
              <button
                type="submit"
                disabled={createZonaMutation.isPending || updateZonaMutation.isPending}
                className="px-4 py-2 text-xs font-bold text-white bg-[#14332D] rounded-lg disabled:opacity-50"
              >
                {editingZonaId ? t('proyek:spk.formModal.saveChangesBtn') : t('proyek:spk.infraMaster.addZona')}
              </button>
            </div>
          </form>

          <div className="space-y-2 max-h-64 overflow-y-auto">
            {loadingZona ? (
              <p className="text-xs text-slate-500">{t('proyek:spk.infraMaster.loadingZona')}</p>
            ) : zonaList.length === 0 ? (
              <p className="text-xs text-slate-500 text-center py-6">{t('proyek:spk.infraMaster.noZona')}</p>
            ) : (
              zonaList.map((z) => (
                <div
                  key={z.id}
                  className="flex items-start justify-between gap-3 p-3 border border-slate-200 rounded-xl"
                >
                  <div className="min-w-0 text-xs">
                    <p className="font-bold text-slate-800">{z.nama}</p>
                    <p className="text-slate-600">{z.hgb}</p>
                    <p className="text-slate-500">{t('proyek:spk.infraMaster.areaPrefix', { area: z.luas })}</p>
                    <p className="text-slate-500 mt-1">{z.deskripsi}</p>
                  </div>
                  {canManageSpk && (
                    <div className="flex gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={() => openEditZona(z)}
                        className="p-1.5 text-slate-400 hover:text-blue-600 rounded-md"
                      >
                        <Edit2 size={14} />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDeleteZona(z)}
                        className="p-1.5 text-slate-400 hover:text-red-600 rounded-md"
                      >
                        <Trash2 size={14} />
                      </button>
                    </div>
                  )}
                </div>
              ))
            )}
          </div>
        </div>
      </Modal>

      <Modal
        isOpen={isPekerjaanModalOpen}
        onClose={() => setIsPekerjaanModalOpen(false)}
        title={t('proyek:spk.infraMaster.workModalTitle')}
        size="lg"
      >
        <div className="space-y-4">
          <div className="flex flex-col sm:flex-row gap-2">
            <Select
              name="modalPekerjaanKategori"
              value={newPekerjaanKategori}
              onChange={(e) =>
                setNewPekerjaanKategori(e.target.value as PekerjaanInfraKategori)
              }
              className="mb-0 sm:w-44"
              options={[
                { value: 'LAINNYA', label: PEKERJAAN_INFRA_KATEGORI_LABEL.LAINNYA },
                { value: 'SALURAN', label: PEKERJAAN_INFRA_KATEGORI_LABEL.SALURAN },
                { value: 'JALAN', label: PEKERJAAN_INFRA_KATEGORI_LABEL.JALAN },
              ]}
            />
            <input
              type="text"
              value={newPekerjaanNama}
              onChange={(e) => setNewPekerjaanNama(e.target.value)}
              placeholder={t('proyek:spk.infraMaster.newWorkPlaceholder')}
              className="flex-1 px-3 py-2 text-sm text-slate-900 border border-slate-200 rounded-lg bg-white placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-400"
            />
            <button
              type="button"
              onClick={handleAddPekerjaan}
              disabled={!newPekerjaanNama.trim() || createPekerjaanMutation.isPending}
              className="px-4 py-2 text-xs font-bold text-white bg-[#14332D] rounded-lg disabled:opacity-50 self-end"
            >
              {t('proyek:spk.infraMaster.addBtn')}
            </button>
          </div>

          <div className="space-y-4 max-h-80 overflow-y-auto">
            {loadingPekerjaan ? (
              <p className="text-xs text-slate-500">{t('proyek:spk.infraMaster.loadingWork')}</p>
            ) : pekerjaanList.length === 0 ? (
              <p className="text-xs text-slate-500 text-center py-6">{t('proyek:spk.infraMaster.noWork')}</p>
            ) : (
              groupPekerjaanByKategori(pekerjaanList).map((group) => (
                <div key={group.kategori} className="space-y-2">
                  <p className="text-[11px] font-bold text-slate-500 uppercase tracking-wider px-1">
                    {group.label} ({group.items.length})
                  </p>
                  {group.items.map((p) => (
                <div
                  key={p.id}
                  className="flex items-center justify-between gap-3 p-3 border border-slate-200 rounded-xl"
                >
                  {editingPekerjaan?.id === p.id ? (
                    <input
                      type="text"
                      value={editingPekerjaan.nama}
                      onChange={(e) =>
                        setEditingPekerjaan({ ...editingPekerjaan, nama: e.target.value })
                      }
                      className="flex-1 px-2 py-1 text-xs text-slate-900 border border-slate-200 rounded-lg bg-white"
                    />
                  ) : (
                    <span className="text-xs text-slate-700 flex-1">{p.nama}</span>
                  )}
                  {canManageSpk && (
                    <div className="flex gap-1 shrink-0">
                      {editingPekerjaan?.id === p.id ? (
                        <button
                          type="button"
                          onClick={handleSavePekerjaanEdit}
                          className="px-2 py-1 text-[10px] font-bold text-white bg-[#14332D] rounded"
                        >
                          {t('proyek:spk.detailModal.saveBtn')}
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setEditingPekerjaan(p)}
                          className="p-1.5 text-slate-400 hover:text-blue-600 rounded-md"
                        >
                          <Edit2 size={14} />
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => handleDeletePekerjaan(p)}
                        className="p-1.5 text-slate-400 hover:text-red-600 rounded-md"
                      >
                        <Trash2 size={14} />
                      </button>
                    </div>
                  )}
                </div>
                  ))}
                </div>
              ))
            )}
          </div>
        </div>
      </Modal>
    </div>
  );
};

export default SpkInfrastrukturPanel;
