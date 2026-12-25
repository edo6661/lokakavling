/* eslint-disable @typescript-eslint/no-explicit-any */
import React, { useState, useRef, useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import PageSummaryCard from '../../components/shared/PageSummaryCard';
import { summarizeCustomerAdministrasi, isCustomerDataIncomplete, isCustomerMissingDocuments, hasPlaceholderNik, CUSTOMER_PLACEHOLDER_NIK_PREFIXES } from '../../utils/pageSummaries';
import { Users, FileWarning } from 'lucide-react';
import { useSearchParams } from 'react-router-dom';
import DataTable from "../../components/shared/DataTable";
import Modal from "../../components/shared/Modal";
import Input from "../../components/shared/Input";
import Select from "../../components/shared/Select";
import FileInput from "../../components/shared/FileInput";
import BuktiFileThumbnail from "../../components/shared/BuktiFileThumbnail";
import FilePreviewModal, { InlineFilePreview } from "../../components/shared/FilePreviewModal";
import PageLoader from "../PageLoader";
import SignatureCanvas from 'react-signature-canvas';
import { formatRupiah, formatDate } from "../../utils/formatters";
import { getTodayWibString } from "../../utils/wibDate";
import { useGetPenjualan, useUploadSignature } from "../../hooks/queries/usePenjualan";
import { useToast } from '../../context/ToastContext';
import { useConfirm } from '../../context/ConfirmContext';
import { useEnumLabel } from '../../utils/enumLabels';
import {
  ShoppingCart, ImageIcon, PlusCircle,
  Eye, Edit2, UploadCloud, Trash2,
  FileText, Share2, PenTool, AlertCircle,
  Key,
  LinkIcon,
  Loader2,
  CheckCircle2,
  ArrowUpDown,
  ChevronDown,
} from "lucide-react";
import {
  useGetCustomersPaginated,
  useGetCustomers,
  useCreateCustomer,
  useUpdateCustomer,
  useDeleteCustomer,
  useUploadCustomerDoc, useGenerateCustomerAccount
} from "../../hooks/queries/useCustomer";
import type { CustomerData, CreateCustomerDTO, CustomerDocType } from "../../services/customer.service";
import { handleApiError } from '../../utils/errorHandler';
import { usePermission } from '../../hooks/usePermission';
import {
  getOptionalNikValidationError,
  isNikDuplicate,
  isNikValueUnchanged,
  sanitizeNikInput,
} from '../../utils/nik';

const PAGE_SIZE_OPTIONS = [10, 25, 50, 100] as const;
const DEFAULT_PAGE_SIZE = 10;

const initialFormState: CreateCustomerDTO = {
  nikKtp: '',
  nama: '',
  noHp: '',
  email: '',
  pekerjaan: '',
  perusahaan: '',
  bank: '',
  alamatKtp: '',
  alamatTinggal: '',
  alamatKoresponden: ''
};

const Administrasi = () => {
  const { t } = useTranslation(['customer', 'enums', 'common']);
  const toast = useToast();
  const confirm = useConfirm();
  const getEnumLabel = useEnumLabel();
  const { canCreate, canUpdate, canDelete } = usePermission('CUSTOMER');
  const [accountModalCustomer, setAccountModalCustomer] = useState<CustomerData | null>(null);
  const [accountPassword, setAccountPassword] = useState('');
  const [searchParams, setSearchParams] = useSearchParams();
  const page = Number(searchParams.get('page')) || 1;
  const search = searchParams.get('search') || '';
  const orderBy = searchParams.get('orderBy') || '';
  const kelengkapanFilter = searchParams.get('kelengkapan') || '';
  const limitParam = Number(searchParams.get('limit'));
  const limit = (PAGE_SIZE_OPTIONS as readonly number[]).includes(limitParam)
    ? limitParam
    : DEFAULT_PAGE_SIZE;

  const { data: customersResponse, isLoading } = useGetCustomersPaginated({
    page,
    limit,
    search,
    ...(orderBy ? { orderBy } : {}),
  });
  const serverCustomers = useMemo(() => customersResponse?.items ?? [], [customersResponse?.items]);
  const meta = customersResponse?.meta;
  const { data: allCustomers = [] } = useGetCustomers();

  const filteredAllCustomers = useMemo(() => {
    if (!kelengkapanFilter) return [];

    const normalizedSearch = search.trim().toLowerCase();

    return allCustomers.filter((customer) => {
      if (kelengkapanFilter === 'INCOMPLETE' && !isCustomerDataIncomplete(customer)) return false;
      if (
        kelengkapanFilter === 'PLACEHOLDER_NIK' &&
        !hasPlaceholderNik(customer.nikKtp, CUSTOMER_PLACEHOLDER_NIK_PREFIXES)
      ) {
        return false;
      }
      if (kelengkapanFilter === 'MISSING_DOCS' && !isCustomerMissingDocuments(customer)) return false;

      if (!normalizedSearch) return true;

      const haystack = [customer.nama, customer.nikKtp, customer.noHp]
        .filter(Boolean)
        .join(' ')
        .toLowerCase();
      return haystack.includes(normalizedSearch);
    });
  }, [allCustomers, kelengkapanFilter, search]);

  const customers = useMemo(() => {
    if (!kelengkapanFilter) return serverCustomers;
    const start = (page - 1) * limit;
    return filteredAllCustomers.slice(start, start + limit);
  }, [kelengkapanFilter, serverCustomers, filteredAllCustomers, page, limit]);

  const displayMeta = useMemo(() => {
    if (!kelengkapanFilter) return meta;
    const totalItems = filteredAllCustomers.length;
    const totalPages = Math.max(1, Math.ceil(totalItems / limit));
    return {
      page,
      limit,
      totalItems,
      totalPages,
      hasNextPage: page < totalPages,
      hasPrevPage: page > 1,
    };
  }, [kelengkapanFilter, meta, filteredAllCustomers.length, page, limit]);

  const administrasiSummary = useMemo(
    () => summarizeCustomerAdministrasi(allCustomers, meta?.totalItems),
    [allCustomers, meta?.totalItems],
  );

  const { data: penjualanResponse, isLoading: isLoadingPenjualan } = useGetPenjualan({ limit: 500 });
  const penjualanData = penjualanResponse?.items || [];

  const createMutation = useCreateCustomer();
  const updateMutation = useUpdateCustomer();
  const deleteMutation = useDeleteCustomer();
  const uploadMutation = useUploadCustomerDoc();
  const generateAccountMutation = useGenerateCustomerAccount();
  const uploadSignatureMutation = useUploadSignature();

  const [isEditModalOpen, setIsEditModalOpen] = useState(false);
  const [isUploadModalOpen, setIsUploadModalOpen] = useState(false);
  const [isDetailModalOpen, setIsDetailModalOpen] = useState(false);

  const [selectedCustomer, setSelectedCustomer] = useState<CustomerData | null>(null);
  const [editingDisplayedNik, setEditingDisplayedNik] = useState('');
  const [formData, setFormData] = useState<CreateCustomerDTO>(initialFormState);
  const [errors, setErrors] = useState<Partial<Record<keyof CreateCustomerDTO, string>>>({});
  const [newDocName, setNewDocName] = useState("");
  const [previewImage, setPreviewImage] = useState<string | null>(null);

  const [uploadingDocType, setUploadingDocType] = useState<CustomerDocType | 'lainnya' | null>(null);
  const [dragActive, setDragActive] = useState<string | null>(null);

  const [isTtdModalOpen, setIsTtdModalOpen] = useState(false);
  const [selectedSpr, setSelectedSpr] = useState<any>(null);
  const [ttdData, setTtdData] = useState({
    nama: '',
    tanggal: getTodayWibString(),
    sebagai: 'Pemesan'
  });

  const handleCopyBankLink = (row: CustomerData) => {
    const link = `${window.location.origin}/customer-detail/${row.id}`;
    const message = link;
    navigator.clipboard.writeText(message);
    toast.success(t('customer:administrasi.messages.bankLinkCopied'));
  };
  const sigCanvas = useRef<SignatureCanvas>(null);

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

  const filterSelectClass =
    'w-full px-3 py-2.5 bg-white border border-slate-200 hover:border-slate-300 rounded-xl text-sm font-medium text-slate-800 focus:outline-none focus:ring-4 focus:ring-blue-500/10 focus:border-[#14332D] appearance-none transition-all shadow-sm cursor-pointer';

  const tableToolbar = (
    <>
      <div className="relative group w-full sm:w-56">
        <select
          className={`${filterSelectClass} pl-9`}
          value={kelengkapanFilter}
          onChange={handleKelengkapanFilterChange}
          aria-label={t('customer:administrasi.filterLabel')}
        >
          <option value="">{t('customer:administrasi.filterAll')}</option>
          <option value="INCOMPLETE">{t('customer:administrasi.filterIncomplete')}</option>
          <option value="PLACEHOLDER_NIK">{t('customer:administrasi.filterPlaceholderNik')}</option>
          <option value="MISSING_DOCS">{t('customer:administrasi.filterMissingDocs')}</option>
        </select>
        <AlertCircle size={15} className="absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none text-[var(--lk-ink-subtle)]" />
        <ChevronDown size={15} className="absolute right-2.5 top-1/2 -translate-y-1/2 pointer-events-none text-[var(--lk-ink-subtle)]" />
      </div>
      <div className="relative group w-full sm:w-52">
        <select
          className={`${filterSelectClass} pl-9`}
          value={orderBy}
          onChange={handleSortChange}
          aria-label={t('customer:administrasi.sortLabel')}
          disabled={!!kelengkapanFilter}
        >
          <option value="">{t('customer:administrasi.sortNewest')}</option>
          <option value="nama:asc">{t('customer:administrasi.sortNameAsc')}</option>
          <option value="blokNomorUnit:asc">{t('customer:administrasi.sortBlokAsc')}</option>
        </select>
        <ArrowUpDown size={15} className="absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none text-[var(--lk-ink-subtle)]" />
        <ChevronDown size={15} className="absolute right-2.5 top-1/2 -translate-y-1/2 pointer-events-none text-[var(--lk-ink-subtle)]" />
      </div>
    </>
  );

  const currentCustomer = customers.find(c => c.id === selectedCustomer?.id) || selectedCustomer;

  const handleViewDocument = (url: string) => {
    setPreviewImage(url);
  };

  const columns = [
    { header: t('customer:administrasi.cols.fullName'), accessor: 'nama', render: (val: string) => <span className="font-semibold text-[var(--lk-ink)]">{val}</span> },
    {
      header: t('customer:administrasi.cols.blok'),
      accessor: 'id',
      render: (_: any, row: CustomerData) => {
        const customerSales = penjualanData.filter((p: any) => p.noIdentitas === row.nikKtp && p.status !== 'BATAL');
        if (customerSales.length === 0) return <span className="text-xs italic text-[var(--lk-ink-subtle)]">-</span>;
        return (
          <div className="flex flex-col gap-1">
            {customerSales.map((sale: any) => (
              <span key={`blok-${sale.id}`} className="w-fit rounded bg-[var(--lk-surface-muted)] px-2 py-0.5 font-mono text-xs font-semibold text-[var(--lk-ink)]">
                {sale.blok}
              </span>
            ))}
          </div>
        );
      }
    },
    {
      header: t('customer:administrasi.cols.unit'),
      accessor: 'id',
      render: (_: any, row: CustomerData) => {
        const customerSales = penjualanData.filter((p: any) => p.noIdentitas === row.nikKtp && p.status !== 'BATAL');
        if (customerSales.length === 0) return <span className="text-xs italic text-[var(--lk-ink-subtle)]">-</span>;
        return (
          <div className="flex flex-col gap-1">
            {customerSales.map((sale: any) => (
              <span key={`unit-${sale.id}`} className="w-fit rounded bg-[var(--lk-surface-muted)] px-2 py-0.5 font-mono text-xs font-semibold text-[var(--lk-ink)]">
                {sale.nomorUnit}
              </span>
            ))}
          </div>
        );
      }
    },
    {
      header: t('customer:administrasi.cols.docStatus'),
      accessor: 'fileKtp',
      render: (_: any, row: CustomerData) => {
        const hasAnyDoc = !!(row.fileKtp || row.fileKk || row.fileNpwp);
        const allCoreDocs = !!(row.fileKtp && row.fileKk && row.fileNpwp);
        const incompleteData = isCustomerDataIncomplete(row);

        if (allCoreDocs && !incompleteData) {
          return (
            <span className="inline-flex items-center gap-1 rounded-full border border-[#B8DFCA] bg-[#E8F5EE] px-2.5 py-0.5 text-xs font-semibold text-[#1B6B4F]">
              <CheckCircle2 size={12} /> {t('customer:administrasi.status.verified')}
            </span>
          );
        }
        if (hasAnyDoc) {
          return (
            <span className="inline-flex items-center gap-1 rounded-full border border-[#F3D4A8] bg-[#FEF4E6] px-2.5 py-0.5 text-xs font-semibold text-[#9E5810]">
              <AlertCircle size={12} /> {t('customer:administrasi.status.partial')}
            </span>
          );
        }
        return (
          <span className="inline-flex items-center gap-1 rounded-full border border-[#D7D2C7] bg-[#EFECE5] px-2.5 py-0.5 text-xs font-semibold text-[#4E5753]">
            {t('customer:administrasi.status.unverified')}
          </span>
        );
      },
    },
    {
      header: t('customer:administrasi.cols.actions'),
      accessor: 'id',
      render: (_: any, row: CustomerData) => (
        <div className="flex items-center gap-2">
          <button
            onClick={(e) => { e.stopPropagation(); openDetailModal(row); }}
            className="p-1.5 text-slate-400 hover:text-blue-600 hover:bg-blue-50 rounded-md transition-all cursor-pointer"
            title={t('customer:administrasi.actions.detail')}
          >
            <Eye size={16} />
          </button>
          <button
            onClick={(e) => { e.stopPropagation(); openEditModal(row); }}
            className="p-1.5 text-slate-400 hover:text-blue-600 hover:bg-blue-50 rounded-md transition-all cursor-pointer"
            title={t('customer:administrasi.actions.edit')}
          >
            <Edit2 size={16} />
          </button>
          {canUpdate && (
          <button
            onClick={(e) => { e.stopPropagation(); openUploadModal(row); }}
            className="p-1.5 text-slate-400 hover:text-emerald-600 hover:bg-emerald-50 rounded-md transition-all cursor-pointer"
            title={t('customer:administrasi.actions.upload')}
          >
            <UploadCloud size={16} />
          </button>
          )}
          {canUpdate && (
          <button
            onClick={(e) => { e.stopPropagation(); handleGenerateAccount(row); }}
            className={`p-1.5 rounded-md transition-all cursor-pointer ${row.hasAccount
              ? 'text-amber-600 bg-amber-50 hover:bg-amber-100 hover:text-amber-700'
              : 'text-slate-400 hover:text-blue-600 hover:bg-blue-50'
              }`}
            title={row.hasAccount ? t('customer:administrasi.actions.resetPassword') : t('customer:administrasi.actions.createAccount')}
          >
            <Key size={16} />
          </button>
          )}
          {canUpdate && (
          <button
            onClick={(e) => { e.stopPropagation(); handleCopyBankLink(row); }}
            className="p-1.5 text-slate-400 hover:text-orange-600 hover:bg-orange-50 rounded-md transition-all cursor-pointer"
            title={t('customer:administrasi.actions.copyBankLink')}
          >
            <LinkIcon size={16} />
          </button>
          )}
          {canDelete && (
          <button
            onClick={(e) => { e.stopPropagation(); handleDelete(row); }}
            className="p-1.5 text-slate-400 hover:text-red-600 hover:bg-red-50 rounded-md transition-all cursor-pointer"
            title={t('customer:administrasi.actions.delete')}
          >
            <Trash2 size={16} />
          </button>
          )}
        </div>
      )
    }
  ];

  const clearSignature = () => sigCanvas.current?.clear();

  const saveSignature = async () => {
    if (sigCanvas.current?.isEmpty()) {
      toast.error(t('customer:administrasi.validation.signatureRequired'));
      return;
    }
    if (!ttdData.nama.trim()) {
      toast.error(t('customer:administrasi.validation.signerNameRequired'));
      return;
    }

    const canvas = sigCanvas.current?.getCanvas();
    if (!canvas) return;

    const signatureBase64 = canvas.toDataURL('image/png');

    try {
      await uploadSignatureMutation.mutateAsync({
        noTransaksi: selectedSpr.id,
        signatureBase64,
        nama: ttdData.nama,
        peran: ttdData.sebagai,
        tanggal: ttdData.tanggal,
      });

      toast.success(t('customer:administrasi.messages.signatureSuccess', { role: ttdData.sebagai }));
      setIsTtdModalOpen(false);
      setSelectedSpr(null);
    } catch (error: any) {
      const { message } = handleApiError(error);
      toast.error(message || t('customer:administrasi.messages.signatureError'));
    }
  };

  const handleShareWASpr = (row: any) => {
    const phone = (row.noTelepon || '').replace(/[^0-9]/g, '');
    if (!phone) {
      toast.error(t('customer:administrasi.validation.invalidPhone'));
      return;
    }
    const waPhone = phone.startsWith('0') ? '62' + phone.slice(1) : phone;
    const documentLink = row.fileSpr ? row.fileSpr : `${window.location.origin}/verify/${row.id}`;
    const message = t('customer:administrasi.waSprMessage', {
      nama: row.nama,
      perumahan: row.perumahan,
      blok: row.blok,
      nomorUnit: row.nomorUnit,
      documentLink,
    });

    window.open(`https://wa.me/${waPhone}?text=${encodeURIComponent(message)}`, '_blank');
  };

  const expandedRowRender = (row: CustomerData) => {
    const customerSales = penjualanData.filter((p: any) => p.noIdentitas === row.nikKtp && p.status !== 'BATAL');

    if (customerSales.length === 0) {
      return (
        <div className="p-4 bg-slate-50 border-t border-slate-100 shadow-inner">
          <p className="text-sm text-slate-500 italic text-center">{t('customer:administrasi.expanded.noSales')}</p>
        </div>
      );
    }

    return (
      <div className="p-4 bg-slate-50 border-t border-slate-100 shadow-inner">
        <h4 className="text-sm font-bold text-slate-800 mb-4 flex items-center gap-2">
          <ShoppingCart size={16} className="text-blue-600" /> {t('customer:administrasi.expanded.sprTitle')}
        </h4>

        <div className="overflow-x-auto border border-slate-200 rounded-lg custom-scrollbar">
          <table className="w-full text-sm text-left border-collapse">
            <thead>
              <tr className="bg-slate-100 border-b border-slate-200 text-slate-500 uppercase tracking-widest text-[10px]">
                <th className="p-3 font-bold whitespace-nowrap">{t('customer:administrasi.expanded.blok')}</th>
                <th className="p-3 font-bold whitespace-nowrap">{t('customer:administrasi.expanded.no')}</th>
                <th className="p-3 font-bold text-center whitespace-nowrap">{t('customer:administrasi.expanded.status')}</th>
                <th className="p-3 font-bold whitespace-nowrap">{t('customer:administrasi.expanded.sprDoc')}</th>
                <th className="p-3 font-bold text-center whitespace-nowrap">{t('customer:administrasi.expanded.ttdAction')}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 bg-white">
              {customerSales.map((sale: any) => (
                <tr key={sale.id} className="hover:bg-slate-50 transition-colors">
                  <td className="p-3 font-black text-slate-800">
                    {sale.blok}
                  </td>
                  <td className="p-3 font-black text-slate-800">
                    {sale.nomorUnit}
                  </td>
                  <td className="p-3 text-center">
                    <span className={`px-2.5 py-1 rounded-md text-[9px] font-bold uppercase tracking-wider ${sale.status === 'LUNAS' ? 'bg-green-100 text-green-700' : 'bg-blue-100 text-blue-700'}`}>
                      {getEnumLabel('penjualanStatus', sale.status)}
                    </span>
                  </td>
                  <td className="p-3">
                    <div className="flex items-center gap-2">
                      {sale.fileSpr ? (
                        <>
                          <button
                            type="button"
                            onClick={() => setPreviewImage(sale.fileSpr)}
                            className="flex items-center gap-1.5 px-3 py-1.5 bg-blue-50 text-blue-600 rounded-md hover:bg-blue-100 transition-colors shadow-sm cursor-pointer text-[11px] font-bold"
                            title={t('customer:administrasi.expanded.viewPdfTooltip')}
                          >
                            <FileText size={14} />
                          </button>
                          <button
                            onClick={() => handleShareWASpr(sale)}
                            className="flex items-center gap-1.5 px-3 py-1.5 bg-green-50 text-green-600 rounded-md hover:bg-green-100 transition-colors shadow-sm cursor-pointer text-[11px] font-bold"
                            title={t('customer:administrasi.expanded.sendWaTooltip')}
                          >
                            <Share2 size={14} />
                          </button>
                        </>
                      ) : (
                        <span className="text-[10px] text-amber-600 bg-amber-50 px-2.5 py-1.5 rounded-md border border-amber-200 flex items-center gap-1 w-fit font-bold">
                          {t('customer:administrasi.expanded.waitingFile')}
                        </span>
                      )}
                    </div>
                  </td>
                  <td className="p-3 flex justify-center">
                    <button
                      onClick={() => {
                        setSelectedSpr(sale);
                        setTtdData({
                          nama: sale.nama,
                          tanggal: getTodayWibString(),
                          sebagai: 'Pemesan'
                        });
                        setIsTtdModalOpen(true);
                        setTimeout(() => clearSignature(), 100);
                      }}
                      className="flex items-center gap-1.5 px-3 py-1.5 bg-slate-900 text-white rounded-md hover:bg-slate-800 transition-colors shadow-sm cursor-pointer text-[11px] font-bold"
                      title={t('customer:administrasi.expanded.digitalSignTooltip')}
                    >
                      <PenTool size={14} />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    );
  };

  const openDetailModal = (item: CustomerData) => {
    setSelectedCustomer(item);
    setIsDetailModalOpen(true);
  };

  const openEditModal = (item?: CustomerData) => {
    if (item) {
      const displayedNik = hasPlaceholderNik(item.nikKtp, CUSTOMER_PLACEHOLDER_NIK_PREFIXES) ? '' : item.nikKtp;
      setSelectedCustomer(item);
      setEditingDisplayedNik(displayedNik);
      setFormData({
        nikKtp: displayedNik,
        nama: item.nama,
        noHp: item.noHp,
        email: item.email || '',
        pekerjaan: item.pekerjaan || '',
        perusahaan: item.perusahaan || '',
        bank: item.bank || '',
        alamatKtp: item.alamatKtp,
        alamatTinggal: item.alamatTinggal || '',
        alamatKoresponden: item.alamatKoresponden || ''
      });
    } else {
      setSelectedCustomer(null);
      setEditingDisplayedNik('');
      setFormData(initialFormState);
    }
    setErrors({});
    setIsEditModalOpen(true);
  };

  const openUploadModal = (item: CustomerData) => {
    setSelectedCustomer(item);
    setNewDocName("");
    setIsUploadModalOpen(true);
  };

  const handleEditChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const { name, value } = e.target;
    const nextValue = name === 'nikKtp' ? sanitizeNikInput(value) : value;
    setFormData(prev => ({ ...prev, [name]: nextValue }));
    if (errors[name as keyof CreateCustomerDTO]) {
      setErrors(prev => ({ ...prev, [name]: undefined }));
    }
  };

  const validateForm = () => {
    const newErrors: Partial<Record<keyof CreateCustomerDTO, string>> = {};
    if (!formData.nama.trim()) newErrors.nama = t('customer:administrasi.formValidation.nameRequired');

    const nikError = getOptionalNikValidationError(formData.nikKtp, 'NIK', {
      unchangedFrom: selectedCustomer ? editingDisplayedNik : undefined,
    });
    if (nikError) newErrors.nikKtp = nikError;
    else if (
      sanitizeNikInput(formData.nikKtp) &&
      isNikDuplicate(formData.nikKtp, allCustomers, {
        excludeId: selectedCustomer?.id,
        field: 'nikKtp',
        ignorePlaceholderPrefixes: CUSTOMER_PLACEHOLDER_NIK_PREFIXES,
        unchangedFrom: selectedCustomer ? editingDisplayedNik : undefined,
      })
    ) {
      newErrors.nikKtp = t('customer:administrasi.formValidation.nikDuplicate');
    }

    if (!formData.noHp.trim()) newErrors.noHp = t('customer:administrasi.formValidation.phoneRequired');
    if (!formData.alamatKtp.trim()) newErrors.alamatKtp = t('customer:administrasi.formValidation.addressRequired');

    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleEditSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrors({});
    if (!validateForm()) return;

    try {
      const nikDigits = sanitizeNikInput(formData.nikKtp);
      const nikChanged = selectedCustomer
        ? !isNikValueUnchanged(formData.nikKtp, editingDisplayedNik)
        : true;

      if (selectedCustomer) {
        const updateData: Partial<CreateCustomerDTO> = { ...formData };
        delete updateData.nikKtp;
        if (nikChanged && nikDigits) {
          updateData.nikKtp = nikDigits;
        }
        await updateMutation.mutateAsync({ id: selectedCustomer.id, data: updateData });
      } else {
        await createMutation.mutateAsync({
          ...formData,
          nikKtp: nikDigits,
        });
      }
      setIsEditModalOpen(false);
    } catch (err: any) {
      const { message, errors: backendErrors } = handleApiError(err);

      if (backendErrors && Array.isArray(backendErrors)) {
        const fieldErrors: Partial<Record<keyof CreateCustomerDTO, string>> = {};
        backendErrors.forEach((item: { field: string; message: string }) => {
          fieldErrors[item.field as keyof CreateCustomerDTO] = item.message;
        });
        setErrors(fieldErrors);
      } else {
        toast.error(message ?? '');
      }
    }
  };

  const handleDelete = async (item: CustomerData) => {
    const ok = await confirm({
      title: t('common:confirm.deleteTitle'),
      message: t('customer:administrasi.messages.deleteConfirm', { name: item.nama }),
      variant: 'danger',
      confirmLabel: t('common:actions.delete'),
    });
    if (ok) {
      try {
        await deleteMutation.mutateAsync(item.id);
        toast.success(t('customer:administrasi.messages.deleteSuccess'));
      } catch (error: any) {
        const { message } = handleApiError(error);
        toast.error(message ?? '');
      }
    }
  };

  const handleGenerateAccount = (customer: CustomerData) => {
    setAccountModalCustomer(customer);
    setAccountPassword('');
  };

  const handleSubmitGenerateAccount = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!accountModalCustomer) return;
    const defaultPass = accountModalCustomer.nikKtp;
    const password = accountPassword.trim() === '' ? defaultPass : accountPassword.trim();

    if (password.length < 6) {
      toast.error(t('customer:administrasi.validation.passwordMin'));
      return;
    }

    try {
      const res = await generateAccountMutation.mutateAsync({ id: accountModalCustomer.id, password });
      toast.success(
        res.message ||
          t('customer:administrasi.messages.accountCreated', {
            name: accountModalCustomer.nama,
            phone: accountModalCustomer.noHp,
          }),
      );
      setAccountModalCustomer(null);
      setAccountPassword('');
    } catch (error: any) {
      const { message } = handleApiError(error);
      toast.error(message ?? '');
    }
  };
  const processUpload = async (file: File, docType: CustomerDocType | 'lainnya') => {
    if (!currentCustomer) return;

    if (!file.type.startsWith('image/') && file.type !== 'application/pdf') {
      toast.error(t('customer:administrasi.validation.invalidFileType'));
      return;
    }

    if (docType === 'lainnya') {
      if (!newDocName.trim()) {
        toast.error(t('customer:administrasi.validation.docNameRequired'));
        return;
      }
    }

    setUploadingDocType(docType);
    try {
      await uploadMutation.mutateAsync({
        id: currentCustomer.id,
        docType: docType === 'lainnya' ? 'lainnya' : docType as CustomerDocType,
        file,
        namaDokumen: docType === 'lainnya' ? newDocName : undefined
      });
      if (docType === 'lainnya') setNewDocName("");
      toast.success(t('customer:administrasi.messages.uploadSuccess'));
    } catch (error: any) {
      const { message } = handleApiError(error);
      toast.error(message ?? '');
    } finally {
      setUploadingDocType(null);
    }
  };

  const handleFileInputChange = (e: React.ChangeEvent<HTMLInputElement>, docType: CustomerDocType | 'lainnya') => {
    const file = e.target.files?.[0];
    if (file) processUpload(file, docType);
    e.target.value = '';
  };

  const handleDrag = (e: React.DragEvent, id: string) => {
    e.preventDefault();
    e.stopPropagation();
    if (e.type === "dragenter" || e.type === "dragover") {
      setDragActive(id);
    } else if (e.type === "dragleave") {
      setDragActive(null);
    }
  };

  const handleDrop = (e: React.DragEvent, docType: CustomerDocType | 'lainnya') => {
    e.preventDefault();
    e.stopPropagation();
    setDragActive(null);
    if (e.dataTransfer.files && e.dataTransfer.files[0]) {
      processUpload(e.dataTransfer.files[0], docType);
    }
  };

  const handlePaste = (e: React.ClipboardEvent, docType: CustomerDocType | 'lainnya') => {
    const items = e.clipboardData.items;
    for (let i = 0; i < items.length; i++) {
      if (items[i].type.indexOf("image") !== -1 || items[i].type === "application/pdf") {
        const file = items[i].getAsFile();
        if (file) {
          e.preventDefault();
          processUpload(file, docType);
          break;
        }
      }
    }
  };

  if (isLoading || isLoadingPenjualan) return <PageLoader />;

  return (
    <div className="space-y-6">
      <PageSummaryCard
        title={t('customer:administrasi.summary.title')}
        subtitle={t('customer:administrasi.summary.subtitle')}
        headerIcon={Users}
        items={[
          {
            value: administrasiSummary.total,
            label: t('customer:administrasi.summary.total'),
            icon: Users,
          },
          {
            value: administrasiSummary.incompleteData,
            label: t('customer:administrasi.summary.incomplete'),
            icon: AlertCircle,
            iconBgClassName: 'bg-amber-50',
            iconClassName: 'text-amber-600',
            valueClassName: 'text-amber-700',
            borderHoverClassName: 'hover:border-amber-300',
          },
          {
            value: administrasiSummary.placeholderNik,
            label: t('customer:administrasi.summary.placeholderNik'),
            icon: FileWarning,
            iconBgClassName: 'bg-red-50',
            iconClassName: 'text-red-600',
            valueClassName: 'text-red-600',
            borderHoverClassName: 'hover:border-red-300',
          },
        ]}
       
      />

      <DataTable
        title={t('customer:administrasi.tableTitle')}
        columns={columns}
        data={customers}
        onAdd={canCreate ? () => openEditModal() : undefined}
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

      <Modal
        isOpen={isEditModalOpen}
        onClose={() => setIsEditModalOpen(false)}
        title={selectedCustomer ? t('customer:administrasi.editModal.editTitle') : t('customer:administrasi.editModal.createTitle')}
      >
        <form onSubmit={handleEditSubmit} className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <Input label={t('customer:administrasi.editModal.nama')} name="nama" value={formData.nama} onChange={handleEditChange} error={errors.nama} placeholder={t('customer:administrasi.editModal.namaPlaceholder')} />
            <Input label={t('customer:administrasi.editModal.nik')} name="nikKtp" value={formData.nikKtp} onChange={handleEditChange} error={errors.nikKtp} maxLength={16} placeholder={t('customer:administrasi.editModal.nikPlaceholder')} inputMode="numeric" />
            <Input label={t('customer:administrasi.editModal.noHp')} name="noHp" value={formData.noHp} onChange={handleEditChange} error={errors.noHp} placeholder={t('customer:administrasi.editModal.noHpPlaceholder')} />
            <Input label={t('customer:administrasi.editModal.email')} name="email" type="email" value={formData.email} onChange={handleEditChange} error={errors.email} placeholder={t('customer:administrasi.editModal.emailPlaceholder')} />
            <Input label={t('customer:administrasi.editModal.pekerjaan')} name="pekerjaan" value={formData.pekerjaan} onChange={handleEditChange} error={errors.pekerjaan} placeholder={t('customer:administrasi.editModal.pekerjaanPlaceholder')} />
            <Input label={t('customer:administrasi.editModal.perusahaan')} name="perusahaan" value={formData.perusahaan} onChange={handleEditChange} error={errors.perusahaan} placeholder={t('customer:administrasi.editModal.perusahaanPlaceholder')} />
            <Input label={t('customer:administrasi.editModal.bank')} name="bank" value={formData.bank} onChange={handleEditChange} error={errors.bank} placeholder={t('customer:administrasi.editModal.bankPlaceholder')} />
            <Input label={t('customer:administrasi.editModal.alamatKtp')} name="alamatKtp" value={formData.alamatKtp} onChange={handleEditChange} error={errors.alamatKtp} placeholder={t('customer:administrasi.editModal.alamatKtpPlaceholder')} />
            <Input label={t('customer:administrasi.editModal.alamatTinggal')} name="alamatTinggal" value={formData.alamatTinggal} onChange={handleEditChange} error={errors.alamatTinggal} placeholder={t('customer:administrasi.editModal.alamatTinggalPlaceholder')} />
            <Input label={t('customer:administrasi.editModal.alamatKoresponden')} name="alamatKoresponden" value={formData.alamatKoresponden} onChange={handleEditChange} error={errors.alamatKoresponden} placeholder={t('customer:administrasi.editModal.alamatKorespondenPlaceholder')} />
          </div>
          <div className="flex justify-end gap-3 pt-4 border-t border-slate-200 mt-6">
            <button type="button" onClick={() => setIsEditModalOpen(false)} disabled={createMutation.isPending || updateMutation.isPending} className="px-6 py-2 text-sm font-bold text-slate-600 bg-white border border-slate-200 rounded-xl hover:bg-slate-50 transition-all cursor-pointer disabled:opacity-50">{t('customer:administrasi.editModal.cancel')}</button>
            <button type="submit" disabled={createMutation.isPending || updateMutation.isPending} className="px-8 py-2 text-sm font-bold text-white bg-black rounded-xl uppercase tracking-widest hover:bg-slate-800 disabled:opacity-50 transition-all cursor-pointer shadow-lg shadow-black/10">
              {createMutation.isPending || updateMutation.isPending ? t('customer:administrasi.editModal.saving') : t('customer:administrasi.editModal.save')}
            </button>
          </div>
        </form>
      </Modal>

      <Modal
        isOpen={isUploadModalOpen}
        onClose={() => setIsUploadModalOpen(false)}
        title={t('customer:administrasi.uploadModal.title', { nama: currentCustomer?.nama ?? '' })}
      >
        <div className="space-y-6">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {(['fileKtp', 'fileKk', 'fileNpwp'] as const).map((type) => {
              const isUploading = uploadingDocType === type;
              const isDrag = dragActive === type;
              const fileUrl = currentCustomer?.[type] as string | undefined;
              const isPdf = fileUrl?.split('?')[0].toLowerCase().endsWith('.pdf') || fileUrl?.includes('application/pdf');

              return (
                <div
                  key={type}
                  className={`bg-white p-4 rounded-xl border flex flex-col gap-3 transition-all relative overflow-hidden outline-none focus-within:ring-2 focus-within:ring-blue-400
                    ${isDrag ? 'border-[#14332D] bg-blue-50/50' : 'border-slate-200 hover:border-blue-200'}
                  `}
                  tabIndex={0}
                  onDragEnter={(e) => handleDrag(e, type)}
                  onDragLeave={(e) => handleDrag(e, type)}
                  onDragOver={(e) => handleDrag(e, type)}
                  onDrop={(e) => handleDrop(e, type)}
                  onPaste={(e) => handlePaste(e, type)}
                >
                  <div className="flex justify-between items-center relative z-10">
                    <div className="flex flex-col">
                      <h5 className="text-[12px] font-bold text-slate-700 uppercase tracking-wide">{type.replace('file', '')}</h5>
                      <span className="text-[9px] text-slate-400 font-medium">{t('customer:administrasi.uploadModal.dragPasteHint')}</span>
                    </div>
                    <label className={`flex items-center justify-center gap-2 px-3 py-1.5 bg-slate-50 text-slate-700 text-[10px] font-bold rounded-lg border border-slate-200 transition-all ${isUploading ? 'opacity-50 cursor-not-allowed' : 'hover:bg-blue-50 hover:text-blue-600 hover:border-blue-200 cursor-pointer'}`}>
                      {isUploading ? (
                        <><Loader2 size={14} className="animate-spin text-blue-600" /> {t('customer:administrasi.uploadModal.uploading')}</>
                      ) : (
                        <><UploadCloud size={14} /> {fileUrl ? t('customer:administrasi.uploadModal.replaceFile') : t('customer:administrasi.uploadModal.uploadFile')}</>
                      )}
                      <input type="file" accept="image/*,.pdf" className="hidden" onChange={(e) => handleFileInputChange(e, type)} disabled={uploadMutation.isPending || isUploading} />
                    </label>
                  </div>

                  <div className={`w-full h-48 sm:h-56 bg-slate-100 rounded-lg border overflow-hidden relative group transition-all ${isDrag ? 'border-blue-400 border-dashed' : 'border-slate-200'}`}>
                    {isUploading && (
                      <div className="absolute inset-0 bg-white/80 backdrop-blur-sm flex flex-col items-center justify-center z-20">
                        <Loader2 size={32} className="animate-spin text-blue-600 mb-3" />
                        <span className="text-xs font-bold text-blue-600 animate-pulse">{t('customer:administrasi.uploadModal.uploadingStatus')}</span>
                      </div>
                    )}
                    {fileUrl ? (
                      <>
                        <InlineFilePreview url={fileUrl} title={type} isPdf={isPdf} className="w-full h-full pointer-events-none" />
                        <div className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center pointer-events-none z-10">
                          <button onClick={(e) => { e.stopPropagation(); handleViewDocument(fileUrl); }} className="pointer-events-auto px-4 py-2 bg-white text-slate-800 text-xs font-bold rounded-lg shadow-md hover:bg-slate-50 transition-colors">
                            {t('customer:administrasi.uploadModal.viewDoc')}
                          </button>
                        </div>
                      </>
                    ) : (
                      <div className="w-full h-full flex flex-col items-center justify-center text-slate-400 gap-2 pointer-events-none">
                        <span className="text-[10px] font-medium italic text-center px-4">{t('customer:administrasi.uploadModal.uploadAreaLine1')}<br />{t('customer:administrasi.uploadModal.uploadAreaLine2')}</span>
                      </div>
                    )}
                  </div>
                </div>
              );
            })}
          </div>

          <div className="mt-8 pt-6 border-t border-slate-200">
            <h4 className="text-[11px] font-bold text-slate-800 uppercase tracking-widest mb-4 flex items-center gap-2">
              <PlusCircle size={16} className="text-blue-600" /> {t('customer:administrasi.uploadModal.otherDocsTitle')}
            </h4>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              {currentCustomer?.dokumenLainnya && currentCustomer.dokumenLainnya.flatMap((doc: any) => {
                const fileUrls = Array.isArray(doc.fileUrl) ? doc.fileUrl : [doc.fileUrl];

                return fileUrls.map((url: string, idx: number) => {
                  const isPdf = url.toLowerCase().includes('.pdf');
                  return (
                    <div key={`${doc.id}-${idx}`} className="flex flex-col gap-3 p-4 border rounded-2xl bg-slate-50 hover:bg-white transition-all group shadow-sm">
                      <span className="text-[10px] font-black uppercase tracking-[0.2em] text-slate-600 truncate" title={doc.nama}>
                        {doc.nama} {fileUrls.length > 1 ? `(${idx + 1})` : ''}
                      </span>
                      <BuktiFileThumbnail
                        url={url}
                        onClick={() => handleViewDocument(url)}
                        alt={doc.nama}
                        isPdf={isPdf}
                        className="aspect-video w-full"
                      />
                    </div>
                  );
                });
              })}

              <div
                className={`flex flex-col gap-3 p-4 border-2 border-dashed rounded-2xl outline-none focus-within:ring-2 focus-within:ring-blue-400 transition-all ${dragActive === 'lainnya' ? 'border-[#14332D] bg-blue-100/50' : 'border-blue-200 bg-blue-50/30'
                  }`}
                tabIndex={0}
                onDragEnter={(e) => handleDrag(e, 'lainnya')}
                onDragLeave={(e) => handleDrag(e, 'lainnya')}
                onDragOver={(e) => handleDrag(e, 'lainnya')}
                onDrop={(e) => handleDrop(e, 'lainnya')}
                onPaste={(e) => handlePaste(e, 'lainnya')}
              >
                <div className="w-full">
                  <div className="flex justify-between items-center mb-1.5">
                    <label className="text-[10px] font-bold text-blue-600 uppercase tracking-wider block">
                      {t('customer:administrasi.uploadModal.newDocName')}
                    </label>
                    <span className="text-[9px] text-blue-500/70 font-medium bg-blue-100/50 px-1.5 py-0.5 rounded">
                      {t('customer:administrasi.uploadModal.dragPasteBadge')}
                    </span>
                  </div>
                  <input
                    type="text"
                    value={newDocName}
                    onChange={(e) => setNewDocName(e.target.value)}
                    placeholder={t('customer:administrasi.uploadModal.newDocPlaceholder')}
                    disabled={uploadingDocType === 'lainnya'}
                    className="w-full px-3 py-2 text-xs rounded-lg border border-slate-200 outline-none focus:border-[#14332D] focus:ring-1 focus:ring-[#14332D] transition-all bg-white text-slate-900 placeholder:text-slate-400 disabled:opacity-50"
                  />
                </div>

                {uploadingDocType === 'lainnya' ? (
                  <div className="flex flex-col items-center justify-center gap-2 text-blue-600 py-3">
                    <Loader2 size={24} className="animate-spin" />
                    <span className="text-[10px] font-bold animate-pulse">{t('customer:administrasi.uploadModal.uploading')}</span>
                  </div>
                ) : (
                  <FileInput
                    label={t('customer:administrasi.uploadModal.chooseFileManual')}
                    accept="image/*,application/pdf"
                    onChange={(e) => handleFileInputChange(e, 'lainnya')}
                    disabled={uploadMutation.isPending || newDocName.trim() === ""}
                  />
                )}
              </div>
            </div>
          </div>

          <div className="flex justify-end pt-4 border-t sticky bottom-0 bg-white">
            <button
              onClick={() => setIsUploadModalOpen(false)}
              className="px-8 py-2.5 bg-black text-white rounded-xl font-bold text-[11px] uppercase tracking-widest hover:bg-slate-800 cursor-pointer shadow-md transition-all"
            >
              {t('customer:administrasi.uploadModal.close')}
            </button>
          </div>
        </div>
      </Modal >

      <Modal isOpen={isDetailModalOpen} onClose={() => setIsDetailModalOpen(false)} title={t('customer:administrasi.detailModal.title')}>
        {currentCustomer && (
          <div className="space-y-6">
            <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-sm ring-1 ring-slate-900/5">
              <h4 className="text-[11px] font-bold text-slate-400 uppercase tracking-widest mb-4 border-b border-slate-100 pb-2">{t('customer:administrasi.detailModal.biodataTitle')}</h4>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-y-4 gap-x-6">
                <div><p className="text-[10px] text-slate-500 uppercase font-bold mb-1">{t('customer:administrasi.detailModal.fullName')}</p><p className="text-sm font-bold text-slate-900">{currentCustomer.nama}</p></div>
                <div><p className="text-[10px] text-slate-500 uppercase font-bold mb-1">{t('customer:administrasi.detailModal.nikKtp')}</p><p className="text-sm font-medium text-slate-800 tabular-nums">{currentCustomer.nikKtp}</p></div>
                <div><p className="text-[10px] text-slate-500 uppercase font-bold mb-1">{t('customer:administrasi.detailModal.phone')}</p><p className="text-sm font-medium text-slate-800 tabular-nums">{currentCustomer.noHp}</p></div>
                <div><p className="text-[10px] text-slate-500 uppercase font-bold mb-1">{t('customer:administrasi.detailModal.email')}</p><p className="text-sm font-medium text-slate-800">{currentCustomer.email || '-'}</p></div>
                <div><p className="text-[10px] text-slate-500 uppercase font-bold mb-1">{t('customer:administrasi.detailModal.job')}</p><p className="text-sm font-medium text-slate-800">{currentCustomer.pekerjaan || '-'}</p></div>
                <div><p className="text-[10px] text-slate-500 uppercase font-bold mb-1">{t('customer:administrasi.detailModal.bank')}</p><p className="text-sm font-medium text-slate-800">{currentCustomer.bank || '-'}</p></div>
                <div className="md:col-span-2"><p className="text-[10px] text-slate-500 uppercase font-bold mb-1">{t('customer:administrasi.detailModal.addressKtp')}</p><p className="text-sm font-medium text-slate-800 leading-relaxed">{currentCustomer.alamatKtp}</p></div>
              </div>
            </div>

            <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-sm">
              <h4 className="text-[11px] font-bold text-slate-800 uppercase tracking-widest mb-4 flex items-center gap-2">
                <ImageIcon size={16} className="text-blue-600" /> {t('customer:administrasi.detailModal.attachmentsTitle')}
              </h4>
              <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-4">
                {(['fileKtp', 'fileKk', 'fileNpwp'] as const).map((type) => {
                  const fileUrl = currentCustomer[type] as string | undefined;
                  const isPdf = fileUrl ? (fileUrl.split('?')[0].toLowerCase().endsWith('.pdf') || fileUrl.includes('application/pdf')) : false;

                  return (
                    <div key={type} className="flex flex-col gap-2">
                      <span className="text-[9px] font-black uppercase text-slate-400 text-center">{type.replace('file', '')}</span>
                      {fileUrl ? (
                        <BuktiFileThumbnail
                          url={fileUrl}
                          onClick={() => handleViewDocument(fileUrl)}
                          alt={type}
                          isPdf={isPdf}
                          className="aspect-[4/3] w-full"
                        />
                      ) : (
                        <div className="aspect-[4/3] rounded-xl border flex items-center justify-center overflow-hidden border-slate-100 bg-slate-50/50">
                          <span className="text-[10px] font-bold text-slate-300 italic text-center px-2">{t('customer:administrasi.detailModal.notUploaded')}</span>
                        </div>
                      )}
                    </div>
                  )
                })}

                {currentCustomer.dokumenLainnya?.flatMap((doc: any) => {
                  const fileUrls = Array.isArray(doc.fileUrl) ? doc.fileUrl : [doc.fileUrl];
                  return fileUrls.map((url: string, idx: number) => {
                    const isPdf = url.split('?')[0].toLowerCase().endsWith('.pdf') || url.includes('application/pdf');
                    return (
                      <tr key={`${doc.id}-${idx}`} className="hover:bg-slate-50 transition-colors">
                        <td className="py-3 px-4 font-bold text-slate-700">{doc.nama} {fileUrls.length > 1 ? `(${idx + 1})` : ''}</td>
                        <td className="py-3 px-4 text-center">
                          <BuktiFileThumbnail
                            url={url}
                            onClick={() => handleViewDocument(url)}
                            alt={doc.nama}
                            isPdf={isPdf}
                            className="w-14 h-10 mx-auto"
                          />
                        </td>
                        <td className="py-3 px-4 text-center">
                          <span className="flex items-center justify-center gap-1 text-[10px] font-bold text-green-600 bg-green-50 px-2 py-1.5 rounded-lg border border-green-100">
                            <CheckCircle2 size={12} /> {t('customer:administrasi.detailModal.uploaded')}
                          </span>
                        </td>
                      </tr>
                    );
                  });
                })}
              </div>
            </div>

            <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-sm">
              <div className="flex justify-between items-center mb-4">
                <h4 className="text-[11px] font-bold text-slate-800 uppercase tracking-widest flex items-center gap-2">
                  <ShoppingCart size={16} className="text-blue-600" /> {t('customer:administrasi.detailModal.salesHistoryTitle')}
                </h4>
              </div>
              {(() => {
                const customerSales = penjualanData.filter((p: any) => p.noIdentitas === currentCustomer.nikKtp);
                return customerSales.length > 0 ? (
                  <div className="overflow-x-auto border border-slate-200 rounded-lg custom-scrollbar">
                    <table className="w-full text-sm text-left border-collapse">
                      <thead>
                        <tr className="bg-slate-50 border-b border-slate-200 text-slate-500 uppercase tracking-widest text-[10px]">
                          <th className="p-3 font-bold">{t('customer:administrasi.detailModal.date')}</th>
                          <th className="p-3 font-bold">{t('customer:administrasi.detailModal.kavling')}</th>
                          <th className="p-3 font-bold text-right">{t('customer:administrasi.detailModal.txValue')}</th>
                          <th className="p-3 font-bold text-center">{t('customer:administrasi.detailModal.status')}</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {customerSales.map((item: any) => (
                          <tr key={item.id} className="bg-white hover:bg-slate-50 transition-colors">
                            <td className="p-3 text-slate-600 font-medium tabular-nums">{formatDate(item.tanggal)}</td>
                            <td className="p-3 font-semibold text-slate-800">{t('customer:administrasi.detailModal.kavlingFormat', { perumahan: item.perumahan, blok: item.blok, nomorUnit: item.nomorUnit })}</td>
                            <td className="p-3 text-slate-900 font-bold text-right tabular-nums">{formatRupiah(item.hargaJual)}</td>
                            <td className="p-3 text-center">
                              <span className={`px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider rounded-md ${item.status === 'LUNAS' ? 'bg-green-100 text-green-700' : item.status === 'BATAL' ? 'bg-red-100 text-red-700' : 'bg-blue-100 text-blue-700'}`}>
                                {getEnumLabel('penjualanStatus', item.status)}
                              </span>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                ) : (
                  <p className="text-sm text-slate-500 italic text-center py-4 bg-slate-50 rounded-lg border border-dashed border-slate-200">
                    {t('customer:administrasi.detailModal.noSalesHistory')}
                  </p>
                );
              })()}
            </div>
            <div className="flex justify-end pt-2">
              <button onClick={() => setIsDetailModalOpen(false)} className="px-6 py-2.5 bg-slate-900 text-white rounded-xl font-bold text-sm hover:bg-slate-800 transition-colors cursor-pointer shadow-md">
                {t('customer:administrasi.detailModal.closeDetail')}
              </button>
            </div>
          </div>
        )}
      </Modal>

      <FilePreviewModal
        isOpen={!!previewImage}
        onClose={() => setPreviewImage(null)}
        url={previewImage}
        title={t('customer:administrasi.detailModal.previewTitle')}
      />

      <Modal isOpen={isTtdModalOpen} onClose={() => setIsTtdModalOpen(false)} title={t('customer:administrasi.ttdModal.title')}>
        <div className="space-y-5">
          {selectedSpr?.ttdData && selectedSpr.ttdData[ttdData.sebagai] !== undefined && (
            <div className="p-3 bg-amber-50 border border-amber-200 rounded-lg flex items-start gap-2 text-amber-800 text-sm animate-in fade-in duration-300">
              <AlertCircle size={16} className="mt-0.5 shrink-0" />
              <div>
                <p className="font-bold">{t('customer:administrasi.ttdModal.alreadySignedTitle', { role: ttdData.sebagai })}</p>
                <p className="text-xs mt-0.5 text-amber-700">{t('customer:administrasi.ttdModal.alreadySignedDesc')}</p>
              </div>
            </div>
          )}

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <Select
              label={t('customer:administrasi.ttdModal.roleLabel')}
              name="sebagai"
              value={ttdData.sebagai}
              onChange={(e) => setTtdData({ ...ttdData, sebagai: e.target.value })}
              options={[
                { value: 'Pemesan', label: t('customer:administrasi.ttdModal.roleBuyer') },
                { value: 'Marketing', label: t('customer:administrasi.ttdModal.roleMarketing') },
                { value: 'Supervisor', label: t('customer:administrasi.ttdModal.roleSupervisor') },
                { value: 'Manager', label: t('customer:administrasi.ttdModal.roleManager') },
              ]}
            />
            <Input
              label={t('customer:administrasi.ttdModal.signerName')}
              value={ttdData.nama}
              onChange={(e) => setTtdData({ ...ttdData, nama: e.target.value })}
              placeholder={t('customer:administrasi.ttdModal.signerPlaceholder')}
            />
            <Input
              label={t('customer:administrasi.ttdModal.signDate')}
              type="date"
              value={ttdData.tanggal}
              onChange={(e) => setTtdData({ ...ttdData, tanggal: e.target.value })}
            />
          </div>

          <div>
            <label className="text-[13px] font-bold text-slate-600 uppercase tracking-wider ml-1 mb-2 block">
              {t('customer:administrasi.ttdModal.canvasLabel')}
            </label>
            <div className="border-2 border-dashed border-slate-300 rounded-xl bg-white overflow-hidden shadow-inner">
              <SignatureCanvas
                ref={sigCanvas}
                penColor="black"
                backgroundColor="white"
                canvasProps={{ width: 600, height: 200, className: 'sigCanvas w-full cursor-crosshair' }}
              />
            </div>
            <div className="flex justify-between items-center mt-2 px-1">
              <p className="text-xs font-medium text-slate-400">{t('customer:administrasi.ttdModal.canvasHint')}</p>
              <button
                type="button"
                onClick={clearSignature}
                className="text-xs font-bold text-red-500 hover:text-red-700 hover:underline cursor-pointer transition-colors"
              >
                {t('customer:administrasi.ttdModal.clearBtn')}
              </button>
            </div>
          </div>

          <div className="flex justify-end gap-3 pt-4 border-t border-slate-200">
            <button
              onClick={() => setIsTtdModalOpen(false)}
              disabled={uploadSignatureMutation.isPending}
              className="px-4 py-2 bg-white border border-slate-300 text-slate-700 rounded-lg text-sm font-bold cursor-pointer hover:bg-slate-50 transition-colors disabled:opacity-50"
            >
              {t('customer:administrasi.ttdModal.cancel')}
            </button>
            <button
              onClick={saveSignature}
              disabled={uploadSignatureMutation.isPending}
              className="px-6 py-2 bg-[#14332D] text-white rounded-lg text-sm font-bold cursor-pointer hover:bg-[#1D473F] shadow-md shadow-blue-500/20 transition-colors disabled:opacity-50"
            >
              {uploadSignatureMutation.isPending ? t('customer:administrasi.ttdModal.saving') : t('customer:administrasi.ttdModal.save')}
            </button>
          </div>
        </div>
      </Modal>

      <Modal
        isOpen={!!accountModalCustomer}
        onClose={() => {
          setAccountModalCustomer(null);
          setAccountPassword('');
        }}
        title={
          accountModalCustomer?.hasAccount
            ? t('customer:administrasi.accountModal.resetTitle')
            : t('customer:administrasi.accountModal.createTitle')
        }
      >
        {accountModalCustomer && (
          <form onSubmit={handleSubmitGenerateAccount} className="space-y-4">
            <div
              className="rounded-[12px] border p-4 text-sm"
              style={{ backgroundColor: 'var(--lk-surface-muted)', borderColor: 'var(--lk-border)' }}
            >
              <p className="font-bold text-[var(--lk-ink)]">{accountModalCustomer.nama}</p>
              <p className="mt-1 font-mono text-xs text-[var(--lk-ink-muted)]">
                {t('customer:administrasi.accountModal.usernameLabel')}: {accountModalCustomer.noHp}
              </p>
            </div>
            <Input
              label={t('customer:administrasi.accountModal.passwordLabel')}
              type="text"
              value={accountPassword}
              onChange={(e) => setAccountPassword(e.target.value)}
              placeholder={t('customer:administrasi.accountModal.passwordPlaceholder')}
            />
            <div
              className="flex justify-end gap-3 border-t pt-4"
              style={{ borderColor: 'var(--lk-border)' }}
            >
              <button
                type="button"
                onClick={() => {
                  setAccountModalCustomer(null);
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
                  ? t('customer:administrasi.accountModal.savingBtn')
                  : t('customer:administrasi.accountModal.submitBtn')}
              </button>
            </div>
          </form>
        )}
      </Modal>

    </div >
  );
};

export default Administrasi;