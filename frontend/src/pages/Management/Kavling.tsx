import React, { useEffect, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import {
  UserCircle, ChevronDown, ChevronUp, Filter, ArrowUpDown,
  PieChart, CheckCircle2, Clock, Ban, Building2, FileText,
  Map, ScrollText, UploadCloud, FileSpreadsheet,
} from "lucide-react";
import DataTable from "../../components/shared/DataTable";
import Modal from "../../components/shared/Modal";
import Input from "../../components/shared/Input";
import Select from "../../components/shared/Select";
import { formatRupiah } from "../../utils/formatters";
import { useAuth } from "../../context/AuthContext";
import {
  useGetKavlings, useCreateKavling, useUpdateKavling,
  useDeleteKavling, useUploadKavlingDocument,
  useUploadKavlingSertifikatTambahanDocument,
} from "../../hooks/queries/useKavling";
import { useGetPerumahan } from "../../hooks/queries/usePerumahan";
import { useGetBankRekening } from "../../hooks/queries/useBankRekening";
import type { KavlingData, CreateKavlingDTO, JenisKavling } from '../../services/kavling.service';
import { JENIS_KAVLING_LABELS, kavlingService } from '../../services/kavling.service';
import CurrencyInput from '../../components/shared/CurrencyInput';
import { isBuktiPdfUrl } from '../../components/shared/BuktiFileThumbnail';
import { InlineFilePreview } from '../../components/shared/FilePreviewModal';
import { handleApiError } from '../../utils/errorHandler';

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
  id: '', perumahanId: '', blok: '', nomorUnit: '', namaTipe: '',
  luasBangunan: '', luasTanah: '', hargaDasar: '', status: 'AVAILABLE', jenisKavling: 'PERUMAHAN', rekeningTujuanId: '',
  jumlahSertifikatTanah: 1,
};

const KAVLING_TIPE_OPTIONS = [
  'Asvara',
  'Adara',
  'Aruna',
  'Ansara',
  'Edena Terrace',
];

const KAVLING_STATUS_CONFIG: Record<string, { label: string; badgeClass: string }> = {
  AVAILABLE: { label: 'Tersedia', badgeClass: 'bg-green-100 text-green-800 border-green-200' },
  BOOKING: { label: 'Booking', badgeClass: 'bg-blue-100 text-blue-800 border-blue-200' },
  TERJUAL: { label: 'Terjual', badgeClass: 'bg-rose-100 text-rose-800 border-rose-200' },
  HOLD: { label: 'Ditahan', badgeClass: 'bg-amber-100 text-amber-800 border-amber-200' },
};

const getKavlingStatusDisplay = (status: string) =>
  KAVLING_STATUS_CONFIG[status?.toUpperCase()] ?? {
    label: status,
    badgeClass: 'bg-gray-100 text-gray-800 border-gray-200',
  };

const renderKavlingStatusBadge = (status: string) => {
  const { label, badgeClass } = getKavlingStatusDisplay(status);
  return (
    <span className={`px-2.5 py-1 rounded-md text-[10px] uppercase tracking-wider font-bold border ${badgeClass}`}>
      {label}
    </span>
  );
};

