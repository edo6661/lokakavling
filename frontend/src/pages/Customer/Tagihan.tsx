/* eslint-disable @typescript-eslint/no-explicit-any */
import React, { useState, useMemo, useRef } from 'react';
import PageSummaryCard from '../../components/shared/PageSummaryCard';
import { summarizeTagihans } from '../../utils/pageSummaries';
import { Wallet, Clock, CheckCircle2, AlertCircle } from 'lucide-react';
import DataTable from "../../components/shared/DataTable";
import Modal from "../../components/shared/Modal";
import Input from "../../components/shared/Input";
import Select from "../../components/shared/Select";
import FileInput from "../../components/shared/FileInput";
import FilePreviewModal from "../../components/shared/FilePreviewModal";
import PageLoader from "../PageLoader";
import { formatRupiah, formatDate } from "../../utils/formatters";
import { getTodayWibString } from "../../utils/wibDate";
import { useApproveTagihan } from "../../hooks/queries/useTagihan";
import {
  Check,
  Edit2,
  Eye,
  FileText,
  MoreVertical,
  PenTool,
  Printer,
  ShoppingCart,
  Trash2,
  TrendingUp,
  UploadCloud,
  X,
} from 'lucide-react';
import * as htmlToImage from 'html-to-image';
import CurrencyInput from "../../components/shared/CurrencyInput";
import QRCode from "react-qr-code";
import SignatureCanvas from 'react-signature-canvas';
import {
  useGetAllTagihans,
  useCreateTagihan,
  useUpdateTagihan,
  useDeleteTagihan,
  useUploadBuktiTagihan,
  useUploadTagihanSignature,
  useRemoveBuktiTagihan,
} from "../../hooks/queries/useTagihan";
import { useGetCustomers } from "../../hooks/queries/useCustomer";
import { useGetCustomerKavlings } from "../../hooks/queries/useCustomerKavling";
import { useGetPenjualan } from "../../hooks/queries/usePenjualan";
import PenjualanDetailModal from "../../components/penjualan/PenjualanDetailModal";
import type { TagihanData } from "../../services/tagihan.service";
import { useAuth } from '../../context/AuthContext';
import { useGetBankRekening } from '../../hooks/queries/useBankRekening';
import jsPDF from 'jspdf';
import { handleApiError } from '../../utils/errorHandler';
import { useNavigate, useLocation, useSearchParams } from 'react-router-dom';
import type { TagihanTujuan } from '../../constants/tagihanTujuan';
import {
  TAGIHAN_TUJUAN_OPTIONS,
  effectiveTagihanTujuan,
  tagihanTujuanShortLabel,
} from '../../constants/tagihanTujuan';
import BuktiFileThumbnail from '../../components/shared/BuktiFileThumbnail';
import { getTagihanFileBuktiList } from '../../utils/tagihanBukti';
import {
  goToTransaksiTab,
} from '../../utils/customerNavigation';
import { useToast } from '../../context/ToastContext';
import { useConfirm } from '../../context/ConfirmContext';
import { useTranslation } from 'react-i18next';

interface TagihanFormState {
  id: number | '';
  customerId: number | '';
  customerLabel?: string;
  penjualanId: number | '';
  kavlingLabel?: string;
  tujuan: TagihanTujuan;
  pembayaran: string;
  nominal: number | '';
  jatuhTempo: string;
  status: string;
  fileBukti: string | File | File[];
  reminderBerikutnya: string;
}

const initialFormState: TagihanFormState = {
  id: '',
  customerId: '',
  customerLabel: '',
  penjualanId: '',
  kavlingLabel: '',
  tujuan: 'DP',
  pembayaran: '',
  nominal: '',
  jatuhTempo: '',
  status: 'BELUM_BAYAR',
  fileBukti: '',
  reminderBerikutnya: '',
};

const ROWS_PER_PAGE = 10;
/** Ambil semua tagihan (max API) lalu paginate per penjualan di client */
const TAGIHAN_FETCH_LIMIT = 500;

/** KPR tanpa DP Dibayar: hanya DP Tidak Dibayar (ditanggung bank), tidak ditagihkan ke customer */
const isKprTanpaDpDibayar = (
  caraPembayaran: string,
  dpDibayar?: number | null,
): boolean => {
  const normalized = caraPembayaran.replace(/[\s_]/g, '').toUpperCase();
  if (!normalized.includes('KPR')) return false;
  return Number(dpDibayar ?? 0) <= 0;
};

