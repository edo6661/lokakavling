/* eslint-disable @typescript-eslint/no-explicit-any */
import React, { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { useConfirm } from '../../context/ConfirmContext';
import DataTable from '../../components/shared/DataTable';
import Modal from '../../components/shared/Modal';
import Input from '../../components/shared/Input';
import Select from '../../components/shared/Select';
import QueryErrorState from '../../components/shared/QueryErrorState';
import {
  useGetUsers,
  useCreateUser,
  useUpdateUser,
  useDeleteUser,
} from '../../hooks/queries/useUser';
import type { UserData, CreateUserDTO } from '../../services/user.service';
import { handleApiError } from '../../utils/errorHandler';
import { formatDateLocale } from '../../utils/i18nFormatters';

const initialFormState: CreateUserDTO & { id: number | '' } = {
  id: '',
  username: '',
  email: '',
  password: '',
  role: '',
  mandor: undefined,
};

const ROLE_BADGE_CLASS: Record<string, string> = {
  SUPERADMIN: 'bg-[#14332D] text-white border-[#14332D]',
  ADMIN: 'bg-[#EAF2F8] text-[#23537D] border-[#BDD6EA]',
  FINANCE: 'bg-[#E8F5EE] text-[#1B6B4F] border-[#B8DFCA]',
  MARKETING: 'bg-[#FEF4E6] text-[#9E5810] border-[#F3D4A8]',
  BANK: 'bg-[#E6EFEA] text-[#14332D] border-[#B8DFCA]',
  MANDOR: 'bg-[#FBF0E4] text-[#9E5810] border-[#F3D4A8]',
  PENGAWAS: 'bg-[#EAF2F8] text-[#23537D] border-[#BDD6EA]',
};

const UserManagement = () => {
  const { t, i18n } = useTranslation(['management', 'enums', 'common']);
  const lang = i18n.language?.startsWith('en') ? 'en' : 'id';
  const toast = useToast();
  const confirm = useConfirm();
  const { user } = useAuth();

  const { data: usersData, isLoading, isError, refetch } = useGetUsers({ limit: 100 });
  const usersList = usersData?.items || [];

  const createMutation = useCreateUser();
  const updateMutation = useUpdateUser();
  const deleteMutation = useDeleteUser();

  const [isModalOpen, setIsModalOpen] = useState(false);
  const [formData, setFormData] = useState(initialFormState);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [isEditing, setIsEditing] = useState(false);

  if (user?.role !== 'SUPERADMIN') {
    return null;
  }

  const columns = [
    {
      header: t('management:users.cols.username'),
      accessor: 'username',
      sortable: true,
      render: (val: string) => <span className="font-bold text-[#16221F]">{val}</span>,
    },
    { header: t('management:users.cols.email'), accessor: 'email', sortable: true },
    {
      header: t('management:users.cols.role'),
      accessor: 'role',
      sortable: true,
      render: (val: string) => {
        const badgeClass =
          ROLE_BADGE_CLASS[val] ?? 'bg-[#EFECE5] text-[#4E5753] border-[#D7D2C7]';
        return (
          <span className={`px-2.5 py-0.5 rounded-full text-[11px] font-bold border ${badgeClass}`}>
            {t(`enums:role.${val}`, { defaultValue: val })}
          </span>
        );
      },
    },
    {
      header: t('management:users.cols.createdAt'),
      accessor: 'createdAt',
      sortable: true,
      render: (val: string) => (
        <span className="tabular-nums text-xs text-[#52605C]">
          {formatDateLocale(val, undefined, lang)}
        </span>
      ),
    },
  ];

  const openModal = (item?: UserData) => {
    if (item) {
      setFormData({
        id: item.id,
        username: item.username,
        email: item.email,
        password: '',
        role: item.role,
        mandor: item.mandor
          ? {
              namaBank: item.mandor.namaBank,
              noRekening: item.mandor.noRekening,
              atasNamaRekening: item.mandor.atasNamaRekening,
            }
          : undefined,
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

  const handleMandorChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const { name, value } = e.target;
    setFormData((prev) => ({
      ...prev,
      mandor: {
        namaBank: prev.mandor?.namaBank ?? '',
        noRekening: prev.mandor?.noRekening ?? '',
        atasNamaRekening: prev.mandor?.atasNamaRekening ?? '',
        [name]: value,
      },
    }));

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
    if (!formData.username.trim()) newErrors.username = t('management:users.validation.usernameRequired');
    if (!formData.email.trim()) newErrors.email = t('management:users.validation.emailRequired');
    if (!isEditing && !formData.password?.trim()) {
      newErrors.password = t('management:users.validation.passwordRequired');
    }
    if (!formData.role.trim()) newErrors.role = t('management:users.validation.roleRequired');
    if (formData.role === 'MANDOR') {
      if (!formData.mandor?.namaBank?.trim()) {
        newErrors.namaBank = t('management:users.validation.mandorBankRequired');
      }
      if (!formData.mandor?.noRekening?.trim()) {
        newErrors.noRekening = t('management:users.validation.mandorAccountRequired');
      }
      if (!formData.mandor?.atasNamaRekening?.trim()) {
        newErrors.atasNamaRekening = t('management:users.validation.mandorHolderRequired');
      }
    }

    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!validateForm()) return;

    const payload: any = {
      username: formData.username,
      email: formData.email,
      role: formData.role,
    };
    if (formData.password) {
      payload.password = formData.password;
    }
    if (formData.role === 'MANDOR') {
      payload.mandor = {
        namaBank: formData.mandor?.namaBank?.trim() ?? '',
        noRekening: formData.mandor?.noRekening?.trim() ?? '',
        atasNamaRekening: formData.mandor?.atasNamaRekening?.trim() ?? '',
      };
    }

    try {
      if (isEditing && formData.id !== '') {
        await updateMutation.mutateAsync({ id: formData.id as number, data: payload });
        toast.success(t('management:users.messages.updateSuccess'));
      } else {
        await createMutation.mutateAsync(payload as CreateUserDTO);
        toast.success(t('management:users.messages.createSuccess'));
      }
      closeModal();
    } catch (error: unknown) {
      const { message, errors: backendErrors } = handleApiError(error);
      if (backendErrors && Array.isArray(backendErrors)) {
        const fieldErrors: Record<string, string> = {};
        backendErrors.forEach((err: { field: string; message: string }) => {
          const mappedField =
            err.field === 'mandor.namaBank'
              ? 'namaBank'
              : err.field === 'mandor.noRekening'
                ? 'noRekening'
                : err.field === 'mandor.atasNamaRekening'
                  ? 'atasNamaRekening'
                  : err.field;
          fieldErrors[mappedField] = err.message;
        });
        setErrors(fieldErrors);
      } else {
        toast.error(message || t('common:errors.unexpected'));
      }
    }
  };

  const handleDelete = async (item: UserData) => {
    const ok = await confirm({
      variant: 'danger',
      message: t('management:users.messages.deleteConfirm', { username: item.username }),
    });
    if (!ok) return;

    try {
      await deleteMutation.mutateAsync(item.id);
      toast.success(t('management:users.messages.deleteSuccess'));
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
          {t('management:users.title')}
        </h1>
        <p className="text-xs sm:text-sm text-[#52605C] mt-0.5 font-medium">
          {t('management:users.subtitle')}
        </p>
      </div>

      <DataTable
        title={t('management:users.title')}
        columns={columns}
        data={usersList}
        isLoading={isLoading}
        onAdd={() => openModal()}
        onEdit={(item) => openModal(item as UserData)}
        onDelete={(item) => handleDelete(item as UserData)}
      />

      <Modal
        isOpen={isModalOpen}
        onClose={closeModal}
        title={isEditing ? t('management:users.form.editTitle') : t('management:users.form.addTitle')}
      >
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="bg-[#F6F4EF]/60 p-4 rounded-[12px] border border-[#E2DDD3]">
            <div className="grid grid-cols-1 gap-4">
              <Input
                label={t('management:users.form.username')}
                name="username"
                value={formData.username}
                onChange={handleChange}
                error={errors.username}
                placeholder={t('management:users.form.usernamePlaceholder')}
              />
              <Input
                label={t('management:users.form.email')}
                name="email"
                type="email"
                value={formData.email}
                onChange={handleChange}
                error={errors.email}
                placeholder={t('management:users.form.emailPlaceholder')}
              />
              <Input
                label={
                  isEditing
                    ? t('management:users.form.passwordNew')
                    : t('management:users.form.password')
                }
                name="password"
                type="password"
                value={formData.password}
                onChange={handleChange}
                error={errors.password}
                placeholder={
                  isEditing
                    ? t('management:users.form.passwordEditPlaceholder')
                    : t('management:users.form.passwordPlaceholder')
                }
              />
              <Select
                label={t('management:users.form.role')}
                name="role"
                value={formData.role}
                onChange={(e) => {
                  handleChange(e);
                  if (e.target.value !== 'MANDOR') {
                    setFormData((prev) => ({ ...prev, mandor: undefined }));
                  } else if (!formData.mandor) {
                    setFormData((prev) => ({
                      ...prev,
                      mandor: { namaBank: '', noRekening: '', atasNamaRekening: '' },
                    }));
                  }
                }}
                error={errors.role}
                options={[
                  { value: '', label: t('management:users.form.selectRole') },
                  { value: 'SUPERADMIN', label: t('enums:role.SUPERADMIN') },
                  { value: 'ADMIN', label: t('enums:role.ADMIN') },
                  { value: 'FINANCE', label: t('enums:role.FINANCE') },
                  { value: 'MARKETING', label: t('enums:role.MARKETING') },
                  { value: 'CUSTOMER', label: t('enums:role.CUSTOMER') },
                  { value: 'BANK', label: t('enums:role.BANK') },
                  { value: 'MANDOR', label: t('enums:role.MANDOR') },
                  { value: 'PENGAWAS', label: t('enums:role.PENGAWAS') },
                  // agent accounts are created from the agent page, so only show the role they already have
                  ...(formData.role === 'AGENT'
                    ? [{ value: 'AGENT', label: t('enums:role.AGENT') }]
                    : []),
                ]}
              />
              {formData.role === 'MANDOR' && (
                <>
                  <Input
                    label={t('management:users.form.mandorBank')}
                    name="namaBank"
                    value={formData.mandor?.namaBank ?? ''}
                    onChange={handleMandorChange}
                    error={errors.namaBank}
                    placeholder={t('management:users.form.mandorBankPlaceholder')}
                  />
                  <Input
                    label={t('management:users.form.mandorAccount')}
                    name="noRekening"
                    value={formData.mandor?.noRekening ?? ''}
                    onChange={handleMandorChange}
                    error={errors.noRekening}
                    placeholder={t('management:users.form.mandorAccountPlaceholder')}
                  />
                  <Input
                    label={t('management:users.form.mandorHolder')}
                    name="atasNamaRekening"
                    value={formData.mandor?.atasNamaRekening ?? ''}
                    onChange={handleMandorChange}
                    error={errors.atasNamaRekening}
                    placeholder={t('management:users.form.mandorHolderPlaceholder')}
                  />
                </>
              )}
            </div>
          </div>

          <div className="flex justify-end gap-3 pt-4 border-t border-[#E2DDD3] mt-6">
            <button
              type="button"
              onClick={closeModal}
              disabled={createMutation.isPending || updateMutation.isPending}
              className="px-4 py-2 text-sm font-semibold text-[#16221F] bg-white border border-[#E2DDD3] rounded-[10px] hover:bg-[#F6F4EF] transition-colors disabled:opacity-50 cursor-pointer"
            >
              {t('common:actions.cancel')}
            </button>
            <button
              type="submit"
              disabled={createMutation.isPending || updateMutation.isPending}
              className="px-5 py-2 text-sm font-semibold text-white bg-[#14332D] rounded-[10px] hover:bg-[#1D473F] transition-colors disabled:opacity-50 cursor-pointer"
            >
              {createMutation.isPending || updateMutation.isPending
                ? t('management:users.form.savingBtn')
                : t('management:users.form.saveBtn')}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
};

export default UserManagement;
