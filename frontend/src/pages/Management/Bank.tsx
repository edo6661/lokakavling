import React, { useState } from 'react';
import { useTranslation } from 'react-i18next';
import DataTable from '../../components/shared/DataTable';
import Modal from '../../components/shared/Modal';
import Input from '../../components/shared/Input';
import QueryErrorState from '../../components/shared/QueryErrorState';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { useConfirm } from '../../context/ConfirmContext';
import {
  useGetBankRekening,
  useCreateBankRekening,
  useUpdateBankRekening,
  useDeleteBankRekening,
} from '../../hooks/queries/useBankRekening';
import type { BankRekeningPt } from '../../services/bankRekening.service';
import { handleApiError } from '../../utils/errorHandler';

interface BankFormState {
  id: number | '';
  perumahanId: number | '';
  perumahan: string;
  namaBank: string;
  noRekening: string;
  atasNama: string;
}

const initialFormState: BankFormState = {
  id: '',
  perumahanId: '',
  perumahan: '',
  namaBank: '',
  noRekening: '',
  atasNama: '',
};

const Bank = () => {
  const { t } = useTranslation(['management', 'common']);
  const toast = useToast();
  const confirm = useConfirm();
  const { selectedPerumahan } = useAuth();

  const { data: bankData = [], isLoading, isError, refetch } = useGetBankRekening();
  const createMutation = useCreateBankRekening();
  const updateMutation = useUpdateBankRekening();
  const deleteMutation = useDeleteBankRekening();

  const filteredData = bankData.filter(
    (bank) => bank.perumahan === (selectedPerumahan?.nama || ''),
  );

  const [isModalOpen, setIsModalOpen] = useState(false);
  const [formData, setFormData] = useState<BankFormState>(initialFormState);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [isEditing, setIsEditing] = useState(false);

  const columns = [
    {
      header: t('management:bank.cols.perumahan'),
      accessor: 'perumahan',
      sortable: true,
      render: (val: string) => <span className="font-bold text-[#14332D]">{val}</span>,
    },
    { header: t('management:bank.cols.bankName'), accessor: 'namaBank', sortable: true },
    {
      header: t('management:bank.cols.accountNumber'),
      accessor: 'noRekening',
      render: (val: string) => <span className="font-mono font-semibold text-[#16221F]">{val}</span>,
    },
    { header: t('management:bank.cols.accountHolder'), accessor: 'atasNama', sortable: true },
  ];

  const openModal = (item?: BankRekeningPt) => {
    if (item) {
      setFormData({
        id: item.id,
        perumahanId: item.perumahanId,
        perumahan: item.perumahan || '',
        namaBank: item.namaBank,
        noRekening: item.noRekening,
        atasNama: item.atasNama,
      });
      setIsEditing(true);
    } else {
      setFormData({
        ...initialFormState,
        perumahanId: selectedPerumahan ? Number(selectedPerumahan.id) : '',
        perumahan: selectedPerumahan?.nama || '',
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

  const validateForm = () => {
    const newErrors: Record<string, string> = {};
    if (!formData.perumahanId) newErrors.perumahan = t('management:bank.validation.perumahanRequired');
    if (!formData.namaBank.trim()) newErrors.namaBank = t('management:bank.validation.bankNameRequired');
    if (!formData.noRekening.trim()) newErrors.noRekening = t('management:bank.validation.accountNumberRequired');
    if (!formData.atasNama.trim()) newErrors.atasNama = t('management:bank.validation.accountHolderRequired');

    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!validateForm()) return;

    const payload = {
      perumahanId: Number(formData.perumahanId),
      namaBank: formData.namaBank,
      noRekening: formData.noRekening,
      atasNama: formData.atasNama,
    };

    try {
      if (isEditing && formData.id) {
        await updateMutation.mutateAsync({ id: formData.id as number, data: payload });
        toast.success(t('management:bank.messages.updateSuccess'));
      } else {
        await createMutation.mutateAsync(payload);
        toast.success(t('management:bank.messages.createSuccess'));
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

  const handleDelete = async (item: BankRekeningPt) => {
    const ok = await confirm({
      variant: 'danger',
      message: t('management:bank.messages.deleteConfirm', {
        bank: item.namaBank,
        account: item.noRekening,
      }),
    });
    if (!ok) return;

    try {
      await deleteMutation.mutateAsync(item.id);
      toast.success(t('management:bank.messages.deleteSuccess'));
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
          {t('management:bank.title')}
        </h1>
        <p className="text-xs sm:text-sm text-[#52605C] mt-0.5 font-medium">
          {t('management:bank.subtitle')}
        </p>
      </div>

      <DataTable
        title={t('management:bank.title')}
        columns={columns}
        data={filteredData}
        isLoading={isLoading}
        onAdd={() => openModal()}
        onEdit={(item) => openModal(item as BankRekeningPt)}
        onDelete={(item) => handleDelete(item as BankRekeningPt)}
      />

      <Modal
        isOpen={isModalOpen}
        onClose={closeModal}
        title={isEditing ? t('management:bank.form.editTitle') : t('management:bank.form.addTitle')}
      >
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid grid-cols-1 gap-4">
            <div className="bg-[#E6EFEA]/60 p-4 rounded-[12px] border border-[#B8DFCA]">
              <Input
                label={t('management:bank.form.perumahan')}
                name="perumahan"
                value={formData.perumahan}
                readOnly
                error={errors.perumahan}
                className="bg-[#EFECE5] cursor-not-allowed text-[#52605C]"
              />
            </div>

            <Input
              label={t('management:bank.form.bankName')}
              name="namaBank"
              value={formData.namaBank}
              onChange={handleChange}
              error={errors.namaBank}
              placeholder={t('management:bank.form.bankNamePlaceholder')}
            />
            <Input
              label={t('management:bank.form.accountNumber')}
              name="noRekening"
              value={formData.noRekening}
              onChange={handleChange}
              error={errors.noRekening}
              placeholder={t('management:bank.form.accountNumberPlaceholder')}
            />
            <Input
              label={t('management:bank.form.accountHolder')}
              name="atasNama"
              value={formData.atasNama}
              onChange={handleChange}
              error={errors.atasNama}
              placeholder={t('management:bank.form.accountHolderPlaceholder')}
            />
          </div>

          <div className="flex justify-end gap-3 pt-4 border-t border-[#E2DDD3] mt-6">
            <button
              type="button"
              onClick={closeModal}
              disabled={createMutation.isPending || updateMutation.isPending}
              className="px-4 py-2 text-sm font-semibold text-[#16221F] bg-white border border-[#E2DDD3] rounded-[10px] hover:bg-[#F6F4EF] cursor-pointer disabled:opacity-50"
            >
              {t('common:actions.cancel')}
            </button>
            <button
              type="submit"
              disabled={createMutation.isPending || updateMutation.isPending}
              className="px-5 py-2 text-sm font-semibold text-white bg-[#14332D] rounded-[10px] hover:bg-[#1D473F] transition-colors cursor-pointer disabled:opacity-50"
            >
              {createMutation.isPending || updateMutation.isPending
                ? t('management:bank.form.savingBtn')
                : t('management:bank.form.saveBtn')}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
};

export default Bank;