const Tagihan = () => {
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const [searchParams, setSearchParams] = useSearchParams();
  const page = Number(searchParams.get('page')) || 1;
  const search = searchParams.get('search') || '';
  const statusFilter = searchParams.get('status') || 'ALL';

  const { data: tagihansResponse, isLoading: isLoadingTagihan } = useGetAllTagihans({
    limit: TAGIHAN_FETCH_LIMIT,
  });
  const tagihans = useMemo(() => tagihansResponse?.items ?? [], [tagihansResponse?.items]);

  const { data: customers = [], isLoading: isLoadingCustomer } = useGetCustomers();
  const { data: penjualanList = [], isLoading: isLoadingPenjualan } = useGetCustomerKavlings({ limit: 500 });
  const { data: penjualanFullResponse, isLoading: isLoadingPenjualanDetail } = useGetPenjualan({ limit: 500, page: 1 });
  const penjualanFullList = useMemo(() => penjualanFullResponse?.items ?? [], [penjualanFullResponse?.items]);
  const { data: bankList = [] } = useGetBankRekening();
  const { selectedPerumahan, user } = useAuth();
  const toast = useToast();
  const confirm = useConfirm();
  const { t } = useTranslation(['common', 'customer']);
  const isSuperAdmin = user?.role === 'SUPERADMIN';
  const canApprovePayment = isSuperAdmin || user?.role === 'FINANCE';

  const createMutation = useCreateTagihan();
  const updateMutation = useUpdateTagihan();
  const deleteMutation = useDeleteTagihan();
  const uploadBuktiMutation = useUploadBuktiTagihan();
  const removeBuktiMutation = useRemoveBuktiTagihan();
  const uploadSignatureMutation = useUploadTagihanSignature();
  const approveMutation = useApproveTagihan();

  const [isModalOpen, setIsModalOpen] = useState(false);
  const [formData, setFormData] = useState(initialFormState);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [isEditing, setIsEditing] = useState(false);
  const [isAutoFilled, setIsAutoFilled] = useState(false);
  const [initialTujuan, setInitialTujuan] = useState<TagihanTujuan | null>(null);

  const [printData, setPrintData] = useState<any>(null);
  const [printType, setPrintType] = useState<'invoice' | 'kwitansi' | null>(null);
  const [printTitle, setPrintTitle] = useState('');

  const [previewImage, setPreviewImage] = useState<string | null>(null);
  const [existingBuktiUrls, setExistingBuktiUrls] = useState<string[]>([]);
  const [selectedDetailRow, setSelectedDetailRow] = useState<any>(null);
  const [activeActionId, setActiveActionId] = useState<string | null>(null);
  const [dropdownPos, setDropdownPos] = useState({ top: 0, right: 0, dropUp: false });

  const [isTtdModalOpen, setIsTtdModalOpen] = useState(false);
  const [ttdData, setTtdData] = useState({ nama: '', tanggal: '', sebagai: '' });
  const sigCanvas = useRef<any>(null);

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
      if (e.target.value === 'ALL') prev.delete('status');
      else prev.set('status', e.target.value);
      prev.set('page', '1');
      return prev;
    });
  };

  const filterSelectClass =
    'w-full px-3 py-2.5 bg-white border border-slate-200 hover:border-slate-300 rounded-xl text-sm font-medium text-slate-800 focus:outline-none focus:ring-4 focus:ring-blue-500/10 focus:border-[#14332D] appearance-none transition-all shadow-sm cursor-pointer';

  const formatDateForInput = (dateString?: string | null) => {
    if (!dateString) return '';
    return dateString.split('T')[0];
  };

  const groupedData = useMemo(() => {
    const groups: Record<string, any> = {};
    tagihans.forEach((item) => {
      const groupKey = `${item.customerId}_${item.penjualanId}`;

      if (!groups[groupKey]) {
        const targetPenjualan = penjualanList.find((p: any) => String(p.id) === String(item.penjualanId));
        const penjualanRow = penjualanFullList.find((p: any) => Number(p.dbId) === Number(item.penjualanId));
        const caraPembayaran = targetPenjualan?.pembiayaan ?? penjualanRow?.pembiayaan ?? '';

        groups[groupKey] = {
          id: groupKey,
          customerId: item.customerId,
          penjualanId: item.penjualanId,
          namaCustomer: item.namaCustomer,
          kavling: `${item.perumahan} - Blok ${item.blok}-${item.nomorUnit}`,
          blok: item.blok,
          nomorUnit: item.nomorUnit,
          caraPembayaran,
          reminderSelanjutnya: '',
          unpaidCount: 0,
          pendingCount: 0,
          totalTerbayarKeseluruhan: 0,
          cicilan: []
        };
      }


      if (item.status === 'BELUM_BAYAR') {
        groups[groupKey].unpaidCount += 1;
      }
      if (item.status === 'MENUNGGU_KONFIRMASI') {
        groups[groupKey].pendingCount += 1;
      }
      if (item.status !== 'LUNAS' && item.reminderBerikutnya) {
        groups[groupKey].reminderSelanjutnya = item.reminderBerikutnya;
      }
      groups[groupKey].cicilan.push(item);
    });

    return Object.values(groups).filter(g => g.cicilan.length > 0);
  }, [tagihans, penjualanList, penjualanFullList]);

  const filteredGroupedData = useMemo(() => {
    const normalizedSearch = search.trim().toLowerCase();

    return groupedData.filter((row) => {
      if (statusFilter !== 'ALL') {
        const isLunas = row.unpaidCount === 0 && row.pendingCount === 0;
        const hasUnpaid = row.unpaidCount > 0;
        const hasPending = row.pendingCount > 0;

        if (statusFilter === 'LUNAS' && !isLunas) return false;
        if (statusFilter === 'BELUM_BAYAR' && !hasUnpaid) return false;
        if (statusFilter === 'MENUNGGU_KONFIRMASI' && !hasPending) return false;
      }

      if (!normalizedSearch) return true;

      const searchHaystack = [
        row.namaCustomer,
        row.blok,
        row.nomorUnit,
        row.kavling,
        `${row.blok}-${row.nomorUnit}`,
      ]
        .filter(Boolean)
        .join(' ')
        .toLowerCase();

      return searchHaystack.includes(normalizedSearch);
    });
  }, [groupedData, search, statusFilter]);

  const totalGroupPages = useMemo(
    () => Math.max(1, Math.ceil(filteredGroupedData.length / ROWS_PER_PAGE)),
    [filteredGroupedData.length],
  );

  const paginatedGroupedData = useMemo(() => {
    const start = (page - 1) * ROWS_PER_PAGE;
    return filteredGroupedData.slice(start, start + ROWS_PER_PAGE);
  }, [filteredGroupedData, page]);

  const tagihanTableToolbar = (
    <div className="relative group w-full sm:w-56">
      <select
        className={`${filterSelectClass} pl-9`}
        value={statusFilter}
        onChange={handleStatusFilterChange}
        aria-label={t('customer:tagihan.filterLabel')}
      >
        <option value="ALL">{t('customer:tagihan.filterAll')}</option>
        <option value="BELUM_BAYAR">{t('customer:tagihan.filterUnpaid')}</option>
        <option value="MENUNGGU_KONFIRMASI">{t('customer:tagihan.filterPending')}</option>
        <option value="LUNAS">{t('customer:tagihan.filterPaid')}</option>
      </select>
      <Wallet size={15} className="absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none text-slate-400 group-focus-within:text-blue-500" />
    </div>
  );

  const columns = [
    { header: t('customer:tagihan.cols.customerName'), accessor: 'namaCustomer' },
    { header: t('customer:tagihan.cols.blok'), accessor: 'blok', render: (val: string) => <span className="font-medium text-slate-700">{val}</span> },
    { header: t('customer:tagihan.cols.no'), accessor: 'nomorUnit', render: (val: string) => <span className="font-medium text-slate-700">{val}</span> },
    {
      header: t('customer:tagihan.cols.payment'),
      accessor: 'caraPembayaran',
      render: (val: string) => (
        <span className="text-[11px] font-semibold text-slate-700 whitespace-nowrap">
          {val ? val.replace(/_/g, ' ') : '-'}
        </span>
      ),
    },
    {
      header: t('customer:tagihan.cols.billing'),
      accessor: 'id',
      render: (_: any, row: any) => {
        const unpaid = row.unpaidCount;
        const pending = row.pendingCount;

        // Jika tidak ada yang belum bayar dan tidak ada yang menunggu approve, berarti lunas semua
        if (unpaid === 0 && pending === 0) {
          return (
            <span className="px-2.5 py-1 rounded-md text-[10px] font-bold tracking-wide uppercase bg-green-100 text-green-700 border border-green-200">
              {t('customer:tagihan.status.paid')}
            </span>
          );
        }

        return (
          <div className="flex flex-col gap-1.5 items-start">
            {unpaid > 0 && (
              <span className="px-2 py-0.5 rounded text-[9px] font-bold uppercase bg-red-100 text-red-700 border border-red-200 shadow-sm">
                {t('customer:tagihan.status.unpaidCount', { count: unpaid })}
              </span>
            )}
            {pending > 0 && (
              <span className="px-2 py-0.5 rounded text-[9px] font-bold uppercase bg-yellow-100 text-yellow-700 border border-yellow-200 shadow-sm">
                {t('customer:tagihan.status.pendingCount', { count: pending })}
              </span>
            )}
          </div>
        );
      }
    },
    // KOLOM REMINDER SELANJUTNYA SUDAH DIHAPUS
    {
      header: t('customer:tagihan.cols.actions'),
      accessor: 'id',
      render: (_: any, row: any) => {
        const isActive = activeActionId === row.id;

        return (
          <div className="relative">
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                if (isActive) {
                  setActiveActionId(null);
                } else {
                  const rect = e.currentTarget.getBoundingClientRect();
                  const spaceBelow = window.innerHeight - rect.bottom;
                  const dropUp = spaceBelow < 200;

                  setDropdownPos({
                    top: dropUp ? rect.top : rect.bottom,
                    right: window.innerWidth - rect.right,
                    dropUp,
                  });
                  setActiveActionId(row.id);
                }
              }}
              className={`p-1.5 rounded-lg transition-all cursor-pointer border flex items-center justify-center ${
                isActive
                  ? 'bg-[#14332D] text-white border-[#14332D] shadow-md shadow-[#14332D]/20'
                  : 'bg-slate-50 text-slate-600 border-slate-200 hover:bg-blue-50 hover:text-blue-600 hover:border-blue-200 shadow-sm'
              }`}
              title={t('customer:tagihan.actions.options')}
            >
              <MoreVertical size={16} />
            </button>

            {isActive && (
              <>
                <div
                  className="fixed inset-0 z-[90]"
                  onClick={(e) => {
                    e.stopPropagation();
                    setActiveActionId(null);
                  }}
                />
                <div
                  className="fixed w-52 bg-[#14332D] rounded-xl shadow-xl shadow-[#14332D]/40 border border-[#14332D] py-1.5 z-[100] animate-in fade-in zoom-in-95 duration-200 overflow-hidden"
                  style={{
                    top: dropdownPos.dropUp ? 'auto' : `${dropdownPos.top + 8}px`,
                    bottom: dropdownPos.dropUp
                      ? `${window.innerHeight - dropdownPos.top + 8}px`
                      : 'auto',
                    right: `${dropdownPos.right}px`,
                  }}
                >
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      setActiveActionId(null);
                      setSelectedDetailRow(row);
                    }}
                    className="w-full flex items-center gap-2.5 px-3 py-2.5 text-xs font-bold text-white hover:bg-[#1D473F] transition-colors cursor-pointer"
                  >
                    <Eye size={14} /> {t('customer:tagihan.actions.detail')}
                  </button>

                  {row.namaCustomer && (
                    <>
                      <div className="h-px bg-white/15 mx-2 my-0.5" />
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          setActiveActionId(null);
                          goToTransaksiTab({
                            tab: 'penjualan',
                            customerNama: row.namaCustomer,
                            pathname,
                            navigate,
                            setSearchParams,
                          });
                        }}
                        className="w-full flex items-center gap-2.5 px-3 py-2.5 text-xs font-bold text-white hover:bg-[#1D473F] transition-colors cursor-pointer"
                      >
                        <ShoppingCart size={14} /> {t('customer:tagihan.actions.penjualan')}
                      </button>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          setActiveActionId(null);
                          goToTransaksiTab({
                            tab: 'laporan',
                            customerNama: row.namaCustomer,
                            pathname,
                            navigate,
                            setSearchParams,
                          });
                        }}
                        className="w-full flex items-center gap-2.5 px-3 py-2.5 text-xs font-bold text-white hover:bg-[#1D473F] transition-colors cursor-pointer"
                      >
                        <TrendingUp size={14} /> {t('customer:tagihan.actions.pemasukan')}
                      </button>
                    </>
                  )}
                </div>
              </>
            )}
          </div>
        );
      },
    },
  ];

  const filteredPenjualanList = useMemo(() => {
    if (!formData.customerId) return [];
    return penjualanList.filter((p: any) => Number(p.customerId) === Number(formData.customerId));
  }, [formData.customerId, penjualanList]);

  const detailPenjualanData = useMemo(() => {
    if (!selectedDetailRow) return null;

    const targetPenjualanId = selectedDetailRow.penjualanId || selectedDetailRow.cicilan?.[0]?.penjualanId;
    const found = penjualanFullList.find((p: any) => Number(p.dbId) === Number(targetPenjualanId));

    return found || null;
  }, [selectedDetailRow, penjualanFullList]);

  const openModal = (item?: TagihanData, parentGroup?: any) => {
    if (item) {
      const tujuan = effectiveTagihanTujuan(item);
      setInitialTujuan(tujuan);
      setFormData({
        id: item.id,
        customerId: item.customerId,
        customerLabel: item.namaCustomer,
        penjualanId: item.penjualanId,
        kavlingLabel: `${item.perumahan} - Blok ${item.blok}-${item.nomorUnit}`,
        tujuan,
        pembayaran: item.pembayaran,
        nominal: Math.round(Number(item.nominal)),
        jatuhTempo: formatDateForInput(item.jatuhTempo ? String(item.jatuhTempo) : ''),
        status: item.status,
        fileBukti: '',
        reminderBerikutnya: formatDateForInput(item.reminderBerikutnya ? String(item.reminderBerikutnya) : ''),
      });
      setExistingBuktiUrls(getTagihanFileBuktiList(item));
      setIsEditing(true);
      setIsAutoFilled(true);
    } else if (parentGroup) {
      setInitialTujuan(null);
      const parentPenjualanRow = penjualanFullList.find(
        (p: any) => Number(p.dbId) === Number(parentGroup.penjualanId),
      );
      const parentTargetPenjualan = penjualanList.find(
        (p: any) => String(p.id) === String(parentGroup.penjualanId),
      );
      const parentCaraPembayaran =
        parentTargetPenjualan?.pembiayaan ??
        parentPenjualanRow?.caraPembayaran ??
        parentGroup.caraPembayaran ??
        '';
      const defaultTujuan: TagihanTujuan = isKprTanpaDpDibayar(
        parentCaraPembayaran,
        parentPenjualanRow?.dpDibayar,
      )
        ? 'HARGA_JUAL'
        : 'DP';
      setFormData({
        ...initialFormState,
        customerId: parentGroup.customerId,
        customerLabel: parentGroup.namaCustomer,
        penjualanId: parentGroup.penjualanId,
        kavlingLabel: parentGroup.kavling,
        tujuan: defaultTujuan,
      });
      setExistingBuktiUrls([]);
      setIsEditing(false);
      setIsAutoFilled(true);
    } else {
      setInitialTujuan(null);
      setFormData(initialFormState);
      setExistingBuktiUrls([]);
      setIsEditing(false);
      setIsAutoFilled(false);
    }
    setErrors({});
    setIsModalOpen(true);
  };

  const closeModal = () => {
    setIsModalOpen(false);
    setFormData(initialFormState);
    setExistingBuktiUrls([]);
    setInitialTujuan(null);
  };

  const tujuanChanged =
    isEditing &&
    initialTujuan !== null &&
    formData.tujuan !== initialTujuan;

  const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => {
    const { name, value, type } = e.target;
    const parsedValue = type === 'number' ? (value === '' ? '' : Number(value)) : value;
    setFormData((prev) => ({ ...prev, [name]: parsedValue }));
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
    if (errors[name]) {
      setErrors((prev) => {
        const newErrors = { ...prev };
        delete newErrors[name];
        return newErrors;
      });
    }
  };

  const saveSignature = async () => {
    if (sigCanvas.current?.isEmpty()) {
      toast.warning(t('customer:tagihan.validation.signatureRequired'));
      return;
    }
    if (!ttdData.nama.trim()) {
      toast.warning(t('customer:tagihan.validation.signerNameRequired'));
      return;
    }
    const canvas = sigCanvas.current?.getCanvas();
    if (!canvas) return;
    const signatureBase64 = canvas.toDataURL('image/png');

    try {
      await uploadSignatureMutation.mutateAsync({
        noTagihanId: Number(printData.id),
        signatureBase64,
        nama: ttdData.nama,
        peran: ttdData.sebagai,
        tanggal: ttdData.tanggal,
      });

      toast.success(t('customer:tagihan.messages.signatureSaved'));

      setPrintData((prev: any) => ({
        ...prev,
        ttdData: {
          ...prev.ttdData,
          [ttdData.sebagai]: { nama: ttdData.nama, tanggal: ttdData.tanggal, url: signatureBase64 }
        }
      }));
      setIsTtdModalOpen(false);
    } catch (error) {
      const { message } = handleApiError(error);
      toast.error(message || t('errors.unexpected'));
    }
  };
  const handleApproveBukti = async (id: number, isApproved: boolean, tanpaBukti = false) => {
    const confirmMsg = isApproved
      ? tanpaBukti
        ? t('customer:tagihan.messages.confirmApproveNoProof')
        : t('customer:tagihan.messages.confirmApprove')
      : t('customer:tagihan.messages.confirmReject');

    const ok = await confirm({
      title: isApproved ? t('actions.approve') : t('actions.reject'),
      message: confirmMsg,
      variant: isApproved ? 'default' : 'danger',
    });
    if (!ok) return;

    try {
      await approveMutation.mutateAsync({ id, isApproved });
      toast.success(
        isApproved
          ? t('customer:tagihan.messages.approvedSuccess')
          : t('customer:tagihan.messages.rejectedSuccess'),
      );
    } catch (error) {
      const { message } = handleApiError(error);
      toast.error(message || t('errors.unexpected'));
    }
  };

  const handleShareWA = () => {
    if (!printData) return;

    const targetCustomer = customers.find(c => c.id === printData.customerId);
    const phone = (printData.noTelepon || targetCustomer?.noHp || '').replace(/[^0-9]/g, '');

    if (!phone) {
      toast.warning(t('customer:tagihan.validation.phoneNotFound'));
      return;
    }
    const waPhone = phone.startsWith('0') ? '62' + phone.slice(1) : phone;

    let docId = printData.noTagihan;
    if (printType === 'kwitansi' && docId.startsWith('INV-')) {
      docId = docId.replace('INV-', 'KWT-');
    }
    const documentLink = `${window.location.origin}/verify/${docId}`;

    let rekeningText = '';
    let rekening: any = printData.rekeningTujuan;
    if (!rekening && printData.rekeningTujuanId) {
      const b = bankList.find((x: any) => x.id === Number(printData.rekeningTujuanId));
      if (b) rekening = { namaBank: b.namaBank, noRekening: b.noRekening, atasNama: b.atasNama };
    }

    if (rekening) {
      rekeningText = t('customer:tagihan.wa.rekeningHeader', {
        namaBank: rekening.namaBank,
        noRekening: rekening.noRekening,
        atasNama: rekening.atasNama,
      });
    }

    const statusTagihan = printData.status === 'LUNAS'
      ? t('customer:tagihan.wa.paidThanks')
      : t('customer:tagihan.wa.unpaidAmount', {
          amount: formatRupiah(printData.nominalCetak || 0),
          rekeningText,
        });

    const perumahanNama = selectedPerumahan?.nama || 'LokaKavling';
    let message = t('customer:tagihan.wa.body', {
      nama: printData.namaCustomer,
      perumahan: perumahanNama,
      title: printTitle,
      pembayaran: printData.pembayaran,
      kavlingPerumahan: printData.perumahan,
      blok: printData.blok,
      nomorUnit: printData.nomorUnit,
      statusTagihan,
    });

    message += t('customer:tagihan.wa.downloadLink', { link: documentLink });

    if (printData.status !== 'LUNAS') {
      message += t('customer:tagihan.wa.attachProof');
    }

    message += t('customer:tagihan.wa.closing', { perumahan: perumahanNama });

    window.open(`https://wa.me/${waPhone}?text=${encodeURIComponent(message)}`, '_blank');
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const selected = e.target.files ? Array.from(e.target.files) : [];
    if (selected.length) {
      setFormData((prev) => {
        const existing = Array.isArray(prev.fileBukti)
          ? prev.fileBukti
          : prev.fileBukti instanceof File
            ? [prev.fileBukti]
            : [];
        const merged = [...existing, ...selected];
        return {
          ...prev,
          fileBukti: merged.length === 1 ? merged[0]! : merged,
        };
      });
    }
    e.target.value = '';
  };

  const handleRemovePendingFile = (index: number) => {
    setFormData((prev) => {
      const files = Array.isArray(prev.fileBukti)
        ? prev.fileBukti
        : prev.fileBukti instanceof File
          ? [prev.fileBukti]
          : [];
      const next = files.filter((_, i) => i !== index);
      return {
        ...prev,
        fileBukti: next.length === 0 ? '' : next.length === 1 ? next[0]! : next,
      };
    });
  };

  const handleRemoveExistingBukti = async (buktiUrl: string) => {
    if (!formData.id) return;
    const ok = await confirm({
      title: t('confirm.deleteTitle'),
      message: t('customer:tagihan.messages.deleteProofConfirm'),
      variant: 'danger',
    });
    if (!ok) return;
    try {
      await removeBuktiMutation.mutateAsync({
        id: Number(formData.id),
        buktiUrl,
      });
      setExistingBuktiUrls((prev) => prev.filter((url) => url !== buktiUrl));
    } catch (error: unknown) {
      const { message } = handleApiError(error);
      toast.error(message || t('errors.unexpected'));
    }
  };

  const handleQuickUploadBukti = async (
    tagihanId: number,
    e: React.ChangeEvent<HTMLInputElement>,
  ) => {
    const selected = e.target.files ? Array.from(e.target.files) : [];
    if (!selected.length) return;
    try {
      await uploadBuktiMutation.mutateAsync({ id: tagihanId, files: selected });
      toast.success(
        selected.length > 1
          ? t('customer:tagihan.messages.uploadMultiSuccess', { count: selected.length })
          : t('customer:tagihan.messages.uploadSingleSuccess'),
      );
    } catch (error: unknown) {
      const { message } = handleApiError(error);
      toast.error(message || t('errors.unexpected'));
    } finally {
      e.target.value = '';
    }
  };

  const validateForm = () => {
    const newErrors: Record<string, string> = {};
    if (!formData.customerId) newErrors.customerId = t('customer:tagihan.validation.customerRequired');
    if (!formData.penjualanId) newErrors.penjualanId = t('customer:tagihan.validation.kavlingRequired');
    if (!formData.pembayaran.trim()) newErrors.pembayaran = t('customer:tagihan.validation.descRequired');
    if (!formData.nominal || Number(formData.nominal) <= 0) newErrors.nominal = t('customer:tagihan.validation.nominalPositive');
    if (!formData.jatuhTempo) newErrors.jatuhTempo = t('customer:tagihan.validation.dueDateRequired');
    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!validateForm()) return;

    if (tujuanChanged) {
      const statusNote =
        formData.status === 'LUNAS'
          ? t('customer:tagihan.messages.tujuanChangeLunasNote')
          : '';
      const confirmed = await confirm({
        title: t('confirm.defaultTitle'),
        message: t('customer:tagihan.messages.tujuanChangeConfirm', {
          from: tagihanTujuanShortLabel[initialTujuan!],
          to: tagihanTujuanShortLabel[formData.tujuan],
          note: statusNote,
        }),
      });
      if (!confirmed) return;
    }

    try {
      let currentTagihanId = formData.id;
      if (isEditing && formData.id) {
        await updateMutation.mutateAsync({
          id: Number(formData.id),
          data: {
            pembayaran: formData.pembayaran,
            ...(tujuanChanged ? { tujuan: formData.tujuan } : {}),
            nominal: Math.round(Number(formData.nominal)),
            jatuhTempo: formData.jatuhTempo,
            status: formData.status as any,
            reminderBerikutnya: formData.reminderBerikutnya || undefined,
          }
        });
      } else {
        const result = await createMutation.mutateAsync({
          customerId: Number(formData.customerId),
          penjualanId: Number(formData.penjualanId),
          pembayaran: formData.pembayaran,
          tujuan: formData.tujuan,
          nominal: Math.round(Number(formData.nominal)),
          jatuhTempo: formData.jatuhTempo,
          reminderBerikutnya: formData.reminderBerikutnya || undefined,
        });
        currentTagihanId = result.id;
      }
      const pendingFiles = Array.isArray(formData.fileBukti)
        ? formData.fileBukti
        : formData.fileBukti instanceof File
          ? [formData.fileBukti]
          : [];
      if (pendingFiles.length && currentTagihanId) {
        await uploadBuktiMutation.mutateAsync({
          id: Number(currentTagihanId),
          files: pendingFiles,
        });
      }
      closeModal();
    } catch (error: any) {
      const { message, errors: backendErrors } = handleApiError(error);

      if (backendErrors && Array.isArray(backendErrors)) {
        const fieldErrors: Record<string, string> = {};
        backendErrors.forEach((err: { field: string; message: string }) => {
          fieldErrors[err.field] = err.message;
        });
        setErrors(fieldErrors);
      } else {
        toast.error(message || t('errors.unexpected'));
      }
    }
  };

  const handleDelete = async (item: TagihanData) => {
    const ok = await confirm({
      title: t('confirm.deleteTitle'),
      message: t('customer:tagihan.messages.deleteBillConfirm', { pembayaran: item.pembayaran, nama: item.namaCustomer }),
      variant: 'danger',
    });
    if (ok) {
      try {
        await deleteMutation.mutateAsync(item.id);
      } catch (error) {
        const { message } = handleApiError(error);
        toast.error(message || t('errors.unexpected'));
      }
    }
  };

  const expandedRowRender = (row: any) => {
    const targetPenjualan = penjualanList.find((p: any) => String(p.id) === String(row.penjualanId));
    const penjualanRow = penjualanFullList.find((p: any) => Number(p.dbId) === Number(row.penjualanId));
    const cicilanRows: TagihanData[] = row.cicilan || [];

    const sumLunas = (pred: (t: TagihanData) => boolean) =>
      cicilanRows
        .filter((t) => t.status === 'LUNAS' && pred(t))
        .reduce((acc, t) => acc + Number(t.nominal), 0);

    const caraPembayaran =
      targetPenjualan?.pembiayaan ??
      penjualanRow?.caraPembayaran ??
      row.caraPembayaran ??
      '';
    const kprTanpaDpDibayar = isKprTanpaDpDibayar(caraPembayaran, penjualanRow?.dpDibayar);

    const hargaJual = Number(penjualanRow?.hargaJual ?? targetPenjualan?.totalHargaJual ?? 0);
    const targetBooking = Number(penjualanRow?.bookingFee ?? 0);
    const targetDp = Number(penjualanRow?.dp ?? 0);
    const showDpTagihan = !kprTanpaDpDibayar && targetDp > 0;
    const targetPokok = Math.max(0, hargaJual - targetDp - targetBooking);

    const paidDp = sumLunas((t) => effectiveTagihanTujuan(t) === 'DP');
    const paidPokok = sumLunas((t) => effectiveTagihanTujuan(t) === 'HARGA_JUAL');
    const paidBooking = sumLunas((t) => effectiveTagihanTujuan(t) === 'BOOKING_FEE');

    const sisaDp = Math.max(0, targetDp - paidDp);
    const sisaPokok = Math.max(0, targetPokok - paidPokok);
    const dpLunas = targetDp > 0 && sisaDp === 0;
    const cicilanLunas = targetPokok > 0 && sisaPokok === 0;

    const piutangCicilan = hargaJual;
    const totalTerbayar = sumLunas(() => true);
    const bookingBelumDicatat = Math.max(0, targetBooking - paidBooking);
    const sisaBelumDibayar = Math.max(0, hargaJual - totalTerbayar - bookingBelumDicatat);

    const rekeningTujuanId = targetPenjualan?.rekeningTujuanId;


    return (
      <div className="p-4 md:p-6 bg-slate-50 border-t border-slate-200 shadow-inner">
        <div className="flex flex-col md:flex-row justify-between items-start md:items-center mb-4 gap-4">
          <div className="flex flex-col gap-2 bg-white p-2.5 rounded-xl border border-slate-200 shadow-sm w-full md:flex-1">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
              {hargaJual > 0 && (
                <div className="px-3 py-2 border border-slate-200 rounded-lg bg-slate-50/90">
                  <p className="text-[9px] text-slate-600 uppercase tracking-widest font-bold mb-0.5">{t('customer:tagihan.expanded.sellingPrice')}</p>
                  <p className="text-sm font-black text-slate-950">{formatRupiah(hargaJual)}</p>
                </div>
              )}
              {showDpTagihan && (
                <div className={`px-3 py-2 border rounded-lg ${dpLunas ? 'border-green-200 bg-green-50/90' : 'border-teal-100 bg-teal-50/90'}`}>
                  <div className="flex items-center justify-between gap-1 mb-0.5">
                    <p className={`text-[9px] uppercase tracking-widest font-bold ${dpLunas ? 'text-green-700' : 'text-teal-700'}`}>{t('customer:tagihan.expanded.dp')}</p>
                    {dpLunas && (
                      <span className="px-1.5 py-0.5 rounded text-[8px] font-bold uppercase bg-green-100 text-green-700 border border-green-200">
                        {t('customer:tagihan.expanded.paid')}
                      </span>
                    )}
                  </div>
                  <p className={`text-sm font-black ${dpLunas ? 'text-green-950' : 'text-teal-950'}`}>{formatRupiah(targetDp)}</p>
                </div>
              )}
              {targetPokok > 0 && (
                <div className={`px-3 py-2 border rounded-lg ${cicilanLunas ? 'border-green-200 bg-green-50/90' : 'border-blue-100 bg-blue-50/90'}`}>
                  <div className="flex items-center justify-between gap-1 mb-0.5">
                    <p className={`text-[9px] uppercase tracking-widest font-bold ${cicilanLunas ? 'text-green-700' : 'text-blue-700'}`}>{t('customer:tagihan.expanded.installment')}</p>
                    {cicilanLunas && (
                      <span className="px-1.5 py-0.5 rounded text-[8px] font-bold uppercase bg-green-100 text-green-700 border border-green-200">
                        {t('customer:tagihan.expanded.paid')}
                      </span>
                    )}
                  </div>
                  <p className={`text-sm font-black ${cicilanLunas ? 'text-green-950' : 'text-blue-950'}`}>{formatRupiah(targetPokok)}</p>
                </div>
              )}
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2">
              {(showDpTagihan && paidDp > 0 && !dpLunas) && (
                <div className="px-3 py-2 border border-teal-100 rounded-lg bg-teal-50/90">
                  <p className="text-[9px] text-teal-700 uppercase tracking-widest font-bold mb-0.5">{t('customer:tagihan.expanded.dpPaid')}</p>
                  <p className="text-sm font-black text-teal-950">{formatRupiah(paidDp)}</p>
                </div>
              )}
              {(showDpTagihan && !dpLunas) && (
                <div className={`px-3 py-2 border rounded-lg ${dpLunas ? 'border-green-200 bg-green-50/90' : 'border-emerald-100 bg-emerald-50/90'}`}>
                  <p className={`text-[9px] uppercase tracking-widest font-bold mb-0.5 ${dpLunas ? 'text-green-700' : 'text-emerald-700'}`}>{t('customer:tagihan.expanded.dpRemaining')}</p>
                  
                    <p className="text-sm font-black text-emerald-950">{formatRupiah(sisaDp)}</p>
                </div>
              )}
              {(targetPokok > 0 && paidPokok > 0 && !cicilanLunas) && (
                <div className="px-3 py-2 border border-orange-100 rounded-lg bg-orange-50/90">
                  <p className="text-[9px] text-orange-800 uppercase tracking-widest font-bold mb-0.5">{t('customer:tagihan.expanded.installmentPaid')}</p>
                  <p className="text-sm font-black text-orange-950">{formatRupiah(paidPokok)}</p>
                </div>
              )}
              {(targetPokok > 0 && !cicilanLunas) && (
                <div className={`px-3 py-2 border rounded-lg ${cicilanLunas ? 'border-green-200 bg-green-50/90' : 'border-amber-100 bg-amber-50/90'}`}>
                  <p className={`text-[9px] uppercase tracking-widest font-bold mb-0.5 ${cicilanLunas ? 'text-green-700' : 'text-amber-800'}`}>{t('customer:tagihan.expanded.installmentRemaining')}</p>
                  {cicilanLunas ? (
                    <span className="inline-flex px-2 py-0.5 rounded-md text-[10px] font-bold uppercase tracking-wide bg-green-100 text-green-700 border border-green-200">
                      {t('customer:tagihan.expanded.paid')}
                    </span>
                  ) : (
                    <p className="text-sm font-black text-amber-950">{formatRupiah(sisaPokok)}</p>
                  )}
                </div>
              )}
            </div>
            {targetBooking <= 0 && !showDpTagihan && targetPokok <= 0 && !kprTanpaDpDibayar && (
              <p className="text-xs text-slate-500 px-2 py-1">{t('customer:tagihan.expanded.summaryNeedData')}</p>
            )}
          </div>

          <button
            onClick={() => openModal(undefined, row)}
            className="flex items-center justify-center gap-1 px-3 py-2 bg-[#14332D] text-white text-xs font-bold rounded-lg hover:bg-[#1D473F] transition cursor-pointer shadow-sm w-full md:w-auto"
          >
            +
          </button>
        </div>

        <div className="overflow-x-auto custom-scrollbar border border-slate-200 rounded-xl bg-white shadow-sm">
          <table className="w-full text-left text-sm border-collapse min-w-[820px]">
            <thead>
              <tr className="bg-slate-100/50 border-b border-slate-200 text-slate-500 uppercase tracking-widest text-[10px]">
                <th className="p-3 font-bold">{t('customer:tagihan.expanded.colDesc')}</th>
                <th className="p-3 font-bold w-28">{t('customer:tagihan.expanded.colPurpose')}</th>
                <th className="p-3 font-bold">{t('customer:tagihan.expanded.colDueDate')}</th>
                <th className="p-3 font-bold text-right">{t('customer:tagihan.expanded.colAmount')}</th>
                <th className="p-3 font-bold text-center">{t('customer:tagihan.expanded.colStatus')}</th>
                <th className="p-3 font-bold text-center">{t('customer:tagihan.expanded.colProof')}</th>
                <th className="p-3 font-bold text-center w-36">{t('customer:tagihan.expanded.colActions')}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {row.cicilan
                .sort((a: TagihanData, b: TagihanData) => new Date(a.jatuhTempo).getTime() - new Date(b.jatuhTempo).getTime())
                .map((c: TagihanData) => (
                  <tr key={c.id} className="hover:bg-blue-50/30 transition-colors group">

                    <td className="p-3 font-bold text-slate-800 text-xs">{c.pembayaran}</td>
                    <td className="p-3 align-top">
                      <span
                        className="inline-flex px-2 py-0.5 rounded-md text-[9px] font-bold uppercase tracking-wide bg-blue-50 text-blue-800 border border-blue-100"
                        title={t('customer:tagihan.expanded.purposeTooltip')}
                      >
                        {tagihanTujuanShortLabel[effectiveTagihanTujuan(c)]}
                      </span>
                    </td>
                    <td className="p-3 text-slate-600 text-xs font-medium">
                      <input
                        type="date"
                        defaultValue={c.jatuhTempo.toString().split('T')[0]}
                        onBlur={(e) => {
                          if (e.target.value && e.target.value !== c.jatuhTempo.toString().split('T')[0]) {
                            updateMutation.mutate({ id: c.id, data: { jatuhTempo: e.target.value } });
                          }
                        }}
                        className="px-2 py-1 border border-slate-200 rounded-md text-xs outline-none focus:border-[#14332D] bg-transparent transition-all"
                        disabled={updateMutation.isPending}
                        title={t('customer:tagihan.expanded.editDueDateTooltip')}
                      />
                    </td>
                    <td className="p-3 text-slate-900 font-bold text-right tabular-nums text-xs">
                      {formatRupiah(c.nominal)}
                    </td>
                    <td className="p-3 text-center">
                      <span className={`px-2 py-1 rounded-md text-[9px] font-bold uppercase tracking-wider ${c.status === 'LUNAS' ? 'bg-green-100 text-green-700' : 'bg-orange-100 text-orange-700'}`}>
                        {c.status.replace('_', ' ')}
                      </span>
                    </td>
                    <td className="p-3 text-center">
                      {(() => {
                        const buktiList = getTagihanFileBuktiList(c);
                        if (buktiList.length === 0) {
                          return <span className="text-[10px] text-slate-400 italic">-</span>;
                        }
                        return (
                          <div className="flex items-center justify-center gap-1 flex-wrap">
                            {buktiList.slice(0, 2).map((url, index) => (
                              <BuktiFileThumbnail
                                key={`${c.id}-bukti-${index}`}
                                url={url}
                                onClick={() => setPreviewImage(url)}
                                className="w-8 h-6"
                              />
                            ))}
                            {buktiList.length > 2 && (
                              <span className="text-[9px] font-bold text-slate-500">
                                +{buktiList.length - 2}
                              </span>
                            )}
                          </div>
                        );
                      })()}
                    </td>
                    <td className="p-3">
                      <div className="flex items-center justify-center gap-1.5">

                        {/* 👇 1. JIKA STATUS MENUNGGU KONFIRMASI (Tampilkan Tombol Approve) 👇 */}
                        {c.status === 'MENUNGGU_KONFIRMASI' ? (
                          <>
                            {canApprovePayment ? (
                              <>
                                <button
                                  onClick={() => handleApproveBukti(c.id, true)}
                                  className="flex items-center gap-1 px-2 py-1.5 bg-green-600 text-white text-[10px] font-bold rounded hover:bg-green-700 transition shadow-sm cursor-pointer"
                                  title={isSuperAdmin ? t('customer:tagihan.actions.approvePayment') : t('customer:tagihan.actions.approveProof')}
                                >
                                  <Check size={12} />
                                </button>
                                <button
                                  onClick={() => handleApproveBukti(c.id, false)}
                                  className="flex items-center gap-1 px-2 py-1.5 bg-red-600 text-white text-[10px] font-bold rounded hover:bg-red-700 transition shadow-sm cursor-pointer"
                                  title={t('customer:tagihan.actions.rejectProof')}
                                >
                                  <X size={12} /> {t('customer:tagihan.actions.rejectBtn')}
                                </button>
                              </>
                            ) : (
                              <span className="text-[10px] text-yellow-600 font-medium italic bg-yellow-50 px-2 py-1 rounded">
                                {t('customer:tagihan.actions.waitingFinance')}
                              </span>
                            )}
                            <label
                              className={`p-1.5 bg-[#14332D] text-white rounded-md hover:bg-[#1D473F] transition shadow-sm cursor-pointer inline-flex ${uploadBuktiMutation.isPending ? 'opacity-50 pointer-events-none' : ''}`}
                              title={t('customer:tagihan.actions.addProof')}
                            >
                              <UploadCloud size={14} />
                              <input
                                type="file"
                                className="hidden"
                                multiple
                                accept="image/*,application/pdf"
                                onChange={(e) => handleQuickUploadBukti(c.id, e)}
                                disabled={uploadBuktiMutation.isPending}
                              />
                            </label>
                          </>
                        ) : (
                          /* 👇 2. JIKA LUNAS ATAU BELUM BAYAR 👇 */
                          <>
                            {c.status === 'LUNAS' ? (
                              <>
                                <button
                                  onClick={() => {
                                    setPrintType('kwitansi');
                                    setPrintTitle(`${c.pembayaran}`);
                                    setPrintData({
                                      ...c,
                                      nominalCetak: c.nominal,
                                      hargaJual: piutangCicilan,
                                      sisaBelumDibayar: sisaBelumDibayar,
                                      rekeningTujuanId: rekeningTujuanId,
                                      tipe: targetPenjualan?.tipe,
                                      caraPembayaran: targetPenjualan?.pembiayaan,
                                      bank: targetPenjualan?.bank,
                                      agent: targetPenjualan?.agent || '-',
                                      pembuat: targetPenjualan?.createdBy || 'Admin',
                                      luasTanah: targetPenjualan?.luasTanah,
                                      luasBangunan: targetPenjualan?.luasBangunan
                                    });
                                  }}
                                  className="p-1.5 bg-slate-900 text-white rounded-md hover:bg-slate-800 transition shadow-sm cursor-pointer"
                                  title={t('customer:tagihan.actions.printReceipt')}
                                >
                                  <Printer size={14} />
                                </button>
                                <label
                                  className={`p-1.5 bg-[#14332D] text-white rounded-md hover:bg-[#1D473F] transition shadow-sm cursor-pointer inline-flex ${uploadBuktiMutation.isPending ? 'opacity-50 pointer-events-none' : ''}`}
                                  title={t('customer:tagihan.actions.addProof')}
                                >
                                  <UploadCloud size={14} />
                                  <input
                                    type="file"
                                    className="hidden"
                                    multiple
                                    accept="image/*,application/pdf"
                                    onChange={(e) => handleQuickUploadBukti(c.id, e)}
                                    disabled={uploadBuktiMutation.isPending}
                                  />
                                </label>
                              </>
                            ) : (
                              <>
                                {canApprovePayment &&
                                  effectiveTagihanTujuan(c) === 'BOOKING_FEE' && (
                                    <button
                                      onClick={() => handleApproveBukti(c.id, true, true)}
                                      className="flex items-center gap-1 px-2 py-1.5 bg-green-600 text-white text-[10px] font-bold rounded hover:bg-green-700 transition shadow-sm cursor-pointer"
                                      title={t('customer:tagihan.actions.payBfNoProof')}
                                    >
                                      <Check size={12} /> {t('customer:tagihan.actions.payBfBtn')}
                                    </button>
                                  )}
                                  {isSuperAdmin &&
                                    effectiveTagihanTujuan(c) !== 'BOOKING_FEE' && (
                                    <button
                                      onClick={() => handleApproveBukti(c.id, true, true)}
                                      className="flex items-center gap-1 px-2 py-1.5 bg-green-600 text-white text-[10px] font-bold rounded hover:bg-green-700 transition shadow-sm cursor-pointer"
                                      title={t('customer:tagihan.actions.approveNoProof')}
                                    >
                                      <Check size={12} /> {t('customer:tagihan.actions.approveBtn')}
                                    </button>
                                  )}
                                  <button
                                    onClick={() => {
                                      setPrintType('invoice');
                                      setPrintTitle(`${c.pembayaran}`);
                                      setPrintData({
                                        ...c,
                                        nominalCetak: c.nominal,
                                        hargaJual: piutangCicilan,
                                        sisaBelumDibayar: sisaBelumDibayar,
                                        rekeningTujuanId: rekeningTujuanId,
                                        tipe: targetPenjualan?.tipe,
                                        caraPembayaran: targetPenjualan?.pembiayaan,
                                        bank: targetPenjualan?.bank,
                                        agent: targetPenjualan?.agent || '-',
                                        pembuat: targetPenjualan?.createdBy || 'Admin',
                                        luasTanah: targetPenjualan?.luasTanah,
                                        luasBangunan: targetPenjualan?.luasBangunan
                                      });
                                    }}
                                    className="p-1.5 bg-white border border-slate-300 text-slate-700 rounded-md hover:bg-slate-50 transition cursor-pointer shadow-sm"
                                    title={t('customer:tagihan.actions.printInvoice')}
                                  >
                                    <FileText size={14} />
                                  </button>
                                  <button
                                    onClick={() => openModal(c)}
                                    className="p-1.5 bg-[#14332D] text-white rounded-md hover:bg-[#1D473F] transition shadow-sm cursor-pointer"
                                    title={t('customer:tagihan.actions.uploadProof')}
                                  >
                                    <UploadCloud size={14} />
                                  </button>
                                </>
                              )}
                            </>
                          )}

                          <div className="w-px h-4 bg-slate-200 mx-0.5"></div>

                          {/* AKSI: EDIT & HAPUS */}
                          <button
                            onClick={() => openModal(c)}
                            className="p-1.5 text-slate-400 hover:text-blue-600 hover:bg-blue-50 rounded-md transition cursor-pointer"
                            title={t('customer:tagihan.actions.editBill')}
                          >
                            <Edit2 size={14} />
                          </button>
                          <button
                            onClick={() => handleDelete(c)}
                            className="p-1.5 text-slate-400 hover:text-red-600 hover:bg-red-50 rounded-md transition cursor-pointer"
                            title={t('customer:tagihan.actions.deleteBill')}
                          >
                          <Trash2 size={14} />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
            </tbody>
          </table>
        </div>
      </div>
    );
  };

  const handlePrintPDF = async () => {
    const element = document.getElementById('print-area');
    if (!element) return;

    const PDF_CAPTURE_WIDTH = 800;
    const originalWidth = element.style.width;
    const originalMaxWidth = element.style.maxWidth;

    const parentOverrides: { el: HTMLElement; overflow: string; maxHeight: string }[] = [];
    let parent = element.parentElement;
    while (parent) {
      parentOverrides.push({
        el: parent,
        overflow: parent.style.overflow,
        maxHeight: parent.style.maxHeight,
      });
      parent.style.overflow = 'visible';
      parent.style.maxHeight = 'none';
      parent = parent.parentElement;
    }

    try {
      element.style.width = `${PDF_CAPTURE_WIDTH}px`;
      element.style.maxWidth = `${PDF_CAPTURE_WIDTH}px`;

      await new Promise(resolve => setTimeout(resolve, 300));

      const scrollWidth = element.scrollWidth;
      const scrollHeight = element.scrollHeight;

      const dataUrl = await htmlToImage.toPng(element, {
        quality: 1.0,
        pixelRatio: 2,
        backgroundColor: '#ffffff',
        width: scrollWidth,
        height: scrollHeight,
        style: {
          transform: 'scale(1)',
          transformOrigin: 'top left',
        },
      });

      const pdf = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
      const pdfWidth = pdf.internal.pageSize.getWidth();
      const pdfHeight = (scrollHeight * pdfWidth) / scrollWidth;

      pdf.addImage(dataUrl, 'PNG', 0, 0, pdfWidth, pdfHeight);
      const cleanNoDoc = (printData?.noTagihan || printData?.id || '').toString().replace(/INV-BF-|INV-DP-|KWT-BF-|KWT-DP-/g, '');
      const fileName = `${printTitle.replace(/\s+/g, '_')}_${cleanNoDoc}.pdf`;
      pdf.save(fileName);
    } catch (error) {
      console.error('Gagal membuat PDF:', error);
      toast.error(t('customer:tagihan.messages.pdfError'));
    } finally {
      element.style.width = originalWidth;
      element.style.maxWidth = originalMaxWidth;
      parentOverrides.forEach(({ el, overflow, maxHeight }) => {
        el.style.overflow = overflow;
        el.style.maxHeight = maxHeight;
      });
    }
  };

  const customerOptions = [
    { value: '', label: t('customer:tagihan.selectCustomerPlaceholder') },
    ...customers.map(c => ({ value: Number(c.id), label: `${c.nama} (NIK: ${c.nikKtp})` }))
  ];

  if (formData.customerId && !customerOptions.some(opt => opt.value === Number(formData.customerId))) {
    customerOptions.push({
      value: Number(formData.customerId),
      label: formData.customerLabel || t('customer:tagihan.selectedCustomerFallback')
    });
  }

  const kavlingOptions = [
    { value: '', label: t('customer:tagihan.selectKavlingPlaceholder') },
    ...filteredPenjualanList.map((p: any) => ({
      value: Number(p.id),
      label: `${p.perumahan} - Blok ${p.blok}-${p.unit} (Rp ${(p.totalHargaJual / 1000000).toFixed(0)} Jt)`
    }))
  ];

  if (formData.penjualanId && !kavlingOptions.some(opt => opt.value === Number(formData.penjualanId))) {
    kavlingOptions.push({
      value: Number(formData.penjualanId),
      label: formData.kavlingLabel || t('customer:tagihan.selectedKavlingFallback')
    });
  }

  const tagihanSummary = useMemo(() => summarizeTagihans(tagihans), [tagihans]);

  if (isLoadingTagihan || isLoadingCustomer || isLoadingPenjualan) return <PageLoader />;

  return (
    <div className="space-y-6">
      <PageSummaryCard
        title={t('customer:tagihan.summary.title')}
        subtitle={t('customer:tagihan.summary.subtitle')}
        items={[
          {
            value: tagihanSummary.total,
            label: t('customer:tagihan.summary.total'),
            icon: Wallet,
          },
          {
            value: tagihanSummary.belumBayar,
            label: t('customer:tagihan.summary.unpaid'),
            icon: AlertCircle,
            iconBgClassName: 'bg-red-50',
            iconClassName: 'text-red-600',
            valueClassName: 'text-red-600',
            borderHoverClassName: 'hover:border-red-300',
          },
          {
            value: tagihanSummary.menungguKonfirmasi,
            label: t('customer:tagihan.summary.pending'),
            icon: Clock,
            iconBgClassName: 'bg-amber-50',
            iconClassName: 'text-amber-600',
            valueClassName: 'text-amber-700',
            borderHoverClassName: 'hover:border-amber-300',
          },
          {
            value: tagihanSummary.lunas,
            label: t('customer:tagihan.summary.paid'),
            icon: CheckCircle2,
            iconBgClassName: 'bg-emerald-50',
            iconClassName: 'text-emerald-600',
            valueClassName: 'text-emerald-700',
            borderHoverClassName: 'hover:border-emerald-300',
          },
        ]}
        
      />

      <DataTable
        title={t('customer:tagihan.tableTitle')}
        columns={columns}
        data={paginatedGroupedData}
        onAdd={() => openModal()}
        expandedRowRender={expandedRowRender}
        serverSide={true}
        toolbarPrefix={tagihanTableToolbar}
        searchTerm={search}
        onSearchChange={handleSearchChange}
        searchPlaceholder={t('customer:tagihan.searchPlaceholder')}
        page={page}
        totalPages={totalGroupPages}
        onPageChange={handlePageChange}
      />

      {/* MODAL KELOLA TAGIHAN */}
      <Modal isOpen={isModalOpen} onClose={closeModal} title={isEditing ? t('customer:tagihan.formModal.editTitle') : t('customer:tagihan.formModal.createTitle')}>
        <form onSubmit={handleSubmit} className="space-y-5">
          <div className="bg-gray-50 p-4 rounded-md border border-gray-100 flex justify-between items-center mb-2">
            <span className="text-sm font-semibold text-gray-800">{t('customer:tagihan.formModal.paymentStatus')}</span>
            <span className={`px-4 py-1.5 rounded-full text-xs font-bold uppercase tracking-widest ${formData.status === 'LUNAS' ? 'bg-green-100 text-green-800 border border-green-200' : 'bg-orange-100 text-orange-800 border border-orange-200'}`}>
              {formData.status.replace('_', ' ')}
            </span>
          </div>
          <div className="bg-white p-4 rounded-md border border-gray-200 shadow-sm">
            <Select
              label={t('customer:tagihan.formModal.selectCustomer')}
              name="customerId"
              value={formData.customerId === '' ? '' : Number(formData.customerId)}
              onChange={handleChange}
              error={errors.customerId}
              disabled={isEditing || isAutoFilled}
              options={customerOptions}
            />
            {formData.customerId && (
              <Select
                label={t('customer:tagihan.formModal.selectKavling')}
                name="penjualanId"
                value={formData.penjualanId === '' ? '' : Number(formData.penjualanId)}
                onChange={handleChange}
                error={errors.penjualanId}
                disabled={isEditing || isAutoFilled}
                options={kavlingOptions}
              />
            )}
          </div>
          <div className="bg-gray-50 p-4 rounded-md border border-gray-100">
            <h4 className="text-sm font-semibold text-gray-800 mb-4 border-b pb-2">{t('customer:tagihan.formModal.detailHeader')}</h4>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <Select
                label={t('customer:tagihan.formModal.purposeLabel')}
                name="tujuan"
                value={formData.tujuan}
                onChange={handleChange}
                error={errors.tujuan}
                options={TAGIHAN_TUJUAN_OPTIONS.map((o) => ({ value: o.value, label: o.label }))}
              />
              <p className="text-[11px] text-slate-500 md:col-span-2 -mt-2 leading-relaxed">
                {t('customer:tagihan.formModal.purposeHintPrefix')} <strong>{t('customer:tagihan.formModal.purposeHintDp')}</strong> {t('customer:tagihan.formModal.purposeHintAnd')}{' '}
                <strong>{t('customer:tagihan.formModal.purposeHintCicilan')}</strong> {t('customer:tagihan.formModal.purposeHintSuffix')}
              </p>
              {tujuanChanged && (
                <div className="md:col-span-2 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-[11px] text-amber-900 leading-relaxed">
                  {t('customer:tagihan.formModal.purposeChangedFrom')} <strong>{tagihanTujuanShortLabel[initialTujuan!]}</strong> {t('customer:tagihan.formModal.purposeChangedTo')}{' '}
                  <strong>{tagihanTujuanShortLabel[formData.tujuan]}</strong>.{' '}
                  {formData.status === 'LUNAS'
                    ? t('customer:tagihan.formModal.purposeChangedLunasNote')
                    : t('customer:tagihan.formModal.purposeChangedPendingNote')}
                </div>
              )}
              <div className="md:col-span-2">
                <Input label={t('customer:tagihan.formModal.descLabel')} name="pembayaran" value={formData.pembayaran} onChange={handleChange} error={errors.pembayaran} placeholder={t('customer:tagihan.formModal.descPlaceholder')} />
              </div>
              <CurrencyInput
                label={t('customer:tagihan.formModal.amountLabel')}
                name="nominal"
                value={formData.nominal as number}
                onValueChange={handleCurrencyChange}
                error={errors.nominal}
                placeholder="0"
              />
              <Input label={t('customer:tagihan.formModal.dueDateLabel')} type="date" name="jatuhTempo" value={formData.jatuhTempo} onChange={handleChange} error={errors.jatuhTempo} />
              {/* <div className="md:col-span-2 mt-2">
                <Input label="Reminder Tagihan Berikutnya (Opsional)" type="date" name="reminderBerikutnya" value={formData.reminderBerikutnya} onChange={handleChange} />
              </div> */}
            </div>
          </div>
          {isEditing && (
            <div className="bg-blue-50/50 p-4 rounded-md border border-blue-100">
              <h4 className="text-sm font-semibold text-blue-900 mb-2">{t('customer:tagihan.formModal.uploadSectionTitle')}</h4>

              {existingBuktiUrls.length > 0 && (
                <div className="mb-3">
                  <p className="text-[10px] font-bold text-slate-500 uppercase tracking-widest mb-2">
                    {t('customer:tagihan.formModal.uploadedProofCount', { count: existingBuktiUrls.length })}
                  </p>
                  <div className="flex flex-wrap gap-2">
                    {existingBuktiUrls.map((url, index) => (
                      <div key={`existing-${index}`} className="relative">
                        <BuktiFileThumbnail
                          url={url}
                          onClick={() => setPreviewImage(url)}
                          className="w-20 h-14"
                        />
                        <button
                          type="button"
                          onClick={() => void handleRemoveExistingBukti(url)}
                          disabled={removeBuktiMutation.isPending}
                          className="absolute -top-1.5 -right-1.5 flex items-center justify-center w-5 h-5 rounded-full bg-red-600 text-white hover:bg-red-700 disabled:opacity-50 cursor-pointer"
                          title={t('customer:tagihan.formModal.deleteProofTooltip')}
                        >
                          <X size={12} />
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              <FileInput
                label={
                  existingBuktiUrls.length > 0
                    ? t('customer:tagihan.formModal.addTransferProof')
                    : t('customer:tagihan.formModal.uploadTransferProof')
                }
                accept="image/*,application/pdf"
                multiple
                onChange={handleFileChange}
              />

              {(Array.isArray(formData.fileBukti)
                ? formData.fileBukti.length > 0
                : formData.fileBukti instanceof File) && (
                <div className="mt-4 border border-blue-200 rounded-lg overflow-hidden bg-white relative">
                  <p className="text-[10px] font-bold text-slate-500 bg-slate-50 px-3 py-1.5 border-b border-slate-200 uppercase tracking-widest">
                    {t('customer:tagihan.formModal.newFilesPending')}
                  </p>
                  <div className="p-2 flex flex-wrap gap-2 justify-center">
                    {(Array.isArray(formData.fileBukti)
                      ? formData.fileBukti
                      : [formData.fileBukti]
                    ).map((file, index) =>
                      file instanceof File ? (
                        <div key={`new-${index}`} className="relative">
                          {file.type === 'application/pdf' ? (
                            <iframe
                              src={URL.createObjectURL(file)}
                              className="w-full max-w-xs h-36 rounded border-none"
                              title={`Preview ${index + 1}`}
                            />
                          ) : (
                            <img
                              src={URL.createObjectURL(file)}
                              alt={`Preview ${index + 1}`}
                              className="max-h-36 object-contain rounded border border-slate-200"
                            />
                          )}
                          <button
                            type="button"
                            onClick={() => handleRemovePendingFile(index)}
                            className="absolute -top-1.5 -right-1.5 flex items-center justify-center w-5 h-5 rounded-full bg-red-600 text-white hover:bg-red-700 cursor-pointer"
                            title={t('customer:tagihan.formModal.deleteFileTooltip')}
                          >
                            <X size={12} />
                          </button>
                        </div>
                      ) : null,
                    )}
                  </div>
                </div>
              )}
            </div>
          )}
          <div className="flex justify-end gap-3 pt-4 border-t border-gray-200 mt-6">
            <button
              type="button"
              onClick={closeModal}
              disabled={createMutation.isPending || updateMutation.isPending || uploadBuktiMutation.isPending || removeBuktiMutation.isPending}
              className="px-4 py-2 text-sm font-medium text-gray-700 bg-white border border-gray-300 rounded-lg hover:bg-gray-50 transition cursor-pointer disabled:opacity-50"
            >
              {t('customer:tagihan.formModal.cancel')}
            </button>
            <button
              type="submit"
              disabled={createMutation.isPending || updateMutation.isPending || uploadBuktiMutation.isPending || removeBuktiMutation.isPending}
              className="px-4 py-2 text-sm font-medium text-white bg-black rounded-lg hover:bg-gray-800 transition cursor-pointer disabled:opacity-50"
            >
              {(createMutation.isPending || updateMutation.isPending || uploadBuktiMutation.isPending || removeBuktiMutation.isPending) ? t('customer:tagihan.formModal.saving') : t('customer:tagihan.formModal.save')}
            </button>
          </div>
        </form>
      </Modal>

      {/* MODAL PRINT DOKUMEN */}
      <Modal isOpen={!!printData} onClose={() => setPrintData(null)} title={t('customer:tagihan.printModal.title')}>
        {printData && (
          <div className="bg-white" id="print-area" style={{ width: '100%', maxWidth: '800px', margin: '0 auto', fontFamily: 'sans-serif', borderTop: '8px solid #0f172a' }}>
            <div className="p-6">
              <div className="flex justify-between items-start border-b-[2px] border-slate-900 pb-4 mb-4 mt-1">
                <div>
                  <h2 className="text-2xl font-black uppercase tracking-[0.2em] text-slate-900 m-0">
                    {printType === 'invoice' ? t('customer:tagihan.printModal.invoiceHeading') : t('customer:tagihan.printModal.receiptHeading')}
                  </h2>
                  <div className="mt-2 space-y-0.5">
                    <p className="text-slate-500 text-[10px] font-bold uppercase tracking-widest">
                      <span className="w-20 inline-block">{t('customer:tagihan.printModal.noDoc')}</span>: {(printData.noTagihan || printData.id).toString().replace('INV-BF-', '').replace('INV-DP-', '')} / {new Date(printData.tanggal || new Date()).getFullYear()}
                    </p>
                    {printType === 'kwitansi' && (
                      <p className="text-slate-500 text-[10px] font-bold uppercase tracking-widest">
                        <span className="w-20 inline-block">{t('customer:tagihan.printModal.noInvoice')}</span>: {(printData.noTagihan || printData.id).toString().replace('INV-BF-', '').replace('INV-DP-', '')}
                      </p>
                    )}
                    <p className="text-slate-500 text-[10px] font-bold uppercase tracking-widest">
                      <span className="w-20 inline-block">{t('customer:tagihan.printModal.date')}</span>: {formatDate(printData.tanggal || new Date().toISOString())}
                    </p>
                  </div>
                </div>
                <div className="text-right flex flex-col items-end">
                  {selectedPerumahan?.logo ? (
                    <img src={selectedPerumahan.logo} alt="Logo" className="h-12 object-contain mb-2" crossOrigin="anonymous" />
                  ) : (
                    <h3 className="m-0 text-xl font-black text-slate-900 tracking-tight mb-1">{selectedPerumahan?.nama}</h3>
                  )}
                </div>
              </div>

              <div className="mb-6 p-4 bg-slate-50 rounded-xl border border-slate-100">
                <p className="text-[9px] text-slate-400 font-black mb-1.5 uppercase tracking-[0.2em]">
                  {printType === 'kwitansi' ? t('customer:tagihan.printModal.receivedFrom') : t('customer:tagihan.printModal.billedTo')}
                </p>
                <p className="font-black text-lg text-slate-900 m-0 mb-0.5">{printData.namaCustomer || printData.nama}</p>
                <p className="text-xs m-0 mb-0.5 font-bold text-slate-500">{(customers.find(c => c.id === printData?.customerId))?.noHp || printData.noTelepon || '-'}</p>
                <p className="text-xs m-0 leading-relaxed font-medium text-slate-600 max-w-md">{(customers.find(c => c.id === printData?.customerId))?.alamatKoresponden || printData.alamat || '-'}</p>
              </div>

              <div className="rounded-xl border border-slate-200 overflow-hidden mb-6">
                <table className="w-full border-collapse bg-white">
                  <thead>
                    <tr className="bg-slate-900 text-white">
                      <th className="py-2.5 px-4 text-left text-[10px] uppercase tracking-widest font-bold">{t('customer:tagihan.printModal.colDesc')}</th>
                      <th className="py-2.5 px-4 text-right text-[10px] uppercase tracking-widest font-bold w-1/3">{t('customer:tagihan.printModal.colAmount')}</th>
                    </tr>
                  </thead>
                  <tbody>
                    <tr>
                      <td className="py-4 px-4 border-b border-slate-100 align-top">
                        <p className="text-base font-black text-slate-900 m-0 mb-2">{printTitle}</p>
                        <p className="text-xs text-slate-600 font-medium m-0 mb-0.5">{t('customer:tagihan.printModal.housing')} <strong>{printData.perumahan}</strong></p>
                        <p className="text-xs text-slate-600 font-medium m-0 mb-0.5">{t('customer:tagihan.printModal.plot')} <strong>{t('customer:tagihan.printModal.blockUnit', { blok: printData.blok, unit: printData.nomorUnit })}</strong> {printData.tipe ? t('customer:tagihan.printModal.typeLabel', { tipe: printData.tipe }) : ''} LT: {printData.luasTanah || '-'} / LB: {printData.luasBangunan || '-'}</p>
                        <p className="text-xs text-slate-600 font-medium m-0">{t('customer:tagihan.printModal.paymentScheme')} <strong>{printData.caraPembayaran?.replace('_', ' ')}</strong></p>
                      </td>
                      <td className="py-4 px-4 border-b border-slate-100 text-right align-top text-lg font-black text-slate-900">
                        {formatRupiah(printData.nominalCetak || 0)}
                      </td>
                    </tr>
                  </tbody>
                </table>
              </div>

              <div className="flex flex-row justify-between items-start gap-6 mb-6">
                <div className="flex-1">
                  {(() => {
                    let rekening: any = printData.rekeningTujuan;
                    if (!rekening && printData.rekeningTujuanId) {
                      const b = bankList.find((x: any) => x.id === Number(printData.rekeningTujuanId));
                      if (b) rekening = { namaBank: b.namaBank, noRekening: b.noRekening, atasNama: b.atasNama };
                    }
                    if (!rekening) return null;
                    return (
                      <div className="p-4 bg-slate-50 rounded-xl border border-slate-200">
                        <span className="text-[9px] font-black text-slate-400 uppercase tracking-[0.2em] block mb-2">
                          {printType === 'kwitansi' ? t('customer:tagihan.printModal.transferredTo') : t('customer:tagihan.printModal.transferTo')}
                        </span>
                        <p className="text-xs font-bold text-slate-900 uppercase">{t('customer:tagihan.printModal.bankPrefix', { bank: rekening.namaBank })}</p>
                        <p className="text-lg font-black text-slate-900 my-0.5 font-mono tracking-tight">{rekening.noRekening}</p>
                        <p className="text-[10px] font-bold text-slate-500 uppercase mt-1">{t('customer:tagihan.printModal.accountHolderPrefix', { name: rekening.atasNama })}</p>
                      </div>
                    );
                  })()}
                </div>

                <div className="w-[280px] space-y-3">
                  {(printData.hargaJual > 0) && (
                    <div className="space-y-2 p-3 bg-slate-50 rounded-xl border border-slate-100">
                      <div className="flex justify-between items-center text-[9px] font-bold text-slate-500 uppercase tracking-widest">
                        <span>{t('customer:tagihan.printModal.unitSellingPrice')}</span>
                        <span className="text-slate-800 text-xs">{formatRupiah(printData.hargaJual || 0)}</span>
                      </div>
                      {/* <div className="flex justify-between items-center text-[9px] font-bold text-slate-500 uppercase tracking-widest">
                        <span>Sisa Belum Dibayar</span>
                        <span className="text-red-600 text-xs">
                          {formatRupiah(printData.status === 'LUNAS' ? printData.sisaBelumDibayar : Math.max(0, (printData.sisaBelumDibayar || 0) - (printData.nominalCetak || 0)))}
                        </span>
                      </div> */}
                    </div>
                  )}

                  <div className={`flex justify-between items-center p-4 rounded-xl border-2 ${printType === 'kwitansi' ? 'bg-emerald-50 border-emerald-500 text-emerald-900' : 'bg-slate-900 border-slate-900 text-white'}`}>
                    <span className="text-xs font-black uppercase tracking-[0.2em]">{t('customer:tagihan.printModal.total')}</span>
                    <span className="text-xl font-black">{formatRupiah(printData.nominalCetak || 0)}</span>
                  </div>
                </div>
              </div>

              <div className="mb-6 p-4 bg-slate-50 border border-slate-100 rounded-xl text-[9px] text-slate-600 leading-relaxed">
                <p className="font-bold text-slate-800 mb-1 uppercase tracking-widest">{t('customer:tagihan.printModal.notesTitle')}</p>
                <ul className="list-disc pl-4 space-y-0.5">
                  <li>{t('customer:tagihan.printModal.note1')}</li>
                  <li>{t('customer:tagihan.printModal.note2')}</li>
                  <li>{t('customer:tagihan.printModal.note3')}</li>
                </ul>
              </div>

              <div className="flex justify-between items-end pt-4 border-t border-slate-100 mt-auto">
                <div className="flex flex-col items-center p-2 border border-slate-200 rounded-xl bg-slate-50 shadow-sm">
                  <div style={{ background: 'white', padding: '3px', borderRadius: '6px' }}>
                    <QRCode
                      value={`${window.location.origin}/verify/${printType === 'kwitansi' ? printData.noTagihan.replace('INV-', 'KWT-') : printData.noTagihan}`}
                      size={60}
                      level="H"
                    />
                  </div>
                  <span className="text-[8px] text-slate-500 mt-2 font-bold tracking-widest uppercase">{t('customer:tagihan.printModal.scanValidation')}</span>
                  <span className="text-[8px] text-slate-500 mt-2 font-bold tracking-widest uppercase">{t('customer:tagihan.printModal.regards')}</span>
                  <span className="text-[10px] text-slate-900 font-black mt-0.5 tracking-wide uppercase">
                    {printData.pembuat}
                  </span>
                </div>

                {printType === 'kwitansi' && (
                  <div className="text-center w-[200px] relative">
                    <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-2">
                      {t('customer:tagihan.printModal.cityDate', { date: formatDate(printData.tanggal || new Date().toISOString()) })}
                    </p>

                    {(() => {
                      const ttdRole = printTitle.includes('Booking Fee') ? 'Kwitansi_Booking' : 'Kwitansi_DP';
                      const ttdObj = printData.ttdData?.[ttdRole];

                      if (ttdObj?.url) {
                        return (
                          <div className="flex flex-col items-center justify-center my-2 h-16">
                            <img src={ttdObj.url} alt="Tanda Tangan" className="h-14 object-contain" crossOrigin="anonymous" />
                            <span className="text-[7px] text-slate-400 font-medium">{t('customer:tagihan.printModal.signedAt', { date: formatDate(ttdObj.tanggal) })}</span>
                          </div>
                        );
                      }
                      return <div className="h-16 w-full"></div>;
                    })()}

                    <p className="text-xs font-black text-slate-900 uppercase tracking-widest border-b-[2px] border-slate-900 pb-1.5 inline-block z-10 relative">
                      {t('customer:tagihan.printModal.marketingRole')}
                    </p>
                    <p className="text-[9px] font-bold text-slate-400 uppercase tracking-[0.2em] mt-1.5">{selectedPerumahan?.nama}</p>
                  </div>
                )}
              </div>
            </div>
          </div>
        )}

        <div className="mt-6 flex justify-end gap-3 pt-4 border-t border-slate-100">
          <button onClick={() => setPrintData(null)} className="px-6 py-2.5 bg-white border border-slate-200 text-slate-700 rounded-xl font-bold text-xs uppercase tracking-widest cursor-pointer hover:bg-slate-50 transition-colors">{t('customer:tagihan.printModal.close')}</button>

          {printType === 'kwitansi' && (
            <button onClick={() => {
              setTtdData({
                nama: 'Marketing',
                tanggal: getTodayWibString(),
                sebagai: printTitle.includes('Booking Fee') ? 'Kwitansi_Booking' : 'Kwitansi_DP'
              });
              setIsTtdModalOpen(true);
              setTimeout(() => sigCanvas.current?.clear(), 100);
            }} className="px-6 py-2.5 bg-[#14332D] text-white rounded-xl font-bold text-xs uppercase tracking-widest cursor-pointer hover:bg-[#1D473F] transition-colors shadow-md flex items-center gap-2">
              <PenTool size={16} /> {t('customer:tagihan.printModal.signBtn')}
            </button>
          )}

          <button onClick={handleShareWA} className="px-6 py-2.5 bg-green-500 text-white rounded-xl font-bold text-xs uppercase tracking-widest cursor-pointer hover:bg-green-600 shadow-md shadow-green-500/20 flex items-center gap-2 transition-colors">
            {t('customer:tagihan.printModal.sendWaBtn')}
          </button>
          <button onClick={handlePrintPDF} className="px-8 py-2.5 bg-black text-white rounded-xl font-bold text-xs uppercase tracking-widest cursor-pointer hover:bg-slate-800 flex items-center gap-2 transition-colors shadow-lg shadow-black/10">
            <Printer size={16} /> {t('customer:tagihan.printModal.downloadPdfBtn')}
          </button>
        </div>
      </Modal>

      {/* MODAL LIGHTBOX PREVIEW GAMBAR BUKTI */}
      <FilePreviewModal
        isOpen={!!previewImage}
        onClose={() => setPreviewImage(null)}
        url={previewImage}
        title={t('customer:tagihan.printModal.proofPreviewTitle')}
      />

      {/* MODAL TANDA TANGAN */}
      <Modal isOpen={isTtdModalOpen} onClose={() => setIsTtdModalOpen(false)} title={t('customer:tagihan.ttdModal.title')}>
        <div className="space-y-5">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <Input label={t('customer:tagihan.ttdModal.signerName')} value={ttdData.nama} onChange={(e) => setTtdData({ ...ttdData, nama: e.target.value })} placeholder={t('customer:tagihan.ttdModal.signerPlaceholder')} />
            <Input label={t('customer:tagihan.ttdModal.signDate')} type="date" value={ttdData.tanggal} onChange={(e) => setTtdData({ ...ttdData, tanggal: e.target.value })} />
          </div>
          <div>
            <label className="text-[13px] font-bold text-slate-600 uppercase tracking-wider ml-1 mb-2 block">{t('customer:tagihan.ttdModal.canvasLabel')}</label>
            <div className="border-2 border-dashed border-slate-300 rounded-xl bg-white overflow-hidden shadow-inner">
              <SignatureCanvas ref={sigCanvas} penColor="black" backgroundColor="white" canvasProps={{ width: 600, height: 200, className: 'sigCanvas w-full cursor-crosshair' }} />
            </div>
            <div className="flex justify-between items-center mt-2 px-1">
              <p className="text-xs font-medium text-slate-400">{t('customer:tagihan.ttdModal.canvasHint')}</p>
              <button type="button" onClick={() => sigCanvas.current?.clear()} className="text-xs font-bold text-red-500 hover:text-red-700 hover:underline cursor-pointer transition-colors">{t('customer:tagihan.ttdModal.clearBtn')}</button>
            </div>
          </div>
          <div className="flex justify-end gap-3 pt-4 border-t border-slate-200">
            <button onClick={() => setIsTtdModalOpen(false)} disabled={uploadSignatureMutation.isPending} className="px-4 py-2 bg-white border border-slate-300 text-slate-700 rounded-lg text-sm font-bold cursor-pointer hover:bg-slate-50 transition-colors disabled:opacity-50">{t('customer:tagihan.ttdModal.cancel')}</button>
            <button onClick={saveSignature} disabled={uploadSignatureMutation.isPending} className="px-6 py-2 bg-[#14332D] text-white rounded-lg text-sm font-bold cursor-pointer hover:bg-[#1D473F] shadow-md shadow-blue-500/20 transition-colors disabled:opacity-50">
              {uploadSignatureMutation.isPending ? t('customer:tagihan.ttdModal.saving') : t('customer:tagihan.ttdModal.save')}
            </button>
          </div>
        </div>
      </Modal>

      <PenjualanDetailModal
        isOpen={!!selectedDetailRow}
        onClose={() => setSelectedDetailRow(null)}
        detailData={detailPenjualanData}
        isLoading={isLoadingPenjualanDetail && !!selectedDetailRow}
      />

    </div>
  );
};

export default Tagihan;