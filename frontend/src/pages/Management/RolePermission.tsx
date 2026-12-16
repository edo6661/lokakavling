/* eslint-disable @typescript-eslint/no-explicit-any */
import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { ShieldAlert, Settings2, Save, Download, Loader2 } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { useConfirm } from '../../context/ConfirmContext';
import DataTable from '../../components/shared/DataTable';
import Modal from '../../components/shared/Modal';
import QueryErrorState from '../../components/shared/QueryErrorState';
import {
  useGetRolePermissions,
  useUpsertRolePermission,
} from '../../hooks/queries/useRolePermission';
import { handleApiError } from '../../utils/errorHandler';
import { adminService } from '../../services/admin.service';

const RESOURCES = [
  'DASHBOARD',
  'PENJUALAN',
  'PROGRESS_PENJUALAN',
  'GANTI_KAVLING',
  'BATAL_TRANSAKSI',
  'USER',
  'ROLE_PERMISSION',
  'KAVLING',
  'NOTARIS',
  'BANK',
  'AUDIT_LOG',
  'CUSTOMER',
  'CUSTOMER_DETAIL',
  'CUSTOMER_KAVLING',
  'TAGIHAN',
  'AGENT',
  'FEE_AGENT',
  'SPK',
  'PROGRESS_PROYEK',
  'LAPORAN',
];

const CONFIGURABLE_ROLE_IDS = [
  'ADMIN',
  'FINANCE',
  'MARKETING',
  'AGENT',
  'CUSTOMER',
  'BANK',
  'MANDOR',
  'PENGAWAS',
];

type PermissionMatrix = Record<
  string,
  { canCreate: boolean; canRead: boolean; canUpdate: boolean; canDelete: boolean }
>;

