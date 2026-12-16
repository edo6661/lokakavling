/* eslint-disable @typescript-eslint/no-explicit-any */
import React, { useState, useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import DataTable from '../../components/shared/DataTable';
import Modal from '../../components/shared/Modal';
import Select from '../../components/shared/Select';
import Input from '../../components/shared/Input';
import PageLoader from '../PageLoader';
import { formatCurrencyIdr, formatDateLocale } from '../../utils/i18nFormatters';
import { ArrowRightLeft, Check, X, Clock, CheckCircle2, XCircle } from 'lucide-react';
import {
  useGetPenjualan,
  useGantiKavling,
  useGetPengajuanGantiKavling,
  useApproveGantiKavling,
} from '../../hooks/queries/usePenjualan';
import { useGetKavlings } from '../../hooks/queries/useKavling';
import { storage } from '../../utils/storage';
import { handleApiError } from '../../utils/errorHandler';
import { useToast } from '../../context/ToastContext';
import { useConfirm } from '../../context/ConfirmContext';

const GantiKavling = () => {
  const { t } = useTranslation(['management', 'common']);
  const toast = useToast();
  const confirm = useConfirm();
  const { data: penjualanResponse, isLoading: loadingPenjualan } = useGetPenjualan({ limit: 500 });
  const penjualanData = useMemo(() => penjualanResponse?.items ?? [], [penjualanResponse?.items]);
  const { data: kavlingResponse, isLoading: loadingKavling } = useGetKavlings({ limit: 500 });
  const { data: pengajuanList = [], isLoading: loadingPengajuan } = useGetPengajuanGantiKavling();

  const gantiKavlingMutation = useGantiKavling();
  const approveMutation = useApproveGantiKavling();

  const user = storage.getUser();
  const isAdmin = user?.role === 'ADMIN' || user?.role === 'SUPERADMIN';

  const [isModalOpen, setIsModalOpen] = useState(false);
  const [selectedTransaksi, setSelectedTransaksi] = useState<any>(null);
  const [formData, setFormData] = useState({ blokBaru: '', nomorUnitBaru: '', kavlingBaruId: '', alasan: '' });
  const [errors, setErrors] = useState<Record<string, string>>({});

  const eligiblePenjualan = useMemo(() => {
    return penjualanData.filter((p: any) => p.status === 'BOOKED' || p.status === 'PROSES');
  }, [penjualanData]);

  const availableKavlings = useMemo(() => {
    if (!kavlingResponse?.items) return [];
    return kavlingResponse.items.filter(k => k.status === 'AVAILABLE');
  }, [kavlingResponse]);

  const uniqueBloks = useMemo(() => {
    const bloks = availableKavlings.map(k => k.blok);
    return [...new Set(bloks)].sort((a, b) =>
      a.localeCompare(b, undefined, { numeric: true, sensitivity: 'base' })
    );
  }, [availableKavlings]);

  const availableUnits = useMemo(() => {
    if (!formData.blokBaru) return [];
    return availableKavlings.filter(k => k.blok === formData.blokBaru).map(k => k.nomorUnit).sort();
  }, [availableKavlings, formData.blokBaru]);

  const selectedKavlingInfo = useMemo(() => {
    return availableKavlings.find(k => k.blok === formData.blokBaru && k.nomorUnit === formData.nomorUnitBaru);
  }, [availableKavlings, formData.blokBaru, formData.nomorUnitBaru]);

  const handleApproveReject = async (id: number, isApproved: boolean) => {
    const ok = await confirm({
      title: isApproved
        ? t('management:gantiKavling.confirmApproveTitle')
        : t('management:gantiKavling.confirmRejectTitle'),
      message: isApproved
        ? t('management:gantiKavling.confirmApproveMsg')
        : t('management:gantiKavling.confirmRejectMsg'),
      variant: isApproved ? 'default' : 'danger',
      confirmLabel: isApproved ? t('common:actions.approve') : t('common:actions.reject'),
    });
    if (!ok) return;
    try {
      await approveMutation.mutateAsync({ id, isApproved });
      toast.success(
        isApproved
          ? t('management:gantiKavling.messages.approvedSuccess')
          : t('management:gantiKavling.messages.rejectedSuccess'),
      );
    } catch (error: any) {
      const { message } = handleApiError(error);
      toast.error(message ?? '');
    }
  };

  const columnsMaster = [
    {
      header: t('management:gantiKavling.cols.customer'),
      accessor: 'nama',
      render: (val: string) => <span className="font-semibold text-[var(--lk-ink)]">{val}</span>,
    },
    {
      header: t('management:gantiKavling.cols.blokUnit'),
      accessor: 'blok',
      render: (_: any, row: any) => (
        <span className="font-mono text-xs font-semibold text-[var(--lk-ink)]">
          {row.blok}-{row.nomorUnit}
        </span>
      ),
    },
    {
      header: t('management:gantiKavling.cols.date'),
      accessor: 'tanggal',
      render: (val: string) => <span className="tabular-nums">{formatDateLocale(val)}</span>,
    },
    {
      header: t('common:table.actions'),
      accessor: 'id',
      render: (_: any, row: any) => (
        <button
          type="button"
          onClick={() => {
            setSelectedTransaksi(row);
            setFormData({ blokBaru: '', nomorUnitBaru: '', kavlingBaruId: '', alasan: '' });
            setErrors({});
            setIsModalOpen(true);
          }}
          className="inline-flex cursor-pointer items-center gap-2 rounded-[10px] bg-[var(--lk-primary)] px-3 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-[var(--lk-primary-hover)]"
        >
          <ArrowRightLeft size={14} /> {t('management:gantiKavling.requestBtn')}
        </button>
      ),
    },
  ];

  const columnsHistory = [
    {
      header: t('management:gantiKavling.cols.customer'),
      accessor: 'penjualan',
      render: (val: any) => <span className="font-semibold text-[var(--lk-ink)]">{val?.customer?.nama}</span>,
    },
    {
      header: t('management:gantiKavling.cols.fromKavling'),
      accessor: 'kavlingLama',
      render: (val: any) => (
        <span className="font-mono text-xs font-semibold text-[#B43C32]">
          {t('management:gantiKavling.blockPrefix', { code: `${val?.blok}-${val?.nomorUnit}` })}
        </span>
      ),
    },
    {
      header: t('management:gantiKavling.cols.toKavling'),
      accessor: 'kavlingBaru',
      render: (val: any) => (
        <span className="font-mono text-xs font-semibold text-[#1B6B4F]">
          {t('management:gantiKavling.blockPrefix', { code: `${val?.blok}-${val?.nomorUnit}` })}
        </span>
      ),
    },
    {
      header: t('management:gantiKavling.cols.requestDate'),
      accessor: 'createdAt',
      render: (val: string) => <span className="tabular-nums">{formatDateLocale(val)}</span>,
    },
    {
      header: t('management:gantiKavling.cols.reason'),
      accessor: 'alasan',
      render: (val: string) => <span className="text-xs italic text-[var(--lk-ink-muted)]">{val}</span>,
    },
    {
      header: t('management:gantiKavling.cols.requestedBy'),
      accessor: 'requestedBy',
      render: (val: any) =>
        val ? <span className="font-medium text-[var(--lk-ink)]">{val.username}</span> : '-',
    },
    {
      header: t('management:gantiKavling.cols.status'),
      accessor: 'status',
      render: (val: string, row: any) => {
        if (val === 'PENDING') {
          return (
            <span className="inline-flex w-fit items-center gap-1 rounded-full border border-[#F3D4A8] bg-[#FEF4E6] px-2.5 py-0.5 text-xs font-semibold text-[#9E5810]">
              <Clock size={12} /> {t('management:gantiKavling.status.pending')}
            </span>
          );
        }
        if (val === 'APPROVED') {
          return (
            <div className="flex flex-col">
              <span className="inline-flex w-fit items-center gap-1 rounded-full border border-[#B8DFCA] bg-[#E8F5EE] px-2.5 py-0.5 text-xs font-semibold text-[#1B6B4F]">
                <CheckCircle2 size={12} /> {t('management:gantiKavling.status.approved')}
              </span>
              <span className="mt-1 text-[11px] text-[var(--lk-ink-subtle)]">
                {t('management:gantiKavling.byUser', { name: row.approvedBy?.username || '-' })}
              </span>
            </div>
          );
        }
        return (
          <div className="flex flex-col">
            <span className="inline-flex w-fit items-center gap-1 rounded-full border border-[#F2C0BC] bg-[#FCECEB] px-2.5 py-0.5 text-xs font-semibold text-[#B43C32]">
              <XCircle size={12} /> {t('management:gantiKavling.status.rejected')}
            </span>
            <span className="mt-1 text-[11px] text-[var(--lk-ink-subtle)]">
              {t('management:gantiKavling.byUser', { name: row.approvedBy?.username || '-' })}
            </span>
          </div>
        );
      },
    },
    {
      header: t('common:table.actions'),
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
                title={t('management:gantiKavling.approveTitle')}
                aria-label={t('management:gantiKavling.approveTitle')}
              >
                <Check size={16} />
              </button>
              <button
                type="button"
                onClick={() => handleApproveReject(row.id, false)}
                disabled={approveMutation.isPending}
                className="cursor-pointer rounded-[8px] bg-[#B43C32] p-1.5 text-white transition-colors hover:opacity-90 disabled:opacity-50"
                title={t('management:gantiKavling.rejectTitle')}
                aria-label={t('management:gantiKavling.rejectTitle')}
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

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const newErrors: Record<string, string> = {};
    if (!formData.kavlingBaruId) newErrors.kavlingBaruId = t('management:gantiKavling.validation.unitRequired');
    if (formData.alasan.length < 5) newErrors.alasan = t('management:gantiKavling.validation.reasonRequired');

    if (Object.keys(newErrors).length > 0) {
      setErrors(newErrors);
      return;
    }

    try {
      await gantiKavlingMutation.mutateAsync({
        id: selectedTransaksi.id,
        data: { kavlingBaruId: Number(formData.kavlingBaruId), alasan: formData.alasan },
      });
      toast.success(t('management:gantiKavling.messages.submitSuccess'));
      setIsModalOpen(false);
    } catch (error: any) {
      const { message, errors: backendErrors } = handleApiError(error);
      if (backendErrors && Array.isArray(backendErrors)) {
        const fieldErrors: Record<string, string> = {};
        backendErrors.forEach((err: { field: string; message: string }) => {
          fieldErrors[err.field] = err.message;
        });
        setErrors(fieldErrors);
      } else {
        toast.error(message ?? '');
      }
    }
  };

  if (loadingPenjualan || loadingKavling || loadingPengajuan) return <PageLoader />;

  return (
    <div className="space-y-6">
      <div
        className="max-h-[450px] overflow-y-auto custom-scrollbar rounded-[14px] border bg-[var(--lk-surface)]"
        style={{ borderColor: 'var(--lk-border)' }}
      >
        <DataTable
          title={t('management:gantiKavling.selectTableTitle')}
          columns={columnsMaster}
          data={eligiblePenjualan}
        />
      </div>

      <div className="mt-6">
        <DataTable
          title={t('management:gantiKavling.historyTableTitle')}
          columns={columnsHistory}
          data={pengajuanList}
        />
      </div>

      <Modal
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        title={t('management:gantiKavling.modalTitle')}
      >
        {selectedTransaksi && (
          <form onSubmit={handleSubmit} className="space-y-6">
            <div
              className="rounded-[14px] border p-5"
              style={{ backgroundColor: 'var(--lk-surface-muted)', borderColor: 'var(--lk-border)' }}
            >
              <h4 className="mb-4 text-[11px] font-bold uppercase tracking-wider text-[var(--lk-ink-muted)]">
                {t('management:gantiKavling.form.currentSection')}
              </h4>
              <div className="grid grid-cols-1 gap-x-6 gap-y-4 md:grid-cols-2">
                <div>
                  <p className="mb-1 text-[11px] font-semibold uppercase text-[var(--lk-ink-subtle)]">
                    {t('management:gantiKavling.cols.customer')}
                  </p>
                  <p className="text-sm font-bold text-[var(--lk-ink)]">{selectedTransaksi.nama}</p>
                </div>
                <div>
                  <p className="mb-1 text-[11px] font-semibold uppercase text-[var(--lk-ink-subtle)]">
                    {t('management:gantiKavling.form.oldKavling')}
                  </p>
                  <p className="text-sm font-bold text-[#B43C32]">
                    {selectedTransaksi.perumahan} Blok {selectedTransaksi.blok}-{selectedTransaksi.nomorUnit}
                  </p>
                </div>
                <div>
                  <p className="mb-1 text-[11px] font-semibold uppercase text-[var(--lk-ink-subtle)]">
                    {t('management:gantiKavling.form.oldPrice')}
                  </p>
                  <p className="text-sm font-bold tabular-nums text-[var(--lk-ink)]">
                    {formatCurrencyIdr(selectedTransaksi.hargaJual)}
                  </p>
                </div>
              </div>
            </div>

            <div
              className="rounded-[14px] border p-5"
              style={{ backgroundColor: 'var(--lk-primary-soft)', borderColor: 'var(--lk-border)' }}
            >
              <h4 className="mb-4 flex items-center gap-2 text-[11px] font-bold uppercase tracking-wider text-[var(--lk-primary)]">
                <ArrowRightLeft size={14} /> {t('management:gantiKavling.form.newSection')}
              </h4>
              <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                <Select
                  label={t('management:gantiKavling.form.selectBlok')}
                  name="blokBaru"
                  value={formData.blokBaru}
                  onChange={(e) =>
                    setFormData({ ...formData, blokBaru: e.target.value, nomorUnitBaru: '', kavlingBaruId: '' })
                  }
                  options={[
                    { value: '', label: t('management:gantiKavling.form.blokPlaceholder') },
                    ...uniqueBloks.map((b) => ({ value: b, label: `${b}` })),
                  ]}
                />
                <Select
                  label={t('management:gantiKavling.form.selectUnit')}
                  name="nomorUnitBaru"
                  value={formData.nomorUnitBaru}
                  onChange={(e) => {
                    const unit = e.target.value;
                    const kav = availableKavlings.find(
                      (k) => k.blok === formData.blokBaru && k.nomorUnit === unit,
                    );
                    setFormData({
                      ...formData,
                      nomorUnitBaru: unit,
                      kavlingBaruId: kav?.id?.toString() || '',
                    });
                  }}
                  disabled={!formData.blokBaru}
                  options={[
                    { value: '', label: t('management:gantiKavling.form.unitPlaceholder') },
                    ...availableUnits.map((u) => ({ value: u, label: `${u}` })),
                  ]}
                  error={errors.kavlingBaruId}
                />
              </div>
              {selectedKavlingInfo && (
                <div
                  className="mt-5 grid grid-cols-1 gap-4 rounded-[12px] border bg-[var(--lk-surface)] p-4 md:grid-cols-2"
                  style={{ borderColor: 'var(--lk-border)' }}
                >
                  <div>
                    <p className="mb-0.5 text-[10px] font-semibold uppercase text-[var(--lk-ink-subtle)]">
                      {t('management:gantiKavling.form.perumahan')}
                    </p>
                    <p className="text-sm font-bold text-[var(--lk-ink)]">
                      {selectedKavlingInfo.perumahan?.nama || '-'}
                    </p>
                  </div>
                  <div>
                    <p className="mb-0.5 text-[10px] font-semibold uppercase text-[var(--lk-ink-subtle)]">
                      {t('management:gantiKavling.form.type')}
                    </p>
                    <p className="text-sm font-bold text-[var(--lk-ink)]">{selectedKavlingInfo.namaTipe}</p>
                  </div>
                  <div>
                    <p className="mb-0.5 text-[10px] font-semibold uppercase text-[var(--lk-ink-subtle)]">
                      {t('management:gantiKavling.form.landArea')}
                    </p>
                    <p className="text-sm font-bold tabular-nums text-[var(--lk-ink)]">
                      {selectedKavlingInfo.luasTanah} m²
                    </p>
                  </div>
                  <div>
                    <p className="mb-0.5 text-[10px] font-semibold uppercase text-[var(--lk-ink-subtle)]">
                      {t('management:gantiKavling.form.buildingArea')}
                    </p>
                    <p className="text-sm font-bold tabular-nums text-[var(--lk-ink)]">
                      {selectedKavlingInfo.luasBangunan} m²
                    </p>
                  </div>
                  <div>
                    <p className="mb-0.5 text-[10px] font-semibold uppercase text-[var(--lk-ink-subtle)]">
                      {t('management:gantiKavling.form.basePrice')}
                    </p>
                    <p className="text-sm font-bold tabular-nums text-[var(--lk-primary)]">
                      {formatCurrencyIdr(selectedKavlingInfo.hargaDasar)}
                    </p>
                  </div>
                  <div>
                    <p className="mb-0.5 text-[10px] font-semibold uppercase text-[var(--lk-ink-subtle)]">
                      {t('management:gantiKavling.form.bankAccount')}
                    </p>
                    <p className="text-xs font-bold text-[var(--lk-ink)]">
                      {selectedKavlingInfo.rekeningTujuan
                        ? `${selectedKavlingInfo.rekeningTujuan.namaBank} - ${selectedKavlingInfo.rekeningTujuan.noRekening}`
                        : t('management:gantiKavling.form.bankUnset')}
                    </p>
                    {selectedKavlingInfo.rekeningTujuan && (
                      <p className="text-[11px] font-medium text-[var(--lk-ink-muted)]">
                        a/n {selectedKavlingInfo.rekeningTujuan.atasNama}
                      </p>
                    )}
                  </div>
                </div>
              )}
            </div>

            <div className="px-1">
              <Input
                label={t('management:gantiKavling.form.reasonLabel')}
                name="alasan"
                value={formData.alasan}
                onChange={(e) => setFormData({ ...formData, alasan: e.target.value })}
                error={errors.alasan}
                placeholder={t('management:gantiKavling.form.reasonPlaceholder')}
              />
            </div>

            <div
              className="flex justify-end gap-3 border-t pt-4"
              style={{ borderColor: 'var(--lk-border)' }}
            >
              <button
                type="button"
                onClick={() => setIsModalOpen(false)}
                className="cursor-pointer rounded-[10px] border bg-[var(--lk-surface)] px-5 py-2 text-sm font-semibold text-[var(--lk-ink-muted)] transition-colors hover:bg-[var(--lk-surface-muted)]"
                style={{ borderColor: 'var(--lk-border)' }}
              >
                {t('common:actions.cancel')}
              </button>
              <button
                type="submit"
                disabled={gantiKavlingMutation.isPending || !formData.kavlingBaruId}
                className="cursor-pointer rounded-[10px] bg-[var(--lk-primary)] px-6 py-2 text-sm font-semibold text-white transition-colors hover:bg-[var(--lk-primary-hover)] disabled:opacity-50"
              >
                {gantiKavlingMutation.isPending
                  ? t('management:gantiKavling.form.submittingBtn')
                  : t('management:gantiKavling.form.submitBtn')}
              </button>
            </div>
          </form>
        )}
      </Modal>
    </div>
  );
};

export default GantiKavling;