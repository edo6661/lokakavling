/* eslint-disable @typescript-eslint/no-explicit-any */
import React, { useState, useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import DataTable from '../../components/shared/DataTable';
import Modal from '../../components/shared/Modal';
import FileInput from '../../components/shared/FileInput';
import FilePreviewModal from '../../components/shared/FilePreviewModal';
import PageLoader from '../PageLoader';
import { formatCurrencyIdr, formatDateLocale } from '../../utils/i18nFormatters';
import {
  FileUp, Eye, CheckCircle2, AlertCircle, Ban,
  Check, X, Clock,
  XCircle, Pencil, Plus
} from 'lucide-react';
import { useGetPengajuanBatal, useApproveBatal, useGetPenjualan, useUpdateBatalPenjualan, useCreateManualBatalPenjualan } from '../../hooks/queries/usePenjualan';
import { useUploadRefundTagihan } from '../../hooks/queries/useTagihan';
import { useGetAgents } from '../../hooks/queries/useAgent';
import { useGetFeeAgents } from '../../hooks/queries/useFeeAgent';
import { useGetPerusahaanAgents } from '../../hooks/queries/usePerusahaanAgent';
import { useGetCustomersPaginated } from '../../hooks/queries/useCustomer';
import { storage } from '../../utils/storage';
import { handleApiError } from '../../utils/errorHandler';
import { getBatalClosingPencairanStatus, isBookingFeePaid } from '../../utils/agentPencairan';
import { resolveAgentForPencairan } from '../../utils/agentCommercialProfile';
import { useToast } from '../../context/ToastContext';
import { useConfirm } from '../../context/ConfirmContext';
import { useEnumLabel } from '../../utils/enumLabels';
import type { AgentData } from '../../types/models/agent';
import type { FeeAgentData } from '../../services/feeAgent.service';

const inferBookingFeePaid = (row: any) =>
  isBookingFeePaid({
    status: row.status,
    tagihan: row.tagihan,
    bookingFeeLunasBatal: row.bookingFeeLunasBatal,
  });
const BatalTransaksi = () => {
  const { t } = useTranslation(['management', 'enums', 'common']);
  const toast = useToast();
  const confirm = useConfirm();
  const getEnumLabel = useEnumLabel();
  const [activeTab, setActiveTab] = useState<'pengajuan' | 'refund'>('refund');
  const { data: pengajuanList = [], isLoading: loadingPengajuan } = useGetPengajuanBatal('PENDING');
  const approveMutation = useApproveBatal();
  const { data: penjualanResponse, isLoading: loadingPenjualan } = useGetPenjualan({
    limit: 500,
    status: 'BATAL',
  });
  const penjualanData = useMemo(() => penjualanResponse?.items ?? [], [penjualanResponse?.items]);
  const uploadRefundMutation = useUploadRefundTagihan();
  const updateBatalMutation = useUpdateBatalPenjualan();
  const createBatalMutation = useCreateManualBatalPenjualan();
  const { data: agentData = [] } = useGetAgents();
  const { data: feeData = [] } = useGetFeeAgents();
  const { data: perusahaanList = [] } = useGetPerusahaanAgents();
  const [isRefundModalOpen, setIsRefundModalOpen] = useState(false);
  const [isEditModalOpen, setIsEditModalOpen] = useState(false);
  const [isCreateModalOpen, setIsCreateModalOpen] = useState(false);
  const [selectedPenjualan, setSelectedPenjualan] = useState<any>(null);
  const [editAgent, setEditAgent] = useState('');
  const [editBookingFeeLunas, setEditBookingFeeLunas] = useState(false);
  const [selectedTagihan, setSelectedTagihan] = useState<any>(null);
  const [refundFile, setRefundFile] = useState<File | null>(null);
  const [previewImage, setPreviewImage] = useState<string | null>(null);
  const [customerSearch, setCustomerSearch] = useState('');
  const [createForm, setCreateForm] = useState({
    customerId: '',
    blok: '',
    nomorUnit: '',
    agent: '',
    alasanBatal: '',
    bookingFeeLunasBatal: true,
  });
  const { data: customerPage } = useGetCustomersPaginated({
    search: customerSearch || undefined,
    limit: 30,
    page: 1,
  });
  const customerOptions = customerPage?.items || [];
  const user = storage.getUser();
  const isAdmin = user?.role === 'ADMIN' || user?.role === 'SUPERADMIN';

  const agentByName = useMemo(() => {
    const map = new Map<string, AgentData>();
    agentData.forEach((a) => map.set(a.nama.trim().toLowerCase(), a));
    return map;
  }, [agentData]);

  const feeByPenjualanId = useMemo(() => {
    const map = new Map<number, FeeAgentData>();
    feeData.forEach((f) => map.set(f.penjualanId, f));
    return map;
  }, [feeData]);

  const resolveClosingStatus = (row: any) => {
    const matched = row.agent
      ? agentByName.get(String(row.agent).trim().toLowerCase())
      : undefined;
    const commercial = matched
      ? resolveAgentForPencairan(matched, perusahaanList)
      : null;
    const feeRecord = row.dbId ? feeByPenjualanId.get(row.dbId) : undefined;
    return getBatalClosingPencairanStatus(commercial, {
      status: row.status,
      bookingFeeLunasBatal: row.bookingFeeLunasBatal,
      tagihan: row.tagihan,
    }, feeRecord);
  };
  const resetCreateForm = () => {
    setCreateForm({
      customerId: '',
      blok: '',
      nomorUnit: '',
      agent: '',
      alasanBatal: '',
      bookingFeeLunasBatal: true,
    });
    setCustomerSearch('');
  };
  const handleOpenCreate = () => {
    resetCreateForm();
    setIsCreateModalOpen(true);
  };
  const handleCreateSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!createForm.customerId) {
      toast.error(t('management:batal.validation.customerRequired'));
      return;
    }
    if (!createForm.blok.trim() || !createForm.nomorUnit.trim()) {
      toast.error(t('management:batal.validation.blokUnitRequired'));
      return;
    }
    if (!createForm.agent.trim()) {
      toast.error(t('management:batal.validation.agentRequired'));
      return;
    }
    const confirmed = await confirm({
      title: t('management:batal.createModal.confirmTitle'),
      message: t('management:batal.createModal.confirmMsg', {
        blok: createForm.blok.trim(),
        unit: createForm.nomorUnit.trim(),
      }),
      confirmLabel: t('management:batal.createModal.submitBtn'),
    });
    if (!confirmed) return;
    try {
      await createBatalMutation.mutateAsync({
        customerId: Number(createForm.customerId),
        blok: createForm.blok.trim(),
        nomorUnit: createForm.nomorUnit.trim(),
        agent: createForm.agent.trim(),
        alasanBatal: createForm.alasanBatal.trim() || undefined,
        bookingFeeLunasBatal: createForm.bookingFeeLunasBatal,
      });
      toast.success(t('management:batal.messages.createSuccess'));
      setIsCreateModalOpen(false);
      resetCreateForm();
      setActiveTab('refund');
    } catch (error: any) {
      const { message } = handleApiError(error);
      toast.error(message ?? '');
    }
  };
  const handleOpenEdit = (row: any) => {
    setSelectedPenjualan(row);
    setEditAgent(row.agent || '');
    setEditBookingFeeLunas(inferBookingFeePaid(row));
    setIsEditModalOpen(true);
  };
  const handleEditSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedPenjualan) return;
    if (!editAgent.trim()) {
      toast.error(t('management:batal.validation.agentRequired'));
      return;
    }
    try {
      await updateBatalMutation.mutateAsync({
        id: selectedPenjualan.noTransaksi,
        data: {
          agent: editAgent.trim(),
          bookingFeeLunasBatal: editBookingFeeLunas,
        },
      });
      toast.success(t('management:batal.messages.editSuccess'));
      setIsEditModalOpen(false);
      setSelectedPenjualan(null);
    } catch (error: any) {
      const { message } = handleApiError(error);
      toast.error(message ?? '');
    }
  };
  const handleApproveReject = async (id: number, isApproved: boolean) => {
    const ok = await confirm({
      title: isApproved
        ? t('management:batal.confirmApproveTitle')
        : t('management:batal.confirmRejectTitle'),
      message: isApproved
        ? t('management:batal.confirmApproveMsg')
        : t('management:batal.confirmRejectMsg'),
      variant: isApproved ? 'default' : 'danger',
      confirmLabel: isApproved ? t('common:actions.approve') : t('common:actions.reject'),
    });
    if (!ok) return;
    try {
      await approveMutation.mutateAsync({ id, isApproved });
      toast.success(
        isApproved
          ? t('management:batal.messages.approvedSuccess')
          : t('management:batal.messages.rejectedSuccess'),
      );
    } catch (error: any) {
      const { message } = handleApiError(error);
      toast.error(message ?? '');
    }
  };
  const columnsApproval = [
    {
      header: t('management:batal.cols.requestDate'),
      accessor: 'createdAt',
      render: (val: string) => <span className="tabular-nums">{formatDateLocale(val)}</span>,
    },
    {
      header: t('management:batal.cols.customer'),
      accessor: 'penjualan',
      render: (val: any) => (
        <div>
          <p className="font-semibold text-[var(--lk-ink)]">{val?.customer?.nama}</p>
          <p className="font-mono text-xs text-[var(--lk-ink-muted)]">Trx: {val?.noTransaksi}</p>
        </div>
      ),
    },
    {
      header: t('management:batal.cols.kavling'),
      accessor: 'penjualan',
      render: (val: any) => (
        <span className="font-mono text-xs font-semibold">
          Blok {val?.kavling?.blok}-{val?.kavling?.nomorUnit}
        </span>
      ),
    },
    {
      header: t('management:batal.cols.reason'),
      accessor: 'alasan',
      render: (val: string) => <span className="text-sm italic text-[var(--lk-ink-muted)]">{val}</span>,
    },
    {
      header: t('management:batal.cols.requestedBy'),
      accessor: 'requestedBy',
      render: (val: any) => (val ? <span className="font-medium text-[var(--lk-ink)]">{val.nama}</span> : '-'),
    },
    {
      header: t('management:batal.cols.status'),
      accessor: 'status',
      render: (val: string, row: any) => {
        if (val === 'PENDING') {
          return (
            <span className="inline-flex w-fit items-center gap-1 rounded-full border border-[#F3D4A8] bg-[#FEF4E6] px-2.5 py-0.5 text-xs font-semibold text-[#9E5810]">
              <Clock size={12} /> {t('management:batal.status.pending')}
            </span>
          );
        }
        if (val === 'APPROVED') {
          return (
            <div className="flex flex-col">
              <span className="inline-flex w-fit items-center gap-1 rounded-full border border-[#B8DFCA] bg-[#E8F5EE] px-2.5 py-0.5 text-xs font-semibold text-[#1B6B4F]">
                <CheckCircle2 size={12} /> {t('management:batal.status.approved')}
              </span>
              <span className="mt-1 text-[11px] text-[var(--lk-ink-subtle)]">
                {t('management:batal.byUser', { name: row.approvedBy?.nama || 'Admin' })}
              </span>
            </div>
          );
        }
        return (
          <div className="flex flex-col">
            <span className="inline-flex w-fit items-center gap-1 rounded-full border border-[#F2C0BC] bg-[#FCECEB] px-2.5 py-0.5 text-xs font-semibold text-[#B43C32]">
              <XCircle size={12} /> {t('management:batal.status.rejected')}
            </span>
            <span className="mt-1 text-[11px] text-[var(--lk-ink-subtle)]">
              {t('management:batal.byUser', { name: row.approvedBy?.nama || 'Admin' })}
            </span>
          </div>
        );
      },
    },
    {
      header: t('management:batal.cols.adminActions'),
      accessor: 'id',
      render: (_: any, row: any) => {
        if (row.status === 'PENDING' && isAdmin) {
          return (
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => handleApproveReject(row.id, true)}
                disabled={approveMutation.isPending}
                className="cursor-pointer rounded-[8px] bg-[#1B6B4F] p-1.5 text-white transition-colors hover:opacity-90 disabled:opacity-50"
                title={t('management:batal.approveTitle')}
                aria-label={t('management:batal.approveTitle')}
              >
                <Check size={16} />
              </button>
              <button
                type="button"
                onClick={() => handleApproveReject(row.id, false)}
                disabled={approveMutation.isPending}
                className="cursor-pointer rounded-[8px] bg-[#B43C32] p-1.5 text-white transition-colors hover:opacity-90 disabled:opacity-50"
                title={t('management:batal.rejectTitle')}
                aria-label={t('management:batal.rejectTitle')}
              >
                <X size={16} />
              </button>
            </div>
          );
        }
        return <span className="text-xs text-[var(--lk-ink-subtle)]">-</span>;
      },
    },
  ];
  const canceledTransactions = useMemo(() => {
    return penjualanData.filter((p: any) => p.status === 'BATAL');
  }, [penjualanData]);
  const columnsRefund = [
    {
      header: t('management:batal.cols.cancelDate'),
      accessor: 'updatedAt',
      render: (val: string) => <span className="tabular-nums">{formatDateLocale(val)}</span>,
    },
    {
      header: t('management:batal.cols.customerName'),
      accessor: 'nama',
      render: (val: string) => <span className="font-semibold text-[var(--lk-ink)]">{val}</span>,
    },
    {
      header: t('management:batal.cols.kavling'),
      accessor: 'blok',
      render: (_: any, row: any) => (
        <span className="font-mono text-xs font-semibold">
          Blok {row.blok}-{row.nomorUnit}
        </span>
      ),
    },
    {
      header: t('management:batal.cols.totalPaid'),
      accessor: 'tagihan',
      render: (_: any, row: any) => {
        const tagihanLunas = (row.tagihan || []).filter((t: any) => t.status === 'LUNAS');
        const total = tagihanLunas.reduce((acc: number, curr: any) => acc + Number(curr.nominal), 0);
        return <span className="font-bold tabular-nums text-[var(--lk-ink)]">{formatCurrencyIdr(total)}</span>;
      },
    },
    {
      header: t('management:batal.cols.agent'),
      accessor: 'agent',
      render: (val: string) => <span className="font-medium text-[var(--lk-ink)]">{val || '-'}</span>,
    },
    {
      header: t('management:batal.cols.bookingFee'),
      accessor: 'bookingFeeLunasBatal',
      render: (_: any, row: any) => {
        const paid = inferBookingFeePaid(row);
        return paid ? (
          <span className="inline-flex items-center gap-1 rounded-full border border-[#B8DFCA] bg-[#E8F5EE] px-2.5 py-0.5 text-[11px] font-semibold text-[#1B6B4F]">
            <CheckCircle2 size={12} /> {t('management:batal.bookingPaid')}
          </span>
        ) : (
          <span className="inline-flex items-center gap-1 rounded-full border border-[#D7D2C7] bg-[#EFECE5] px-2.5 py-0.5 text-[11px] font-semibold text-[#4E5753]">
            {t('management:batal.bookingUnpaid')}
          </span>
        );
      },
    },
    {
      header: t('management:batal.cols.status'),
      accessor: 'status',
      render: (val: string) => (
        <span className="inline-flex rounded-full border border-[#F2C0BC] bg-[#FCECEB] px-2.5 py-0.5 text-[11px] font-semibold text-[#B43C32]">
          {getEnumLabel('penjualanStatus', val)}
        </span>
      ),
    },
    {
      header: t('common:table.actions'),
      accessor: 'noTransaksi',
      render: (_: any, row: any) => (
        <button
          type="button"
          onClick={() => handleOpenEdit(row)}
          className="inline-flex cursor-pointer items-center gap-1.5 rounded-[10px] border bg-[var(--lk-surface)] px-3 py-1.5 text-xs font-semibold text-[var(--lk-ink)] transition-colors hover:bg-[var(--lk-surface-muted)]"
          style={{ borderColor: 'var(--lk-border)' }}
          title={t('management:batal.editTitle')}
        >
          <Pencil size={14} /> {t('common:actions.edit')}
        </button>
      ),
    },
  ];
  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      if (!file.type.startsWith('image/') && file.type !== 'application/pdf') {
        toast.error(t('management:batal.validation.invalidFileType'));
        e.target.value = '';
        return;
      }
      setRefundFile(file);
    }
  };
  const handleRefundSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!refundFile || !selectedTagihan) {
      toast.error(t('management:batal.validation.refundFileRequired'));
      return;
    }
    try {
      await uploadRefundMutation.mutateAsync({
        id: selectedTagihan.id,
        file: refundFile,
      });
      toast.success(t('management:batal.messages.refundUploadSuccess'));
      setIsRefundModalOpen(false);
      setRefundFile(null);
      setSelectedTagihan(null);
    } catch (error: any) {
      const { message } = handleApiError(error);
      toast.error(message ?? '');
    }
  };
  const expandedRowRenderRefund = (row: any) => {
    const tagihanLunas = (row.tagihan || []).filter((t: any) => t.status === 'LUNAS');
    const closingStatus = resolveClosingStatus(row);
    const closingToneClass =
      closingStatus.tone === 'success'
        ? 'text-[#1B6B4F]'
        : closingStatus.tone === 'warning'
          ? 'text-[#9E5810]'
          : 'text-[var(--lk-ink-muted)]';
    return (
      <div
        className="rounded-[14px] border bg-[var(--lk-surface)] p-5"
        style={{ borderColor: 'var(--lk-border)' }}
      >
        <div
          className="mb-4 flex flex-col items-start justify-between gap-4 border-b pb-3 md:flex-row md:items-center"
          style={{ borderColor: 'var(--lk-border)' }}
        >
          <div>
            <h4 className="flex items-center gap-2 text-sm font-bold text-[var(--lk-ink)]">
              <Ban size={16} className="text-[#B43C32]" /> {t('management:batal.expanded.reasonTitle')}
            </h4>
            <p className="mt-1 text-sm text-[var(--lk-ink-muted)]">
              {row.alasanBatal || t('management:batal.expanded.noReason')}
            </p>
          </div>
          <div className="text-left text-sm md:text-right">
            <p className="text-[var(--lk-ink-muted)]">
              {t('management:batal.cols.agent')}:{' '}
              <span className="font-bold text-[var(--lk-ink)]">{row.agent || '-'}</span>
            </p>
            <p className="mt-1 text-[var(--lk-ink-muted)]">
              {t('management:batal.expanded.closingFeeLabel')}{' '}
              <span className={`font-semibold ${closingToneClass}`}>{closingStatus.message}</span>
            </p>
          </div>
        </div>
        <h4 className="mb-3 mt-4 text-xs font-bold uppercase tracking-wider text-[var(--lk-ink-subtle)]">
          {t('management:batal.expanded.refundableTitle')}
        </h4>
        {tagihanLunas.length > 0 ? (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead
                className="text-xs uppercase text-[var(--lk-ink-muted)]"
                style={{ backgroundColor: 'var(--lk-surface-muted)' }}
              >
                <tr>
                  <th className="rounded-l-lg px-4 py-3 font-semibold">{t('management:batal.expanded.colItem')}</th>
                  <th className="px-4 py-3 font-semibold">{t('management:batal.expanded.colPayDate')}</th>
                  <th className="px-4 py-3 text-right font-semibold">{t('management:batal.expanded.colNominal')}</th>
                  <th className="px-4 py-3 text-center font-semibold">{t('management:batal.expanded.colStatus')}</th>
                  <th className="rounded-r-lg px-4 py-3 text-center font-semibold">{t('common:table.actions')}</th>
                </tr>
              </thead>
              <tbody className="divide-y" style={{ borderColor: 'var(--lk-border)' }}>
                {tagihanLunas.map((tagihan: any) => (
                  <tr key={tagihan.id} className="transition-colors hover:bg-[var(--lk-surface-muted)]/60">
                    <td className="px-4 py-3 font-semibold text-[var(--lk-ink)]">{tagihan.pembayaran}</td>
                    <td className="px-4 py-3 tabular-nums text-[var(--lk-ink-muted)]">
                      {formatDateLocale(tagihan.updatedAt)}
                    </td>
                    <td className="px-4 py-3 text-right font-bold tabular-nums text-[var(--lk-ink)]">
                      {formatCurrencyIdr(tagihan.nominal)}
                    </td>
                    <td className="px-4 py-3 text-center">
                      {tagihan.isRefunded ? (
                        <span className="inline-flex items-center gap-1 rounded-full border border-[#B8DFCA] bg-[#E8F5EE] px-2.5 py-0.5 text-[11px] font-semibold text-[#1B6B4F]">
                          <CheckCircle2 size={12} /> {t('management:batal.expanded.refunded')}
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 rounded-full border border-[#F3D4A8] bg-[#FEF4E6] px-2.5 py-0.5 text-[11px] font-semibold text-[#9E5810]">
                          <AlertCircle size={12} /> {t('management:batal.expanded.notRefunded')}
                        </span>
                      )}
                    </td>
                    <td className="px-4 py-3 text-center">
                      {tagihan.isRefunded ? (
                        <button
                          type="button"
                          onClick={() => setPreviewImage(tagihan.fileBuktiRefund)}
                          className="inline-flex w-full cursor-pointer items-center justify-center gap-1.5 rounded-[10px] border bg-[var(--lk-surface)] px-3 py-1.5 text-xs font-semibold text-[var(--lk-ink)] transition-colors hover:bg-[var(--lk-surface-muted)]"
                          style={{ borderColor: 'var(--lk-border)' }}
                        >
                          <Eye size={14} /> {t('management:batal.expanded.viewProof')}
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={() => {
                            setSelectedTagihan(tagihan);
                            setRefundFile(null);
                            setIsRefundModalOpen(true);
                          }}
                          className="inline-flex w-full cursor-pointer items-center justify-center gap-1.5 rounded-[10px] bg-[var(--lk-primary)] px-3 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-[var(--lk-primary-hover)]"
                        >
                          <FileUp size={14} /> {t('management:batal.expanded.processRefund')}
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <div
            className="rounded-[12px] border border-dashed py-6 text-center"
            style={{ backgroundColor: 'var(--lk-surface-muted)', borderColor: 'var(--lk-border-strong)' }}
          >
            <p className="text-sm italic text-[var(--lk-ink-muted)]">{t('management:batal.expanded.emptyPaid')}</p>
          </div>
        )}
      </div>
    );
  };
  if (loadingPengajuan || loadingPenjualan) return <PageLoader />;
  return (
    <div className="space-y-6">
      <div
        className="mb-6 flex overflow-x-auto rounded-t-[14px] border-b bg-[var(--lk-surface)] p-2 hide-scrollbar"
        style={{ borderColor: 'var(--lk-border)' }}
      >
        <button
          type="button"
          onClick={() => setActiveTab('refund')}
          className={`cursor-pointer whitespace-nowrap border-b-2 px-6 py-3 text-sm font-semibold transition-colors ${
            activeTab === 'refund'
              ? 'border-[var(--lk-primary)] text-[var(--lk-primary)]'
              : 'border-transparent text-[var(--lk-ink-muted)] hover:text-[var(--lk-ink)]'
          }`}
        >
          {t('management:batal.tabs.refund')}
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('pengajuan')}
          className={`cursor-pointer whitespace-nowrap border-b-2 px-6 py-3 text-sm font-semibold transition-colors ${
            activeTab === 'pengajuan'
              ? 'border-[var(--lk-primary)] text-[var(--lk-primary)]'
              : 'border-transparent text-[var(--lk-ink-muted)] hover:text-[var(--lk-ink)]'
          }`}
        >
          {t('management:batal.tabs.approval')}
        </button>
      </div>
      {activeTab === 'pengajuan' && (
        <DataTable
          title={t('management:batal.approvalTableTitle')}
          columns={columnsApproval}
          data={pengajuanList}
        />
      )}
      {activeTab === 'refund' && (
        <div className="space-y-4">
          {isAdmin && (
            <div className="flex justify-end">
              <button
                type="button"
                onClick={handleOpenCreate}
                className="inline-flex cursor-pointer items-center gap-2 rounded-[10px] bg-[var(--lk-primary)] px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-[var(--lk-primary-hover)]"
              >
                <Plus size={16} /> {t('management:batal.addBtn')}
              </button>
            </div>
          )}
          <DataTable
            title={t('management:batal.refundTableTitle')}
            columns={columnsRefund}
            data={canceledTransactions}
            expandedRowRender={expandedRowRenderRefund}
          />
        </div>
      )}
      <Modal
        isOpen={isCreateModalOpen}
        onClose={() => {
          setIsCreateModalOpen(false);
          resetCreateForm();
        }}
        title={t('management:batal.createModal.title')}
      >
        <form onSubmit={handleCreateSubmit} className="space-y-5">
          <div className="rounded-[12px] border border-[#F3D4A8] bg-[#FEF4E6] p-4 text-sm leading-relaxed text-[#9E5810]">
            {t('management:batal.createModal.notice')}
          </div>
          <div className="space-y-2">
            <label className="text-xs font-bold uppercase tracking-wider text-[var(--lk-ink-muted)]">
              {t('management:batal.createModal.searchCustomer')}
            </label>
            <input
              type="text"
              value={customerSearch}
              onChange={(e) => setCustomerSearch(e.target.value)}
              placeholder={t('management:batal.createModal.customerSearchPlaceholder')}
              className="w-full rounded-[10px] border bg-[var(--lk-surface)] px-4 py-2.5 text-sm font-medium text-[var(--lk-ink)] focus:outline-none focus:ring-2 focus:ring-[var(--lk-primary)]"
              style={{ borderColor: 'var(--lk-border)' }}
            />
            <select
              value={createForm.customerId}
              onChange={(e) => {
                const id = e.target.value;
                const selected = customerOptions.find(
                  (c: { id: number }) => String(c.id) === id,
                );
                setCreateForm((f) => ({ ...f, customerId: id }));
                if (selected?.nama) setCustomerSearch(selected.nama);
              }}
              className="w-full rounded-[10px] border bg-[var(--lk-surface)] px-4 py-2.5 text-sm font-medium text-[var(--lk-ink)] focus:outline-none focus:ring-2 focus:ring-[var(--lk-primary)]"
              style={{ borderColor: 'var(--lk-border)' }}
              required
            >
              <option value="">{t('management:batal.createModal.selectCustomer')}</option>
              {customerOptions.map((c: { id: number; nama: string; nikKtp: string }) => (
                <option key={c.id} value={c.id}>
                  {c.nama} · {c.nikKtp}
                </option>
              ))}
            </select>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-2">
              <label className="text-xs font-bold uppercase tracking-wider text-[var(--lk-ink-muted)]">
                {t('management:batal.createModal.blok')}
              </label>
              <input
                type="text"
                value={createForm.blok}
                onChange={(e) => setCreateForm((f) => ({ ...f, blok: e.target.value }))}
                placeholder={t('management:batal.createModal.blokPlaceholder')}
                className="w-full rounded-[10px] border bg-[var(--lk-surface)] px-4 py-2.5 text-sm font-medium text-[var(--lk-ink)] focus:outline-none focus:ring-2 focus:ring-[var(--lk-primary)]"
                style={{ borderColor: 'var(--lk-border)' }}
                required
              />
            </div>
            <div className="space-y-2">
              <label className="text-xs font-bold uppercase tracking-wider text-[var(--lk-ink-muted)]">
                {t('management:batal.createModal.unit')}
              </label>
              <input
                type="text"
                value={createForm.nomorUnit}
                onChange={(e) => setCreateForm((f) => ({ ...f, nomorUnit: e.target.value }))}
                placeholder={t('management:batal.createModal.unitPlaceholder')}
                className="w-full rounded-[10px] border bg-[var(--lk-surface)] px-4 py-2.5 text-sm font-medium text-[var(--lk-ink)] focus:outline-none focus:ring-2 focus:ring-[var(--lk-primary)]"
                style={{ borderColor: 'var(--lk-border)' }}
                required
              />
            </div>
          </div>
          <div className="space-y-2">
            <label className="text-xs font-bold uppercase tracking-wider text-[var(--lk-ink-muted)]">
              {t('management:batal.createModal.agent')}
            </label>
            <select
              value={createForm.agent}
              onChange={(e) => setCreateForm((f) => ({ ...f, agent: e.target.value }))}
              className="w-full rounded-[10px] border bg-[var(--lk-surface)] px-4 py-2.5 text-sm font-medium text-[var(--lk-ink)] focus:outline-none focus:ring-2 focus:ring-[var(--lk-primary)]"
              style={{ borderColor: 'var(--lk-border)' }}
              required
            >
              <option value="">{t('management:batal.createModal.selectAgent')}</option>
              {agentData.map((agent: { id: number; nama: string }) => (
                <option key={agent.id} value={agent.nama}>
                  {agent.nama}
                </option>
              ))}
            </select>
          </div>
          <div className="space-y-2">
            <label className="text-xs font-bold uppercase tracking-wider text-[var(--lk-ink-muted)]">
              {t('management:batal.createModal.reason')}
            </label>
            <textarea
              value={createForm.alasanBatal}
              onChange={(e) => setCreateForm((f) => ({ ...f, alasanBatal: e.target.value }))}
              rows={2}
              placeholder={t('management:batal.createModal.reasonPlaceholder')}
              className="w-full resize-none rounded-[10px] border bg-[var(--lk-surface)] px-4 py-2.5 text-sm font-medium text-[var(--lk-ink)] focus:outline-none focus:ring-2 focus:ring-[var(--lk-primary)]"
              style={{ borderColor: 'var(--lk-border)' }}
            />
          </div>
          <label
            className="flex cursor-pointer items-start gap-3 rounded-[12px] border bg-[var(--lk-surface)] p-4 transition hover:bg-[var(--lk-surface-muted)]"
            style={{ borderColor: 'var(--lk-border)' }}
          >
            <input
              type="checkbox"
              checked={createForm.bookingFeeLunasBatal}
              onChange={(e) => setCreateForm((f) => ({ ...f, bookingFeeLunasBatal: e.target.checked }))}
              className="mt-1 h-4 w-4 rounded border-[var(--lk-border-strong)] accent-[var(--lk-primary)]"
            />
            <div>
              <p className="text-sm font-semibold text-[var(--lk-ink)]">
                {t('management:batal.createModal.bookingPaidLabel')}
              </p>
              <p className="mt-1 text-xs leading-relaxed text-[var(--lk-ink-muted)]">
                {t('management:batal.createModal.bookingPaidDesc')}
              </p>
            </div>
          </label>
          <div
            className="flex justify-end gap-3 border-t pt-4"
            style={{ borderColor: 'var(--lk-border)' }}
          >
            <button
              type="button"
              onClick={() => {
                setIsCreateModalOpen(false);
                resetCreateForm();
              }}
              disabled={createBatalMutation.isPending}
              className="cursor-pointer rounded-[10px] border bg-[var(--lk-surface)] px-5 py-2 text-sm font-semibold text-[var(--lk-ink-muted)] transition-colors hover:bg-[var(--lk-surface-muted)] disabled:opacity-50"
              style={{ borderColor: 'var(--lk-border)' }}
            >
              {t('common:actions.cancel')}
            </button>
            <button
              type="submit"
              disabled={createBatalMutation.isPending}
              className="cursor-pointer rounded-[10px] bg-[var(--lk-primary)] px-6 py-2 text-sm font-semibold text-white transition-colors hover:bg-[var(--lk-primary-hover)] disabled:opacity-50"
            >
              {createBatalMutation.isPending
                ? t('management:batal.createModal.savingBtn')
                : t('management:batal.createModal.submitBtn')}
            </button>
          </div>
        </form>
      </Modal>
      <Modal
        isOpen={isEditModalOpen}
        onClose={() => setIsEditModalOpen(false)}
        title={t('management:batal.editModal.title')}
      >
        <form onSubmit={handleEditSubmit} className="space-y-5">
          {selectedPenjualan && (
            <div
              className="rounded-[12px] border p-4 text-sm"
              style={{ backgroundColor: 'var(--lk-surface-muted)', borderColor: 'var(--lk-border)' }}
            >
              <p className="font-bold text-[var(--lk-ink)]">{selectedPenjualan.nama}</p>
              <p className="mt-1 font-mono text-xs text-[var(--lk-ink-muted)]">
                {selectedPenjualan.noTransaksi} · Blok {selectedPenjualan.blok}-{selectedPenjualan.nomorUnit}
              </p>
            </div>
          )}
          <div className="space-y-2">
            <label className="text-xs font-bold uppercase tracking-wider text-[var(--lk-ink-muted)]">
              {t('management:batal.createModal.agent')}
            </label>
            <select
              value={editAgent}
              onChange={(e) => setEditAgent(e.target.value)}
              className="w-full rounded-[10px] border bg-[var(--lk-surface)] px-4 py-2.5 text-sm font-medium text-[var(--lk-ink)] focus:outline-none focus:ring-2 focus:ring-[var(--lk-primary)]"
              style={{ borderColor: 'var(--lk-border)' }}
              required
            >
              <option value="">{t('management:batal.createModal.selectAgent')}</option>
              {agentData.map((agent: { id: number; nama: string }) => (
                <option key={agent.id} value={agent.nama}>
                  {agent.nama}
                </option>
              ))}
            </select>
          </div>
          <label
            className="flex cursor-pointer items-start gap-3 rounded-[12px] border bg-[var(--lk-surface)] p-4 transition hover:bg-[var(--lk-surface-muted)]"
            style={{ borderColor: 'var(--lk-border)' }}
          >
            <input
              type="checkbox"
              checked={editBookingFeeLunas}
              onChange={(e) => setEditBookingFeeLunas(e.target.checked)}
              className="mt-1 h-4 w-4 rounded border-[var(--lk-border-strong)] accent-[var(--lk-primary)]"
            />
            <div>
              <p className="text-sm font-semibold text-[var(--lk-ink)]">
                {t('management:batal.createModal.bookingPaidLabel')}
              </p>
              <p className="mt-1 text-xs leading-relaxed text-[var(--lk-ink-muted)]">
                {t('management:batal.editModal.bookingPaidDesc')}
              </p>
            </div>
          </label>
          <div
            className="flex justify-end gap-3 border-t pt-4"
            style={{ borderColor: 'var(--lk-border)' }}
          >
            <button
              type="button"
              onClick={() => setIsEditModalOpen(false)}
              disabled={updateBatalMutation.isPending}
              className="cursor-pointer rounded-[10px] border bg-[var(--lk-surface)] px-5 py-2 text-sm font-semibold text-[var(--lk-ink-muted)] transition-colors hover:bg-[var(--lk-surface-muted)] disabled:opacity-50"
              style={{ borderColor: 'var(--lk-border)' }}
            >
              {t('common:actions.cancel')}
            </button>
            <button
              type="submit"
              disabled={updateBatalMutation.isPending}
              className="cursor-pointer rounded-[10px] bg-[var(--lk-primary)] px-6 py-2 text-sm font-semibold text-white transition-colors hover:bg-[var(--lk-primary-hover)] disabled:opacity-50"
            >
              {updateBatalMutation.isPending
                ? t('management:batal.createModal.savingBtn')
                : t('management:batal.editModal.saveBtn')}
            </button>
          </div>
        </form>
      </Modal>
      <Modal
        isOpen={isRefundModalOpen}
        onClose={() => setIsRefundModalOpen(false)}
        title={t('management:batal.refundModal.title')}
      >
        <form onSubmit={handleRefundSubmit} className="space-y-5">
          <div
            className="rounded-[12px] border p-4"
            style={{ backgroundColor: 'var(--lk-primary-soft)', borderColor: 'var(--lk-border)' }}
          >
            <p className="mb-1 text-[11px] font-bold uppercase tracking-wider text-[var(--lk-primary)]">
              {t('management:batal.refundModal.itemLabel')}
            </p>
            <p className="mb-1 text-sm font-bold text-[var(--lk-ink)]">{selectedTagihan?.pembayaran}</p>
            <p className="text-lg font-bold tabular-nums text-[var(--lk-primary)]">
              {formatCurrencyIdr(selectedTagihan?.nominal || 0)}
            </p>
          </div>
          <div className="space-y-2">
            <p className="text-xs font-medium leading-relaxed text-[var(--lk-ink-muted)]">
              {t('management:batal.refundModal.description', {
                item: selectedTagihan?.pembayaran || '',
              })}
            </p>
            <FileInput
              label={t('management:batal.refundModal.fileLabel')}
              accept="image/*,application/pdf"
              onChange={handleFileChange}
              required
            />
            {refundFile && (
              <p className="rounded-[10px] border border-[#B8DFCA] bg-[#E8F5EE] p-2 text-xs font-semibold text-[#1B6B4F]">
                {t('management:batal.refundModal.fileReady', { name: refundFile.name })}
              </p>
            )}
          </div>
          <div
            className="flex justify-end gap-3 border-t pt-4"
            style={{ borderColor: 'var(--lk-border)' }}
          >
            <button
              type="button"
              onClick={() => setIsRefundModalOpen(false)}
              disabled={uploadRefundMutation.isPending}
              className="cursor-pointer rounded-[10px] border bg-[var(--lk-surface)] px-5 py-2 text-sm font-semibold text-[var(--lk-ink-muted)] transition-colors hover:bg-[var(--lk-surface-muted)] disabled:opacity-50"
              style={{ borderColor: 'var(--lk-border)' }}
            >
              {t('common:actions.cancel')}
            </button>
            <button
              type="submit"
              disabled={uploadRefundMutation.isPending || !refundFile}
              className="cursor-pointer rounded-[10px] bg-[var(--lk-primary)] px-6 py-2 text-sm font-semibold text-white transition-colors hover:bg-[var(--lk-primary-hover)] disabled:opacity-50"
            >
              {uploadRefundMutation.isPending
                ? t('management:batal.refundModal.submittingBtn')
                : t('management:batal.refundModal.submitBtn')}
            </button>
          </div>
        </form>
      </Modal>
      <FilePreviewModal
        isOpen={!!previewImage}
        onClose={() => setPreviewImage(null)}
        url={previewImage}
        title={t('management:batal.refundModal.previewTitle')}
      />
    </div>
  );
};
export default BatalTransaksi;