const RolePermission = () => {
  const { t } = useTranslation(['management', 'enums', 'common']);
  const toast = useToast();
  const confirm = useConfirm();
  const { user } = useAuth();
  const navigate = useNavigate();

  const { data: permissions = [], isLoading, isError, refetch } = useGetRolePermissions();
  const upsertMutation = useUpsertRolePermission();

  const [isModalOpen, setIsModalOpen] = useState(false);
  const [selectedRole, setSelectedRole] = useState<string>('');
  const [permissionsMatrix, setPermissionsMatrix] = useState<PermissionMatrix>({});
  const [isSaving, setIsSaving] = useState(false);
  const [isExportingDb, setIsExportingDb] = useState(false);

  useEffect(() => {
    if (user && user.role !== 'SUPERADMIN') {
      navigate('/', { replace: true });
    }
  }, [user, navigate]);

  if (user?.role !== 'SUPERADMIN') return null;

  const roleRows = CONFIGURABLE_ROLE_IDS.map((id) => ({
    id,
    name: t(`enums:role.${id}`, { defaultValue: id }),
  }));

  const columns = [
    {
      header: t('management:rolePermission.cols.role'),
      accessor: 'name',
      render: (val: string, row: any) => (
        <div className="flex items-center gap-3">
          <div className="w-8 h-8 rounded-[10px] bg-[#E6EFEA] flex items-center justify-center text-[#14332D] shrink-0">
            <ShieldAlert size={16} aria-hidden="true" />
          </div>
          <div>
            <p className="font-bold text-[#16221F]">{val}</p>
            <p className="text-[11px] text-[#52605C] font-mono">{row.id}</p>
          </div>
        </div>
      ),
    },
    {
      header: t('management:rolePermission.cols.action'),
      accessor: 'id',
      render: (roleId: string) => (
        <button
          type="button"
          onClick={() => openModal(roleId)}
          className="inline-flex items-center gap-2 px-3.5 py-2 bg-[#14332D] text-white text-xs font-semibold rounded-[10px] hover:bg-[#1D473F] transition-colors cursor-pointer"
        >
          <Settings2 size={14} aria-hidden="true" />
          {t('management:rolePermission.configureBtn')}
        </button>
      ),
    },
  ];

  const openModal = (roleId: string) => {
    const initialMatrix: PermissionMatrix = {};

    RESOURCES.forEach((res) => {
      const existing = permissions.find((p) => p.role === roleId && p.resource === res);
      initialMatrix[res] = {
        canCreate: existing?.canCreate || false,
        canRead: existing?.canRead || false,
        canUpdate: existing?.canUpdate || false,
        canDelete: existing?.canDelete || false,
      };
    });

    setSelectedRole(roleId);
    setPermissionsMatrix(initialMatrix);
    setIsModalOpen(true);
  };

  const handleMatrixChange = (
    resource: string,
    field: keyof PermissionMatrix[string],
    value: boolean,
  ) => {
    setPermissionsMatrix((prev) => ({
      ...prev,
      [resource]: { ...prev[resource], [field]: value },
    }));
  };

  const handleSelectAllRow = (resource: string, value: boolean) => {
    setPermissionsMatrix((prev) => ({
      ...prev,
      [resource]: { canCreate: value, canRead: value, canUpdate: value, canDelete: value },
    }));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSaving(true);

    try {
      const promises = RESOURCES.map((res) => {
        const matrixData = permissionsMatrix[res];
        return upsertMutation.mutateAsync({
          role: selectedRole,
          resource: res,
          canCreate: matrixData.canCreate,
          canRead: matrixData.canRead,
          canUpdate: matrixData.canUpdate,
          canDelete: matrixData.canDelete,
        });
      });

      await Promise.all(promises);
      toast.success(
        t('management:rolePermission.saveSuccess', {
          role: t(`enums:role.${selectedRole}`, { defaultValue: selectedRole }),
        }),
      );
      setIsModalOpen(false);
    } catch (error: unknown) {
      toast.error(handleApiError(error).message || t('common:errors.unexpected'));
    } finally {
      setIsSaving(false);
    }
  };

  const handleExportDatabase = async () => {
    const ok = await confirm({
      message: t('management:rolePermission.exportDbConfirm'),
    });
    if (!ok) return;

    setIsExportingDb(true);
    try {
      await adminService.exportDatabaseExcel();
      toast.success(t('management:rolePermission.exportDbSuccess'));
    } catch (error: unknown) {
      toast.error(handleApiError(error).message || t('common:errors.unexpected'));
    } finally {
      setIsExportingDb(false);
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
      <div className="bg-[#14332D] border border-[#0F2420] p-5 rounded-[14px] text-sm text-[#CBD7D3]">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h1 className="font-heading text-white font-bold text-xl sm:text-2xl tracking-tight mb-1">
              {t('management:rolePermission.title')}
            </h1>
            <p className="text-xs sm:text-sm text-[#CBD7D3]">
              {t('management:rolePermission.subtitle')}
            </p>
          </div>
          <button
            type="button"
            onClick={handleExportDatabase}
            disabled={isExportingDb}
            className="shrink-0 inline-flex items-center justify-center gap-2 px-4 py-2.5 bg-[#C87D32] hover:bg-[#AE6A26] text-white text-xs font-bold rounded-[10px] transition-colors disabled:opacity-60 cursor-pointer"
          >
            {isExportingDb ? (
              <Loader2 size={14} className="animate-spin" aria-hidden="true" />
            ) : (
              <Download size={14} aria-hidden="true" />
            )}
            {isExportingDb
              ? t('management:rolePermission.exportingDbBtn')
              : t('management:rolePermission.exportDbBtn')}
          </button>
        </div>
      </div>

      <DataTable
        title={t('management:rolePermission.tableTitle')}
        columns={columns}
        data={roleRows}
        isLoading={isLoading}
      />

      <Modal
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        title={t('management:rolePermission.modalTitle', {
          role: t(`enums:role.${selectedRole}`, { defaultValue: selectedRole }),
        })}
        size="lg"
      >
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="bg-[#F6F4EF] border border-[#E2DDD3] rounded-[12px] overflow-hidden">
            <div className="max-h-[60vh] overflow-y-auto">
              <table className="w-full text-left text-sm border-collapse">
                <thead className="bg-white sticky top-0 z-10 border-b border-[#E2DDD3]">
                  <tr className="text-[11px] uppercase tracking-wider text-[#52605C]">
                    <th className="px-4 py-3 font-bold">{t('management:rolePermission.matrix.module')}</th>
                    <th className="px-4 py-3 font-bold text-center">{t('management:rolePermission.matrix.read')}</th>
                    <th className="px-4 py-3 font-bold text-center">{t('management:rolePermission.matrix.create')}</th>
                    <th className="px-4 py-3 font-bold text-center">{t('management:rolePermission.matrix.update')}</th>
                    <th className="px-4 py-3 font-bold text-center">{t('management:rolePermission.matrix.delete')}</th>
                    <th className="px-4 py-3 font-bold text-center border-l border-[#E2DDD3]">
                      {t('management:rolePermission.matrix.grantAll')}
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#EFECE5] bg-white">
                  {RESOURCES.map((res) => {
                    const data = permissionsMatrix[res] || {
                      canCreate: false,
                      canRead: false,
                      canUpdate: false,
                      canDelete: false,
                    };
                    const isAllChecked =
                      data.canCreate && data.canRead && data.canUpdate && data.canDelete;

                    return (
                      <tr key={res} className="hover:bg-[#F6F4EF]/60 transition-colors">
                        <td className="px-4 py-3 font-mono text-xs font-bold text-[#16221F]">{res}</td>
                        <td className="px-4 py-3 text-center">
                          <input
                            type="checkbox"
                            aria-label={`${res} ${t('management:rolePermission.matrix.read')}`}
                            checked={data.canRead}
                            onChange={(e) => handleMatrixChange(res, 'canRead', e.target.checked)}
                            className="w-4 h-4 accent-[#14332D] rounded cursor-pointer"
                          />
                        </td>
                        <td className="px-4 py-3 text-center">
                          <input
                            type="checkbox"
                            aria-label={`${res} ${t('management:rolePermission.matrix.create')}`}
                            checked={data.canCreate}
                            onChange={(e) => handleMatrixChange(res, 'canCreate', e.target.checked)}
                            className="w-4 h-4 accent-[#14332D] rounded cursor-pointer"
                          />
                        </td>
                        <td className="px-4 py-3 text-center">
                          <input
                            type="checkbox"
                            aria-label={`${res} ${t('management:rolePermission.matrix.update')}`}
                            checked={data.canUpdate}
                            onChange={(e) => handleMatrixChange(res, 'canUpdate', e.target.checked)}
                            className="w-4 h-4 accent-[#14332D] rounded cursor-pointer"
                          />
                        </td>
                        <td className="px-4 py-3 text-center">
                          <input
                            type="checkbox"
                            aria-label={`${res} ${t('management:rolePermission.matrix.delete')}`}
                            checked={data.canDelete}
                            onChange={(e) => handleMatrixChange(res, 'canDelete', e.target.checked)}
                            className="w-4 h-4 accent-[#B43C32] rounded cursor-pointer"
                          />
                        </td>
                        <td className="px-4 py-3 text-center border-l border-[#EFECE5] bg-[#F6F4EF]/40">
                          <input
                            type="checkbox"
                            aria-label={`${res} ${t('management:rolePermission.matrix.grantAll')}`}
                            checked={isAllChecked}
                            onChange={(e) => handleSelectAllRow(res, e.target.checked)}
                            className="w-4 h-4 accent-[#C87D32] rounded cursor-pointer"
                          />
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>

          <div className="flex justify-end gap-3 pt-4 border-t border-[#E2DDD3]">
            <button
              type="button"
              onClick={() => setIsModalOpen(false)}
              disabled={isSaving}
              className="px-4 py-2 text-sm font-semibold text-[#16221F] bg-white border border-[#E2DDD3] rounded-[10px] hover:bg-[#F6F4EF] cursor-pointer disabled:opacity-50"
            >
              {t('common:actions.cancel')}
            </button>
            <button
              type="submit"
              disabled={isSaving}
              className="inline-flex items-center gap-2 px-5 py-2 text-sm font-semibold text-white bg-[#14332D] rounded-[10px] hover:bg-[#1D473F] transition-colors cursor-pointer disabled:opacity-50"
            >
              <Save size={15} aria-hidden="true" />
              {isSaving
                ? t('management:rolePermission.savingBtn')
                : t('management:rolePermission.saveBtn')}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
};

export default RolePermission;
