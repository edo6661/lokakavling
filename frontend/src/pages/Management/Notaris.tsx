/* eslint-disable @typescript-eslint/no-explicit-any */
import React, { useState } from 'react';
import { Phone, MapPin, FileText } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import DataTable from '../../components/shared/DataTable';
import Modal from '../../components/shared/Modal';
import Input from '../../components/shared/Input';
import EmptyState from '../../components/shared/EmptyState';
import QueryErrorState from '../../components/shared/QueryErrorState';
import { useToast } from '../../context/ToastContext';
import { useConfirm } from '../../context/ConfirmContext';
import {
  useGetNotaris,
  useCreateNotaris,
  useUpdateNotaris,
  useDeleteNotaris,
} from '../../hooks/queries/useNotaris';
import type { NotarisData, CreateNotarisDTO, PicNotarisData } from '../../services/notaris.service';
import { handleApiError } from '../../utils/errorHandler';
import { formatCurrencyIdr } from '../../utils/i18nFormatters';

interface AjbDitanganiData {
  id: string;
  customer: string;
  kavling: string;
  biayaAjbTransaksi?: number;
}

type ExtendedNotarisData = NotarisData & {
  ajbDitangani?: AjbDitanganiData[];
};

interface NotarisFormState {
  id: number | '';
  nik: string;
  nomorKtp: string;
  nomorIjin: string;
  nama: string;
  noHp: string;
  alamat: string;
  namaBank: string;
  noRekening: string;
  atasNamaRekening: string;
  pics: PicNotarisData[];
}

const initialFormState: NotarisFormState = {
  id: '',
  nik: '',
  nomorKtp: '',
  nomorIjin: '',
  nama: '',
  noHp: '',
  alamat: '',
  namaBank: '',
  noRekening: '',
  atasNamaRekening: '',
  pics: [],
};