const Kavling = () => {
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
  const page = Number(searchParams.get('page')) || 1;
  const search = searchParams.get('search') || '';
  const statusFilter = searchParams.get('status') || '';
  const jenisKavlingFilter = searchParams.get('jenisKavling') || '';
  const orderBy = searchParams.get('orderBy') || '';
  const limit = 10;

  const { data: perumahanList = [] } = useGetPerumahan();
  const { data: bankList = [] } = useGetBankRekening();
  const { data: kavlingResponse, isLoading } = useGetKavlings({
    page, limit, search,
    perumahanId: selectedPerumahan ? Number(selectedPerumahan.id) : undefined,
    status: statusFilter !== '' ? statusFilter : undefined,
    jenisKavling: jenisKavlingFilter !== '' ? jenisKavlingFilter as JenisKavling : undefined,
    orderBy: orderBy !== '' ? orderBy : undefined
  });

  const kavlingData = kavlingResponse?.items || [];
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
  const [isExporting, setIsExporting] = useState(false);
  const [isExportingPengeluaran, setIsExportingPengeluaran] = useState(false);

  const handleExportExcel = async () => {
    setIsExporting(true);
    try {
      await kavlingService.exportExcel({
        search: search || undefined,
        perumahanId: selectedPerumahan ? Number(selectedPerumahan.id) : undefined,
        status: statusFilter !== '' ? statusFilter : undefined,
        jenisKavling: jenisKavlingFilter !== '' ? jenisKavlingFilter as JenisKavling : undefined,
        orderBy: orderBy !== '' ? orderBy : undefined,
      });
    } catch (error: unknown) {
      const { message } = handleApiError(error);
      alert(message);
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
        jenisKavling: jenisKavlingFilter !== '' ? jenisKavlingFilter as JenisKavling : undefined,
        orderBy: orderBy !== '' ? orderBy : undefined,
      });
    } catch (error: unknown) {
      const { message } = handleApiError(error);
      alert(message);
    } finally {
      setIsExportingPengeluaran(false);
    }
  };

  const handlePageChange = (newPage: number) => {
    setSearchParams(prev => { prev.set('page', String(newPage)); return prev; });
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
    setSearchParams(prev => {
      if (newSearch) prev.set('search', newSearch); else prev.delete('search');
      prev.set('page', '1'); return prev;
    });
  };

  const handleStatusFilterChange = (e: React.ChangeEvent<HTMLSelectElement>) => {
    setSearchParams(prev => {
      if (e.target.value) prev.set('status', e.target.value); else prev.delete('status');
      prev.set('page', '1'); return prev;
    });
  };

  const handleJenisKavlingFilterChange = (e: React.ChangeEvent<HTMLSelectElement>) => {
    setSearchParams(prev => {
      if (e.target.value) prev.set('jenisKavling', e.target.value); else prev.delete('jenisKavling');
      prev.set('page', '1'); return prev;
    });
  };

  const handleSortChange = (e: React.ChangeEvent<HTMLSelectElement>) => {
    setSearchParams(prev => {
      if (e.target.value) prev.set('orderBy', e.target.value); else prev.delete('orderBy');
      prev.set('page', '1'); return prev;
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
        onClick={(e) => {
          e.stopPropagation();
          setSelectedDocKavling(row);
          setDocModalStep(step);
        }}
        className={`p-1.5 rounded-lg border shadow-sm transition-all duration-300 flex items-center justify-center cursor-pointer hover:scale-110 ${active
          ? 'bg-emerald-50 border-emerald-200 text-emerald-600 hover:bg-emerald-100'
          : 'bg-slate-50 border-slate-200 text-slate-400 grayscale hover:grayscale-0 hover:bg-slate-100'
          }`}
      >
        <IconComp size={14} strokeWidth={active ? 2.5 : 1.5} />
      </button>
    );

    const pbgOk = hasDocForType(row, 'filePbg');
    const tanahOk = hasDocForType(row, 'fileSertifikatTanah');
    const pbbOk = hasDocForType(row, 'fileNopPbb');

    return (
      <div className="flex items-center gap-1">
        <IconNode active={pbgOk} icon={FileText} title="Dokumen PBG" step="PBG" />
        <div className={`w-2 h-0.5 rounded-full ${pbgOk && tanahOk ? 'bg-emerald-300' : 'bg-slate-200'}`}></div>
        <IconNode active={tanahOk} icon={ScrollText} title="Sertifikat Tanah" step="SERTIFIKAT" />
        <div className={`w-2 h-0.5 rounded-full ${tanahOk && pbbOk ? 'bg-emerald-300' : 'bg-slate-200'}`}></div>
        <IconNode active={pbbOk} icon={Map} title="NOP PBB" step="NOP" />
      </div>
    );
  };

  const columns = [
    { header: 'Blok', accessor: 'blok', render: (val: string) => <span className="font-medium text-slate-700">{val}</span> },
    { header: 'No', accessor: 'nomorUnit', render: (val: string) => <span className="font-medium text-slate-700">{val}</span> },
    {
      header: 'Jenis Kavling',
      accessor: 'jenisKavling',
      render: (val: JenisKavling) => {
        const label = JENIS_KAVLING_LABELS[val] ?? val;
        const isRuko = val === 'RUKO';
        return (
          <span className={`px-2.5 py-1 rounded-md text-[10px] uppercase tracking-wider font-bold border ${isRuko ? 'bg-purple-100 text-purple-800 border-purple-200' : 'bg-blue-100 text-blue-800 border-blue-200'}`}>
            {label}
          </span>
        );
      }
    },
    { header: 'Tipe', accessor: 'namaTipe' },
    { header: 'LB/LT', accessor: 'luasBangunan', render: (_: unknown, row: KavlingData) => `${row.luasBangunan} / ${row.luasTanah} m²` },
    { header: 'Harga Dasar', accessor: 'hargaDasar', render: (val: number) => formatRupiah(val) }, {
      header: 'Dokumen', accessor: 'id', render: (_: unknown, row: KavlingData) => <DokumenIcons row={row} />
    },
    {
      header: 'Status',
      accessor: 'status',
      render: (val: string) => renderKavlingStatusBadge(val),
    },
  ];

  const expandedRowRender = (row: KavlingData) => {
    const activeSale = row.penjualan?.[0];
    const statusKey = row.status?.toUpperCase();
    const isBookedOrSold = ['BOOKING', 'TERJUAL'].includes(statusKey);
    const isTerjual = statusKey === 'TERJUAL';
    const panelClass = isTerjual
      ? 'bg-rose-50/50 border border-rose-100'
      : 'bg-blue-50/50 border border-blue-100';
    const iconClass = isTerjual
      ? 'bg-rose-100 text-rose-600'
      : 'bg-blue-100 text-blue-600';
    const labelClass = isTerjual ? 'text-rose-500' : 'text-blue-500';
    const nameClass = isTerjual ? 'text-rose-900' : 'text-blue-900';
    const phoneClass = isTerjual ? 'text-rose-700' : 'text-blue-700';
    return (
      <div className="p-4 bg-slate-50/50 border-t border-slate-100 shadow-inner">
        {isBookedOrSold && activeSale ? (
          <div className={`flex items-center gap-4 p-4 rounded-xl max-w-lg ${panelClass}`}>
            <div className={`w-12 h-12 rounded-full flex items-center justify-center shrink-0 ${iconClass}`}>
              <UserCircle size={24} />
            </div>
            <div>
              <p className={`text-[10px] font-bold uppercase tracking-widest mb-0.5 ${labelClass}`}>
                {isTerjual ? 'Informasi Pembeli' : 'Informasi Pemesan'}
              </p>
              <p className={`text-base font-black ${nameClass}`}>{activeSale.customer?.nama || 'Tidak diketahui'}</p>
              <p className={`text-sm font-medium mt-0.5 ${phoneClass}`}>No. HP: {activeSale.customer?.noHp || '-'}</p>
            </div>
          </div>
        ) : (
          <div className="text-center p-4 bg-white border border-slate-200 rounded-xl max-w-lg">
            <p className="text-sm text-slate-500 italic">Belum ada data pemesan aktif untuk kavling ini.</p>
          </div>
        )}
      </div>
    );
  };

  const openModal = (item?: KavlingData) => {
    if (item) {
      setFormData({
        id: item.id, perumahanId: item.perumahanId, blok: item.blok, nomorUnit: item.nomorUnit,
        namaTipe: item.namaTipe, luasBangunan: item.luasBangunan, luasTanah: item.luasTanah,
        hargaDasar: item.hargaDasar, status: item.status, jenisKavling: item.jenisKavling,
        rekeningTujuanId: item.rekeningTujuanId || '',
        jumlahSertifikatTanah: item.jumlahSertifikatTanah ?? 1,
      });
      setIsEditing(true);
    } else {
      setFormData({ ...initialFormState, perumahanId: selectedPerumahan ? Number(selectedPerumahan.id) : '' });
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
    if (!formData.perumahanId) newErrors.perumahanId = 'Perumahan wajib dipilih';
    if (!formData.blok.trim()) newErrors.blok = 'Blok wajib diisi';
    if (!formData.nomorUnit.trim()) newErrors.nomorUnit = 'Nomor Unit wajib diisi';
    if (!formData.namaTipe.trim()) newErrors.namaTipe = 'Tipe wajib diisi';
    if (formData.luasBangunan === '' || formData.luasBangunan < 0) newErrors.luasBangunan = 'Luas Bangunan tidak valid';
    if (formData.luasTanah === '' || formData.luasTanah <= 0) newErrors.luasTanah = 'Luas Tanah tidak valid';
    if (formData.hargaDasar === '' || formData.hargaDasar <= 0) newErrors.hargaDasar = 'Harga Dasar tidak valid';
    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!validateForm()) return;
    const payload: CreateKavlingDTO = {
      perumahanId: Number(formData.perumahanId), blok: formData.blok, nomorUnit: formData.nomorUnit,
      namaTipe: formData.namaTipe, luasBangunan: Number(formData.luasBangunan), luasTanah: Number(formData.luasTanah),
      hargaDasar: Number(formData.hargaDasar), status: formData.status,
      jenisKavling: formData.jenisKavling,
      rekeningTujuanId: formData.rekeningTujuanId !== '' ? Number(formData.rekeningTujuanId) : undefined,
      jumlahSertifikatTanah: formData.jumlahSertifikatTanah,
    };
    try {
      if (isEditing && formData.id !== '') {
        await updateMutation.mutateAsync({ id: formData.id as number, data: payload });
      } else {
        await createMutation.mutateAsync(payload);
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
        alert(message);
      }
    }
  };

  const handleDelete = async (item: KavlingData) => {
    if (window.confirm(`Hapus data kavling Blok ${item.blok} - ${item.nomorUnit}?`)) {
      try {
        await deleteMutation.mutateAsync(item.id);
      } catch (error: any) {
        const { message } = handleApiError(error);
        alert(message);
      }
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
      alert("Hanya format gambar dan PDF yang diperbolehkan!");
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
      alert(`Dokumen berhasil diunggah!`);
    } catch (err: unknown) {
      alert(handleApiError(err).message);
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
      <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm flex flex-col gap-3 transition-all hover:border-blue-200">
        <div className="flex justify-between items-center">
          <div className="flex flex-col">
            <h5 className="text-[12px] font-bold text-slate-700 uppercase tracking-wide">{title}</h5>
            {urutan > 1 && (
              <span className="text-[9px] font-bold text-blue-600">Sertifikat Tanah ke-{urutan}</span>
            )}
          </div>
          <label className={`flex items-center justify-center gap-2 px-3 py-1.5 bg-slate-50 text-slate-700 text-[10px] font-bold rounded-lg border border-slate-200 transition-all ${isUploading ? 'opacity-50 cursor-not-allowed' : 'hover:bg-blue-50 hover:text-blue-600 hover:border-blue-200 cursor-pointer'}`}>
            <UploadCloud size={14} /> {url ? 'Ganti File' : 'Upload File'}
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
          <div className="w-full h-64 bg-slate-100 rounded-lg border border-slate-200 overflow-hidden relative group">
            <InlineFilePreview url={url} title={title} isPdf={isPdf} />
            {/* Tombol hover untuk buka full screen di tab baru */}
            <div className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center pointer-events-none">
              <a href={url} target="_blank" rel="noopener noreferrer" className="pointer-events-auto px-4 py-2 bg-white text-slate-800 text-xs font-bold rounded-lg shadow-md hover:bg-slate-50 transition-colors">
                Buka di Tab Baru
              </a>
            </div>
          </div>
        ) : (
          <div className="w-full h-24 bg-slate-50 rounded-lg border-2 border-dashed border-slate-200 flex flex-col items-center justify-center text-slate-400 gap-2">
            <span className="text-[10px] font-medium italic">Belum ada dokumen yang diunggah</span>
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
      <div className="space-y-6 animate-in fade-in zoom-in-95 duration-300">
        {Array.from({ length: jumlah }, (_, idx) => idx + 1).map((urutan) => (
          <div key={`${docType}-${urutan}`}>
            {jumlah > 1 && (
              <p className="text-[11px] font-bold text-blue-700 uppercase tracking-wide mb-3">
                Sertifikat Tanah ke-{urutan}
              </p>
            )}
            {renderFileBox(title, docType, getDocUrl(selectedDocKavling, docType, urutan), urutan)}
          </div>
        ))}
      </div>
    );
  };

  const filteredBanks = bankList.filter(b => formData.perumahanId ? b.perumahanId === Number(formData.perumahanId) : true);

  if (isLoading && !kavlingData.length) return <div className="p-4 text-slate-500 font-medium flex justify-center items-center h-40">Memuat data kavling...</div>;

  return (
    <div className="space-y-6 animate-in fade-in duration-500">
      <div className="bg-white rounded-2xl border border-slate-200/60 shadow-sm overflow-hidden transition-all duration-300">
        <div className="p-4 border-b border-slate-100 flex justify-between items-center cursor-pointer bg-slate-50/50 hover:bg-slate-50 transition-colors" onClick={() => setIsSummaryExpanded(!isSummaryExpanded)}>
          <div className="flex items-center gap-2"><PieChart size={18} className="text-slate-600" /><h3 className="font-bold text-slate-800 tracking-tight">Ringkasan Unit Kavling</h3></div>
          {isSummaryExpanded ? <ChevronUp size={20} className="text-slate-400" /> : <ChevronDown size={20} className="text-slate-400" />}
        </div>
        {isSummaryExpanded && (
          <div className="p-5 grid grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-4 animate-in fade-in slide-in-from-top-2">
            <div className="bg-white border border-slate-200 p-4 rounded-xl shadow-sm"><div className="flex items-center gap-2 mb-2"><div className="w-8 h-8 rounded-full bg-slate-100 flex items-center justify-center"><Building2 size={16} className="text-slate-600" /></div><p className="text-xs font-bold text-slate-500 uppercase">Total Unit</p></div><p className="text-2xl font-black text-slate-900">{meta?.totalItems || 0}</p></div>
            <div className="bg-green-50 border border-green-100 p-4 rounded-xl shadow-sm"><div className="flex items-center gap-2 mb-2"><div className="w-8 h-8 rounded-full bg-green-100 flex items-center justify-center"><CheckCircle2 size={16} className="text-green-600" /></div><p className="text-xs font-bold text-green-700 uppercase">Tersedia</p></div><p className="text-2xl font-black text-green-800">{summary['AVAILABLE'] || 0}</p></div>
            <div className="bg-blue-50 border border-blue-100 p-4 rounded-xl shadow-sm"><div className="flex items-center gap-2 mb-2"><div className="w-8 h-8 rounded-full bg-blue-100 flex items-center justify-center"><Clock size={16} className="text-blue-600" /></div><p className="text-xs font-bold text-blue-700 uppercase">Booking</p></div><p className="text-2xl font-black text-blue-800">{summary['BOOKING'] || 0}</p></div>
            <div className="bg-rose-50 border border-rose-100 p-4 rounded-xl shadow-sm"><div className="flex items-center gap-2 mb-2"><div className="w-8 h-8 rounded-full bg-rose-100 flex items-center justify-center"><CheckCircle2 size={16} className="text-rose-600" /></div><p className="text-xs font-bold text-rose-700 uppercase">Terjual</p></div><p className="text-2xl font-black text-rose-800">{summary['TERJUAL'] || 0}</p></div>
            <div className="bg-amber-50 border border-amber-100 p-4 rounded-xl shadow-sm"><div className="flex items-center gap-2 mb-2"><div className="w-8 h-8 rounded-full bg-amber-100 flex items-center justify-center"><Ban size={16} className="text-amber-600" /></div><p className="text-xs font-bold text-amber-700 uppercase">Ditahan</p></div><p className="text-2xl font-black text-amber-800">{summary['HOLD'] || 0}</p></div>
          </div>
        )}
      </div>

      <div className="bg-white rounded-2xl border border-slate-200/60 shadow-sm overflow-hidden transition-all duration-300">
        <div className="p-4 border-b border-slate-100 flex justify-between items-center cursor-pointer bg-slate-50/50 hover:bg-slate-50 transition-colors" onClick={() => setIsFilterExpanded(!isFilterExpanded)}>
          <div className="flex items-center gap-2"><Filter size={18} className="text-slate-600" /><h3 className="font-bold text-slate-800 tracking-tight">Filter & Urutkan</h3></div>
          {isFilterExpanded ? <ChevronUp size={20} className="text-slate-400" /> : <ChevronDown size={20} className="text-slate-400" />}
        </div>
        {isFilterExpanded && (
          <div className="p-5 space-y-4 bg-white animate-in fade-in slide-in-from-top-2">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="relative">
              <label className="text-[11px] font-bold text-slate-500 uppercase tracking-wider mb-1.5 block">Filter Jenis Kavling</label>
              <select className="w-full px-4 py-2.5 bg-white border border-slate-200 rounded-xl text-sm font-medium text-slate-700 focus:outline-none focus:ring-4 focus:ring-black/5 focus:border-black appearance-none" value={jenisKavlingFilter} onChange={handleJenisKavlingFilterChange}>
                <option value="">Semua Jenis</option>
                <option value="PERUMAHAN">Perumahan</option>
                <option value="RUKO">Ruko</option>
              </select>
              <div className="absolute right-3 top-8 pointer-events-none text-slate-400"><ChevronDown size={16} /></div>
            </div>
            <div className="relative">
              <label className="text-[11px] font-bold text-slate-500 uppercase tracking-wider mb-1.5 block">Filter Status</label>
              <select className="w-full px-4 py-2.5 bg-white border border-slate-200 rounded-xl text-sm font-medium text-slate-700 focus:outline-none focus:ring-4 focus:ring-black/5 focus:border-black appearance-none" value={statusFilter} onChange={handleStatusFilterChange}>
                <option value="">Semua Status</option><option value="AVAILABLE">Tersedia</option><option value="BOOKING">Booking</option><option value="TERJUAL">Terjual</option><option value="HOLD">Ditahan</option>
              </select>
              <div className="absolute right-3 top-8 pointer-events-none text-slate-400"><ChevronDown size={16} /></div>
            </div>
            <div className="relative">
              <label className="text-[11px] font-bold text-slate-500 uppercase tracking-wider mb-1.5 block">Urutkan Berdasarkan</label>
              <select className="w-full px-4 pl-10 py-2.5 bg-white border border-slate-200 rounded-xl text-sm font-medium text-slate-700 focus:outline-none focus:ring-4 focus:ring-black/5 focus:border-black appearance-none" value={orderBy} onChange={handleSortChange}>
                <option value="">Terbaru (Default)</option><option value="hargaDasar:asc">Harga: Rendah ke Tinggi</option><option value="hargaDasar:desc">Harga: Tinggi ke Rendah</option><option value="luasBangunan:desc">Luas Bangunan: Terbesar</option><option value="blok:asc">Blok: A - Z</option>
              </select>
              <ArrowUpDown size={16} className="absolute left-3.5 top-8 pointer-events-none text-slate-400" />
              <div className="absolute right-3 top-8 pointer-events-none text-slate-400"><ChevronDown size={16} /></div>
            </div>
          </div>
          <div className="flex justify-end gap-3">
            <button
              type="button"
              onClick={handleExportPengeluaranExcel}
              disabled={isExportingPengeluaran}
              className="inline-flex items-center gap-2 px-4 py-2.5 bg-amber-600 hover:bg-amber-700 disabled:opacity-60 disabled:cursor-not-allowed text-white text-sm font-bold rounded-xl shadow-sm transition-colors"
            >
              <FileSpreadsheet size={18} />
              {isExportingPengeluaran ? 'Mengekspor...' : 'Export Pengeluaran'}
            </button>
            <button
              type="button"
              onClick={handleExportExcel}
              disabled={isExporting}
              className="inline-flex items-center gap-2 px-4 py-2.5 bg-emerald-600 hover:bg-emerald-700 disabled:opacity-60 disabled:cursor-not-allowed text-white text-sm font-bold rounded-xl shadow-sm transition-colors"
            >
              <FileSpreadsheet size={18} />
              {isExporting ? 'Mengekspor...' : 'Export Excel'}
            </button>
          </div>
          </div>
        )}
      </div>

      <DataTable title={`Manajemen Kavling`} columns={columns} data={kavlingData} onAdd={() => openModal()} onEdit={(item) => openModal(item as KavlingData)} onDelete={(item) => handleDelete(item as KavlingData)} expandedRowRender={expandedRowRender} serverSide={true} searchTerm={search} onSearchChange={handleSearchChange} searchPlaceholder="Cari blok, unit, tipe, atau NOPD..." page={page} totalPages={meta?.totalPages || 1} onPageChange={handlePageChange} />

      <Modal isOpen={isModalOpen} onClose={closeModal} title={isEditing ? "Edit Data Kavling" : "Tambah Data Kavling"}>
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="bg-gray-50 p-4 rounded-md border border-gray-100">
            <h4 className="text-sm font-semibold text-gray-800 mb-4 border-b pb-2">Informasi Kavling</h4>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <Select label="Perumahan" name="perumahanId" value={formData.perumahanId} onChange={handleChange} options={[{ value: '', label: '-- Pilih Perumahan --' }, ...perumahanList.map(p => ({ value: p.id, label: p.nama }))]} error={errors.perumahanId} disabled={isEditing} />
              <Select label="Status Kavling" name="status" value={formData.status} onChange={handleChange} options={[{ value: 'AVAILABLE', label: 'Tersedia' }, { value: 'BOOKING', label: 'Booking' }, { value: 'TERJUAL', label: 'Terjual' }, { value: 'HOLD', label: 'Ditahan' }]} />
              <Select label="Jenis Kavling" name="jenisKavling" value={formData.jenisKavling} onChange={handleChange} options={[{ value: 'PERUMAHAN', label: 'Perumahan' }, { value: 'RUKO', label: 'Ruko' }]} />
              <Select
                label="Jumlah Sertifikat Tanah"
                name="jumlahSertifikatTanah"
                value={formData.jumlahSertifikatTanah}
                onChange={handleChange}
                options={[
                  { value: 1, label: '1 Sertifikat (Default)' },
                  { value: 2, label: '2 Sertifikat (Multi Tanah)' },
                ]}
              />
              <Input label="Blok" name="blok" value={formData.blok} onChange={handleChange} error={errors.blok} placeholder="Contoh: A" />
              <Input label="Nomor Unit" name="nomorUnit" value={formData.nomorUnit} onChange={handleChange} error={errors.nomorUnit} placeholder="Contoh: 01" />
              <div className="md:col-span-2">
                <Select
                  label="Tipe"
                  name="namaTipe"
                  value={formData.namaTipe}
                  onChange={handleChange}
                  options={[
                    { value: '', label: '-- Pilih Tipe --' },
                    ...Array.from(new Set([...KAVLING_TIPE_OPTIONS, formData.namaTipe].filter(Boolean))).map((t) => ({
                      value: t,
                      label: t,
                    })),
                  ]}
                  error={errors.namaTipe}
                />
              </div>
              <Input
                label="Luas Bangunan (m²)"
                type="number"
                name="luasBangunan"
                value={formData.luasBangunan}
                onChange={handleChange}
                error={errors.luasBangunan}
                placeholder="Contoh: 48"
              />
              <Input
                label="Luas Tanah (m²)"
                type="number"
                name="luasTanah"
                value={formData.luasTanah}
                onChange={handleChange}
                error={errors.luasTanah}
                placeholder="Contoh: 72"
              />
              <CurrencyInput
                label="Harga Dasar (Rp)"
                name="hargaDasar"
                value={Number(formData.hargaDasar) || 0}
                onValueChange={handleCurrencyChange}
                error={errors.hargaDasar}
                placeholder="0"
              />
              <div className="md:col-span-2">
                <Select label="Transfer ke Rekening" name="rekeningTujuanId" value={formData.rekeningTujuanId} onChange={handleChange} options={[{ value: '', label: 'Pilih Rekening Pembayaran (Opsional)...' }, ...filteredBanks.map(b => ({ value: b.id, label: `${b.namaBank} - ${b.noRekening} a/n ${b.atasNama}` }))]} error={errors.rekeningTujuanId} />
              </div>
            </div>
          </div>
          <div className="flex justify-end gap-3 pt-4 border-t border-gray-200 mt-6">
            <button type="button" onClick={closeModal} disabled={createMutation.isPending || updateMutation.isPending} className="px-4 py-2 text-sm font-medium text-gray-700 bg-white border border-gray-300 rounded-radius-btn hover:bg-gray-50 transition-colors cursor-pointer disabled:opacity-50">Batal</button>
            <button type="submit" disabled={createMutation.isPending || updateMutation.isPending} className="px-4 py-2 text-sm font-medium text-white bg-black rounded-radius-btn hover:bg-gray-800 transition-colors cursor-pointer disabled:opacity-50">{createMutation.isPending || updateMutation.isPending ? 'Menyimpan...' : 'Simpan Kavling'}</button>
          </div>
        </form>
      </Modal>

      <Modal isOpen={!!docModalStep} onClose={() => { setDocModalStep(null); setSelectedDocKavling(null); }} title="Kelola Dokumen Fisik Kavling">
        {selectedDocKavling && (
          <div className="space-y-6">
            <div className="p-4 bg-slate-900 rounded-xl text-white shadow-md flex justify-between items-center mb-6">
              <div>
                <p className="text-[10px] text-slate-400 font-bold uppercase tracking-widest mb-1">Blok - Unit</p>
                <p className="text-xl font-black">{selectedDocKavling.blok}-{selectedDocKavling.nomorUnit}</p>
              </div>
              <div className="text-right">
                <p className="text-[10px] text-slate-400 font-bold uppercase tracking-widest mb-1">Tipe</p>
                <p className="text-sm font-bold text-white">{selectedDocKavling.namaTipe}</p>
                {(selectedDocKavling.jumlahSertifikatTanah ?? 1) > 1 && (
                  <p className="text-[10px] text-blue-300 font-bold mt-1">
                    {selectedDocKavling.jumlahSertifikatTanah} sertifikat tanah
                  </p>
                )}
              </div>
            </div>

            {docModalStep === 'PBG' && renderDocStepPanels('filePbg', 'Persetujuan Bangunan Gedung (PBG)')}
            {docModalStep === 'SERTIFIKAT' && renderDocStepPanels('fileSertifikatTanah', 'Sertifikat Tanah / SHM / HGB')}
            {docModalStep === 'NOP' && renderDocStepPanels('fileNopPbb', 'Nomor Objek Pajak (NOP PBB)')}

            <div className="flex justify-end pt-4 sticky bottom-0 bg-white border-t border-slate-100 mt-6 -mx-4 -mb-4 px-4 py-4 z-20">
              <button onClick={() => { setDocModalStep(null); setSelectedDocKavling(null); }} className="px-6 py-2.5 bg-slate-900 text-white rounded-xl font-bold text-sm hover:bg-black transition-colors shadow-md cursor-pointer">
                Tutup Dokumen
              </button>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
};

export default Kavling;