const Notaris = () => {
  const { t } = useTranslation(['management', 'common']);
  const toast = useToast();
  const confirm = useConfirm();

  const { data: notarisData = [], isLoading, isError, refetch } = useGetNotaris();
  const createMutation = useCreateNotaris();
  const updateMutation = useUpdateNotaris();
  const deleteMutation = useDeleteNotaris();

  const [isModalOpen, setIsModalOpen] = useState(false);
  const [formData, setFormData] = useState<NotarisFormState>(initialFormState);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [isEditing, setIsEditing] = useState(false);

  const [isDetailModalOpen, setIsDetailModalOpen] = useState(false);
  const [selectedNotarisDetail, setSelectedNotarisDetail] = useState<ExtendedNotarisData | null>(null);
  const [selectedAjb, setSelectedAjb] = useState<AjbDitanganiData | null>(null);

  const columns = [
    {
      header: t('management:notaris.cols.name'),
      accessor: 'nama',
      sortable: true,
      render: (val: string) => <span className="font-bold text-[#16221F]">{val}</span>,
    },
    {
      header: t('management:notaris.cols.phone'),
      accessor: 'noHp',
      render: (_: any, row: ExtendedNotarisData) => (
        <span className="tabular-nums text-[#52605C]">{row.noHp || '-'}</span>
      ),
    },
  ];

  const openDetailModal = (item: ExtendedNotarisData) => {
    setSelectedNotarisDetail(item);
    setIsDetailModalOpen(true);
  };

  const openModal = (item?: ExtendedNotarisData) => {
    if (item) {
      setFormData({
        id: item.id,
        nik: '',
        nama: item.nama,
        nomorKtp: item.nomorKtp || '',
        nomorIjin: item.nomorIjin || '',
        noHp: item.noHp || '',
        alamat: item.alamat || '',
        namaBank: item.namaBank || '',
        noRekening: item.noRekening || '',
        atasNamaRekening: item.atasNamaRekening || '',
        pics: item.pics || [],
      });
      setIsEditing(true);
    } else {
      setFormData(initialFormState);
      setIsEditing(false);
    }
    setErrors({});
    setIsModalOpen(true);
  };

  const closeModal = () => {
    setIsModalOpen(false);
    setFormData(initialFormState);
  };

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const { name, value } = e.target;
    setFormData((prev) => ({ ...prev, [name]: value }));
    if (errors[name]) {
      setErrors((prev) => {
        const newErrors = { ...prev };
        delete newErrors[name];
        return newErrors;
      });
    }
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
      pics: [...prev.pics, { nama: '', noHp: '', alamat: '' }],
    }));
  };

  const handleRemovePIC = (index: number) => {
    setFormData((prev) => ({
      ...prev,
      pics: prev.pics.filter((_, i) => i !== index),
    }));
  };

  const validateForm = () => {
    const newErrors: Record<string, string> = {};
    if (!formData.nama.trim()) newErrors.nama = t('management:notaris.validation.nameRequired');
    if (!formData.noHp.trim()) newErrors.noHp = t('management:notaris.validation.phoneRequired');
    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!validateForm()) return;

    const validPics = formData.pics.filter(
      (pic) => pic.nama.trim() !== '' && pic.noHp.trim() !== '',
    );

    const payload: CreateNotarisDTO = {
      nama: formData.nama,
      nomorKtp: formData.nomorKtp,
      nomorIjin: formData.nomorIjin,
      noHp: formData.noHp,
      alamat: formData.alamat,
      namaBank: formData.namaBank || undefined,
      noRekening: formData.noRekening || undefined,
      atasNamaRekening: formData.atasNamaRekening || undefined,
      biayaAjb: 0,
      pics: validPics,
    };

    try {
      if (isEditing && formData.id !== '') {
        await updateMutation.mutateAsync({ id: formData.id as number, data: payload });
        toast.success(t('management:notaris.messages.updateSuccess'));
      } else {
        await createMutation.mutateAsync(payload);
        toast.success(t('management:notaris.messages.createSuccess'));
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

  const handleDelete = async (item: ExtendedNotarisData) => {
    const ok = await confirm({
      variant: 'danger',
      message: t('management:notaris.messages.deleteConfirm', { name: item.nama }),
    });
    if (!ok) return;

    try {
      await deleteMutation.mutateAsync(item.id);
      toast.success(t('management:notaris.messages.deleteSuccess'));
    } catch (error: unknown) {
      toast.error(handleApiError(error).message || t('common:errors.unexpected'));
    }
  };

  if (isError) {
    return (
      <div className="max-w-[1600px] mx-auto py-8">
        <QueryErrorState onRetry={() => refetch()} />
      </div>
    );
  }

  return (
    <div className="max-w-[1600px] mx-auto space-y-6">
      <div className="bg-white rounded-[14px] border border-[#E2DDD3] px-5 py-4">
        <h1 className="font-heading text-xl sm:text-2xl font-bold text-[#16221F] tracking-tight">
          {t('management:notaris.title')}
        </h1>
        <p className="text-xs sm:text-sm text-[#52605C] mt-0.5 font-medium">
          {t('management:notaris.subtitle')}
        </p>
      </div>

      <DataTable
        title={t('management:notaris.title')}
        columns={columns}
        data={notarisData as ExtendedNotarisData[]}
        isLoading={isLoading}
        onAdd={() => openModal()}
        onDetail={(item) => openDetailModal(item as ExtendedNotarisData)}
        onEdit={(item) => openModal(item as ExtendedNotarisData)}
        onDelete={(item) => handleDelete(item as ExtendedNotarisData)}
      />

      {/* Form Modal */}
      <Modal
        isOpen={isModalOpen}
        onClose={closeModal}
        title={
          isEditing ? t('management:notaris.form.editTitle') : t('management:notaris.form.addTitle')
        }
      >
        <form onSubmit={handleSubmit} className="space-y-5">
          <div className="bg-[#F6F4EF]/60 p-4 rounded-[12px] border border-[#E2DDD3]">
            <h4 className="text-sm font-bold text-[#16221F] mb-4 border-b border-[#E2DDD3] pb-2">
              {t('management:notaris.form.mainSection')}
            </h4>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <Input
                label={t('management:notaris.form.name')}
                name="nama"
                value={formData.nama}
                onChange={handleChange}
                error={errors.nama}
                placeholder={t('management:notaris.form.namePlaceholder')}
              />
              <Input
                label={t('management:notaris.form.ktp')}
                name="nomorKtp"
                value={formData.nomorKtp}
                onChange={handleChange}
                placeholder={t('management:notaris.form.ktpPlaceholder')}
              />
              <Input
                label={t('management:notaris.form.izin')}
                name="nomorIjin"
                value={formData.nomorIjin}
                onChange={handleChange}
                placeholder={t('management:notaris.form.izinPlaceholder')}
              />
              <Input
                label={t('management:notaris.form.phone')}
                name="noHp"
                value={formData.noHp}
                onChange={handleChange}
                error={errors.noHp}
                placeholder={t('management:notaris.form.phonePlaceholder')}
              />
              <div className="md:col-span-2">
                <Input
                  label={t('management:notaris.form.address')}
                  name="alamat"
                  value={formData.alamat}
                  onChange={handleChange}
                  error={errors.alamat}
                  placeholder={t('management:notaris.form.addressPlaceholder')}
                />
              </div>
            </div>
          </div>

          <div className="bg-[#F6F4EF]/60 p-4 rounded-[12px] border border-[#E2DDD3]">
            <h4 className="text-sm font-bold text-[#16221F] mb-4 border-b border-[#E2DDD3] pb-2">
              {t('management:notaris.form.bankSection')}
            </h4>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <Input
                label={t('management:notaris.form.bankName')}
                name="namaBank"
                value={formData.namaBank}
                onChange={handleChange}
                placeholder={t('management:notaris.form.bankNamePlaceholder')}
              />
              <Input
                label={t('management:notaris.form.accountNumber')}
                name="noRekening"
                value={formData.noRekening}
                onChange={handleChange}
                placeholder={t('management:notaris.form.accountNumberPlaceholder')}
              />
              <div className="md:col-span-2">
                <Input
                  label={t('management:notaris.form.accountHolder')}
                  name="atasNamaRekening"
                  value={formData.atasNamaRekening}
                  onChange={handleChange}
                  placeholder={t('management:notaris.form.accountHolderPlaceholder')}
                />
              </div>
            </div>
          </div>

          <div className="bg-[#F6F4EF]/60 p-4 rounded-[12px] border border-[#E2DDD3]">
            <div className="flex justify-between items-center gap-3 mb-4">
              <div>
                <h4 className="text-sm font-bold text-[#16221F]">
                  {t('management:notaris.form.picSection')}
                </h4>
                <p className="text-xs text-[#52605C]">
                  {t('management:notaris.form.picSubtitle')}
                </p>
              </div>
              <button
                type="button"
                onClick={handleAddPIC}
                className="px-3 py-1.5 text-xs font-semibold text-white bg-[#14332D] hover:bg-[#1D473F] rounded-[10px] transition-colors cursor-pointer shrink-0"
              >
                + {t('management:notaris.form.addPic')}
              </button>
            </div>
            <div className="space-y-3">
              {formData.pics.map((pic, index) => (
                <div key={index} className="p-4 bg-white border border-[#E2DDD3] rounded-[10px] relative">
                  <button
                    type="button"
                    onClick={() => handleRemovePIC(index)}
                    className="absolute top-3 right-3 text-[#B43C32] hover:underline text-xs font-semibold cursor-pointer"
                  >
                    {t('common:actions.delete')}
                  </button>
                  <p className="text-[11px] font-bold text-[#52605C] mb-3 uppercase tracking-wider">
                    {t('management:notaris.form.picLabel', { index: index + 1 })}
                  </p>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <Input
                      label={t('management:notaris.form.picName')}
                      name="nama"
                      value={pic.nama}
                      onChange={(e) => handlePICChange(index, e)}
                      error={errors[`pics.${index}.nama`]}
                      placeholder={t('management:notaris.form.picNamePlaceholder')}
                    />
                    <Input
                      label={t('management:notaris.form.picPhone')}
                      name="noHp"
                      value={pic.noHp}
                      onChange={(e) => handlePICChange(index, e)}
                      error={errors[`pics.${index}.noHp`]}
                      placeholder={t('management:notaris.form.phonePlaceholder')}
                    />
                    <div className="md:col-span-2">
                      <Input
                        label={t('management:notaris.form.picAddress')}
                        name="alamat"
                        value={pic.alamat || ''}
                        onChange={(e) => handlePICChange(index, e)}
                        error={errors[`pics.${index}.alamat`]}
                        placeholder={t('management:notaris.form.picAddressPlaceholder')}
                      />
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="flex justify-end gap-3 pt-4 border-t border-[#E2DDD3]">
            <button
              type="button"
              onClick={closeModal}
              disabled={createMutation.isPending || updateMutation.isPending}
              className="px-4 py-2 text-sm font-semibold text-[#16221F] bg-white border border-[#E2DDD3] rounded-[10px] hover:bg-[#F6F4EF] cursor-pointer transition-colors disabled:opacity-50"
            >
              {t('common:actions.cancel')}
            </button>
            <button
              type="submit"
              disabled={createMutation.isPending || updateMutation.isPending}
              className="px-5 py-2 text-sm font-semibold text-white bg-[#14332D] rounded-[10px] hover:bg-[#1D473F] transition-colors cursor-pointer disabled:opacity-50"
            >
              {createMutation.isPending || updateMutation.isPending
                ? t('management:notaris.form.savingBtn')
                : t('management:notaris.form.saveBtn')}
            </button>
          </div>
        </form>
      </Modal>

      {/* Detail Modal */}
      <Modal
        isOpen={isDetailModalOpen}
        onClose={() => setIsDetailModalOpen(false)}
        title={t('management:notaris.detail.title')}
        size="lg"
      >
        {selectedNotarisDetail && (
          <div className="space-y-5">
            <div className="bg-white p-5 rounded-[12px] border border-[#E2DDD3]">
              <h4 className="text-xs font-bold text-[#52605C] uppercase tracking-wider mb-4 border-b border-[#EFECE5] pb-2">
                {t('management:notaris.detail.sectionInfo')}
              </h4>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-y-4 gap-x-6">
                <div className="md:col-span-2">
                  <p className="text-[11px] text-[#52605C] uppercase font-bold mb-0.5">
                    {t('management:notaris.detail.name')}
                  </p>
                  <p className="text-base font-bold text-[#16221F]">{selectedNotarisDetail.nama}</p>
                </div>
                <div>
                  <p className="text-[11px] text-[#52605C] uppercase font-bold mb-0.5">
                    {t('management:notaris.detail.ktp')}
                  </p>
                  <p className="text-sm font-medium text-[#16221F] tabular-nums">
                    {selectedNotarisDetail.nomorKtp || '-'}
                  </p>
                </div>
                <div>
                  <p className="text-[11px] text-[#52605C] uppercase font-bold mb-0.5">
                    {t('management:notaris.detail.izin')}
                  </p>
                  <p className="text-sm font-medium text-[#16221F] tabular-nums">
                    {selectedNotarisDetail.nomorIjin || '-'}
                  </p>
                </div>
                <div>
                  <p className="text-[11px] text-[#52605C] uppercase font-bold mb-0.5">
                    {t('management:notaris.detail.phone')}
                  </p>
                  <p className="text-sm font-medium text-[#16221F] tabular-nums">
                    {selectedNotarisDetail.noHp || '-'}
                  </p>
                </div>
                <div className="md:col-span-2">
                  <p className="text-[11px] text-[#52605C] uppercase font-bold mb-0.5">
                    {t('management:notaris.detail.address')}
                  </p>
                  <p className="text-sm font-medium text-[#16221F] leading-relaxed">
                    {selectedNotarisDetail.alamat || selectedNotarisDetail.pics?.[0]?.alamat || '-'}
                  </p>
                </div>
              </div>
            </div>

            {(selectedNotarisDetail.namaBank ||
              selectedNotarisDetail.noRekening ||
              selectedNotarisDetail.atasNamaRekening) && (
              <div className="bg-white p-5 rounded-[12px] border border-[#E2DDD3]">
                <h4 className="text-xs font-bold text-[#52605C] uppercase tracking-wider mb-4 border-b border-[#EFECE5] pb-2">
                  {t('management:notaris.detail.bankSection')}
                </h4>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-y-4 gap-x-6">
                  <div>
                    <p className="text-[11px] text-[#52605C] uppercase font-bold mb-0.5">
                      {t('management:notaris.form.bankName')}
                    </p>
                    <p className="text-sm font-medium text-[#16221F]">
                      {selectedNotarisDetail.namaBank || '-'}
                    </p>
                  </div>
                  <div>
                    <p className="text-[11px] text-[#52605C] uppercase font-bold mb-0.5">
                      {t('management:notaris.form.accountNumber')}
                    </p>
                    <p className="text-sm font-medium text-[#16221F] tabular-nums">
                      {selectedNotarisDetail.noRekening || '-'}
                    </p>
                  </div>
                  <div className="md:col-span-2">
                    <p className="text-[11px] text-[#52605C] uppercase font-bold mb-0.5">
                      {t('management:notaris.form.accountHolder')}
                    </p>
                    <p className="text-sm font-medium text-[#16221F]">
                      {selectedNotarisDetail.atasNamaRekening || '-'}
                    </p>
                  </div>
                </div>
              </div>
            )}

            {selectedNotarisDetail.pics && selectedNotarisDetail.pics.length > 1 && (
              <div className="bg-[#F6F4EF] p-5 rounded-[12px] border border-[#E2DDD3]">
                <h4 className="text-xs font-bold text-[#52605C] uppercase tracking-wider mb-3">
                  {t('management:notaris.detail.picSection')}
                </h4>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {selectedNotarisDetail.pics.slice(1).map((pic, idx) => (
                    <div key={pic.id || idx} className="bg-white p-3.5 rounded-[10px] border border-[#E2DDD3]">
                      <p className="text-sm font-bold text-[#16221F] mb-1">{pic.nama}</p>
                      <p className="text-xs text-[#52605C] tabular-nums flex items-center gap-1.5 mb-1">
                        <Phone size={12} aria-hidden="true" /> {pic.noHp}
                      </p>
                      <p className="text-xs text-[#6E7B77] truncate flex items-center gap-1.5">
                        <MapPin size={12} aria-hidden="true" /> {pic.alamat || '-'}
                      </p>
                    </div>
                  ))}
                </div>
              </div>
            )}

            <div className="bg-white p-5 rounded-[12px] border border-[#E2DDD3]">
              <h4 className="text-sm font-bold text-[#16221F] mb-4 border-b border-[#EFECE5] pb-2">
                {t('management:notaris.detail.ajbSection')}
              </h4>
              {selectedNotarisDetail.ajbDitangani && selectedNotarisDetail.ajbDitangani.length > 0 ? (
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-sm border-collapse">
                    <thead className="text-[11px] text-[#52605C] uppercase tracking-wider bg-[#F6F4EF]">
                      <tr>
                        <th className="px-4 py-2.5 font-bold">{t('management:notaris.detail.ajbColId')}</th>
                        <th className="px-4 py-2.5 font-bold">{t('management:notaris.detail.ajbColCustomer')}</th>
                        <th className="px-4 py-2.5 font-bold">{t('management:notaris.detail.ajbColKavling')}</th>
                        <th className="px-4 py-2.5 font-bold text-right">{t('management:notaris.detail.ajbColFee')}</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#EFECE5]">
                      {selectedNotarisDetail.ajbDitangani.map((ajb, idx) => (
                        <tr
                          key={idx}
                          onClick={() => setSelectedAjb(ajb)}
                          className="hover:bg-[#F6F4EF] transition-colors cursor-pointer group"
                        >
                          <td className="px-4 py-3 font-mono text-xs font-bold text-[#14332D] group-hover:underline">
                            {ajb.id}
                          </td>
                          <td className="px-4 py-3 text-[#16221F]">{ajb.customer}</td>
                          <td className="px-4 py-3 font-medium text-[#52605C]">{ajb.kavling}</td>
                          <td className="px-4 py-3 font-bold text-[#16221F] text-right tabular-nums">
                            {ajb.biayaAjbTransaksi ? formatCurrencyIdr(ajb.biayaAjbTransaksi) : '-'}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              ) : (
                <EmptyState
                  compact
                  icon={FileText}
                  title={t('management:notaris.detail.ajbEmpty')}
                />
              )}
            </div>

            <div className="flex justify-end pt-2">
              <button
                type="button"
                onClick={() => setIsDetailModalOpen(false)}
                className="px-5 py-2 bg-[#14332D] text-white rounded-[10px] font-semibold text-sm hover:bg-[#1D473F] transition-colors cursor-pointer"
              >
                {t('common:actions.close')}
              </button>
            </div>
          </div>
        )}
      </Modal>

      {/* AJB Detail Modal */}
      <Modal
        isOpen={!!selectedAjb}
        onClose={() => setSelectedAjb(null)}
        title={t('management:notaris.detail.ajbModalTitle')}
      >
        {selectedAjb && (
          <div className="space-y-4">
            <div className="grid grid-cols-2 gap-4">
              <div className="p-4 bg-[#F6F4EF] rounded-[12px] border border-[#E2DDD3]">
                <p className="text-[11px] font-bold text-[#52605C] uppercase tracking-wider mb-1">
                  {t('management:notaris.detail.ajbModalTrx')}
                </p>
                <p className="font-mono text-sm font-bold text-[#16221F]">{selectedAjb.id}</p>
              </div>
              <div className="p-4 bg-[#E6EFEA] rounded-[12px] border border-[#B8DFCA]">
                <p className="text-[11px] font-bold text-[#14332D] uppercase tracking-wider mb-1">
                  {t('management:notaris.detail.ajbColFee')}
                </p>
                <p className="text-lg font-extrabold text-[#14332D] tabular-nums">
                  {selectedAjb.biayaAjbTransaksi ? formatCurrencyIdr(selectedAjb.biayaAjbTransaksi) : 'Rp 0'}
                </p>
              </div>
            </div>

            <div className="p-4 bg-white rounded-[12px] border border-[#E2DDD3]">
              <p className="text-[11px] font-bold text-[#52605C] uppercase tracking-wider mb-1">
                {t('management:notaris.detail.ajbModalCustomer')}
              </p>
              <p className="text-base font-bold text-[#16221F]">{selectedAjb.customer}</p>
              <div className="h-px w-full bg-[#EFECE5] my-3" />
              <p className="text-[11px] font-bold text-[#52605C] uppercase tracking-wider mb-1">
                {t('management:notaris.detail.ajbModalKavling')}
              </p>
              <p className="text-sm font-semibold text-[#16221F]">{selectedAjb.kavling}</p>
            </div>

            <div className="flex justify-end pt-3 border-t border-[#E2DDD3]">
              <button
                type="button"
                onClick={() => setSelectedAjb(null)}
                className="px-5 py-2 bg-[#14332D] text-white text-xs font-semibold rounded-[10px] cursor-pointer hover:bg-[#1D473F] transition-colors"
              >
                {t('common:actions.close')}
              </button>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
};

export default Notaris;
