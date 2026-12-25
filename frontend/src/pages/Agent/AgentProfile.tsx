/* eslint-disable @typescript-eslint/no-explicit-any */
import React, { useState } from 'react';
import {
  useGetMyAgentProfile,
  useUploadMyAgentDoc,
  useUpdateMyAgentAccount,
  useUpdateMyAgentProfile,
} from '../../hooks/queries/useAgentPortal';
import PageLoader from '../PageLoader';
import Modal from '../../components/shared/Modal';
import Input from '../../components/shared/Input';
import FileInput from '../../components/shared/FileInput';
import { useAuth } from '../../context/AuthContext';
import { formatRupiah } from '../../utils/formatters';
import { Settings, UploadCloud, Users, ShoppingCart, AlertCircle, Building2, Pencil } from 'lucide-react';
import { handleApiError } from '../../utils/errorHandler';
import { isAgentPerusahaan } from '../../utils/agentCommercialProfile';
import { getNikValidationError, sanitizeNikInput } from '../../utils/nik';
import type { AgentData } from '../../types/models/agent';
import BuktiFileThumbnail from '../../components/shared/BuktiFileThumbnail';
import FilePreviewModal from '../../components/shared/FilePreviewModal';
import { downloadAuthFile } from '../../utils/fileUrl';
import { useToast } from '../../context/ToastContext';
import { useTranslation } from 'react-i18next';

const AgentProfile = () => {
  const { data: agentData, isLoading } = useGetMyAgentProfile();
  const uploadDocMutation = useUploadMyAgentDoc();
  const updateAccountMutation = useUpdateMyAgentAccount();
  const updateProfileMutation = useUpdateMyAgentProfile();
  const { logout } = useAuth();
  const toast = useToast();
  const { t } = useTranslation(['profile', 'common']);

  const [previewImage, setPreviewImage] = useState<string | null>(null);
  const [isAccountModalOpen, setIsAccountModalOpen] = useState(false);
  const [isProfileModalOpen, setIsProfileModalOpen] = useState(false);
  const [accountForm, setAccountForm] = useState({
    email: '',
    currentPassword: '',
    password: '',
    confirmPassword: '',
  });
  const [accountErrors, setAccountErrors] = useState<Record<string, string | undefined>>({});
  const [profileForm, setProfileForm] = useState({
    nik: '',
    nama: '',
    noHp: '',
    alamat: '',
    namaBank: '',
    noRekening: '',
    atasNamaRekening: '',
  });
  const [profileErrors, setProfileErrors] = useState<Record<string, string | undefined>>({});

  if (isLoading) return <PageLoader />;
  if (!agentData) {
    return <div className="p-8 text-center font-bold text-slate-500">{t('profile:agent.loadError')}</div>;
  }

  const isPerusahaan = isAgentPerusahaan(agentData.type);
  const perusahaan = agentData.perusahaanAgent;
  const commercial = isPerusahaan && perusahaan
    ? {
        namaBank: perusahaan.namaBank ?? agentData.namaBank,
        noRekening: perusahaan.noRekening ?? agentData.noRekening,
        atasNamaRekening: perusahaan.atasNamaRekening ?? agentData.atasNamaRekening,
      }
    : {
        namaBank: agentData.namaBank,
        noRekening: agentData.noRekening,
        atasNamaRekening: agentData.atasNamaRekening,
      };

  const handleUpload = async (docType: string, e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (!file.type.startsWith('image/') && file.type !== 'application/pdf') {
      toast.warning(t('profile:agent.invalidFileType'));
      e.target.value = '';
      return;
    }

    try {
      await uploadDocMutation.mutateAsync({ docType, file });
      toast.success(t('profile:agent.uploadSuccess'));
    } catch (error: any) {
      toast.error(handleApiError(error).message || t('common:errors.unexpected'));
    } finally {
      e.target.value = '';
    }
  };

  const openAccountModal = () => {
    setAccountForm({
      email: agentData.email || '',
      currentPassword: '',
      password: '',
      confirmPassword: '',
    });
    setAccountErrors({});
    setIsAccountModalOpen(true);
  };

  const openProfileModal = () => {
    setProfileForm({
      nik: agentData.nik || '',
      nama: agentData.nama || '',
      noHp: agentData.noHp || '',
      alamat: agentData.alamat || '',
      namaBank: commercial.namaBank || '',
      noRekening: commercial.noRekening || '',
      atasNamaRekening: commercial.atasNamaRekening || '',
    });
    setProfileErrors({});
    setIsProfileModalOpen(true);
  };

  const handleProfileSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    const nextErrors: Record<string, string> = {};
    if (profileForm.nik.trim() !== agentData.nik) {
      const nikError = getNikValidationError(profileForm.nik, 'NIK', {
        unchangedFrom: agentData.nik,
      });
      if (nikError) nextErrors.nik = nikError;
    }
    if (Object.keys(nextErrors).length > 0) {
      setProfileErrors(nextErrors);
      return;
    }

    const payload: {
      nik?: string;
      nama?: string;
      noHp?: string;
      alamat?: string;
      namaBank?: string;
      noRekening?: string;
      atasNamaRekening?: string;
    } = {};

    if (profileForm.nik.trim() !== agentData.nik) payload.nik = sanitizeNikInput(profileForm.nik);
    if (profileForm.nama.trim() !== agentData.nama) payload.nama = profileForm.nama.trim();
    if (profileForm.noHp.trim() !== agentData.noHp) payload.noHp = profileForm.noHp.trim();
    if (profileForm.alamat.trim() !== (agentData.alamat || '')) {
      payload.alamat = profileForm.alamat.trim();
    }

    if (!isPerusahaan) {
      if (profileForm.namaBank.trim() !== (commercial.namaBank || '')) {
        payload.namaBank = profileForm.namaBank.trim();
      }
      if (profileForm.noRekening.trim() !== (commercial.noRekening || '')) {
        payload.noRekening = profileForm.noRekening.trim();
      }
      if (profileForm.atasNamaRekening.trim() !== (commercial.atasNamaRekening || '')) {
        payload.atasNamaRekening = profileForm.atasNamaRekening.trim();
      }
    }

    if (Object.keys(payload).length === 0) {
      toast.info(t('profile:toast.noChanges'));
      setIsProfileModalOpen(false);
      return;
    }

    try {
      await updateProfileMutation.mutateAsync(payload);
      toast.success(t('profile:toast.updated'));
      setIsProfileModalOpen(false);
    } catch (error: any) {
      const { message, errors: backendErrors } = handleApiError(error);
      if (backendErrors && Array.isArray(backendErrors)) {
        const fieldErrors: Record<string, string> = {};
        backendErrors.forEach((err: { field: string; message: string }) => {
          fieldErrors[err.field] = err.message;
        });
        setProfileErrors(fieldErrors);
      } else {
        toast.error(message || t('common:errors.unexpected'));
      }
    }
  };

  const handleAccountSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (accountForm.password) {
      if (!accountForm.currentPassword) {
        setAccountErrors((prev) => ({
          ...prev,
          currentPassword: t('profile:validation.currentPasswordRequired'),
        }));
        return;
      }
      if (accountForm.password.length < 6) {
        toast.warning(t('profile:validation.passwordMinLength'));
        return;
      }
      if (accountForm.password !== accountForm.confirmPassword) {
        toast.warning(t('profile:validation.passwordMismatch'));
        return;
      }
    }

    try {
      const payload: { email?: string; currentPassword?: string; password?: string } = {};
      if (accountForm.email && accountForm.email !== agentData.email) payload.email = accountForm.email;
      if (accountForm.password) {
        payload.currentPassword = accountForm.currentPassword;
        payload.password = accountForm.password;
      }

      if (Object.keys(payload).length === 0) {
        toast.info(t('profile:toast.noChanges'));
        setIsAccountModalOpen(false);
        return;
      }

      await updateAccountMutation.mutateAsync(payload);
      setAccountForm((prev) => ({
        ...prev,
        currentPassword: '',
        password: '',
        confirmPassword: '',
      }));
      toast.success(t('profile:toast.updatedRelogin'));
      setIsAccountModalOpen(false);
      logout();
    } catch (error: any) {
      const { message, errors: backendErrors } = handleApiError(error);
      if (backendErrors && Array.isArray(backendErrors)) {
        const fieldErrors: Record<string, string> = {};
        backendErrors.forEach((err: { field: string; message: string }) => {
          fieldErrors[err.field] = err.message;
        });
        setAccountErrors(fieldErrors);
      } else {
        toast.error(message || t('common:errors.unexpected'));
      }
    }
  };

  const baseDocs = [{ key: 'fileSuratPernyataan', label: t('profile:agent.docs.suratPernyataan') }];

  const documentFields = !isPerusahaan
    ? [
        ...baseDocs,
        { key: 'fileKtp', label: t('profile:agent.docs.ktp') },
        { key: 'fileNpwp', label: t('profile:agent.docs.npwp') },
      ]
    : [
        ...baseDocs,
        { key: 'fileSuratKeterangan', label: t('profile:agent.docs.suratKeterangan') },
        { key: 'fileKtpDirektur', label: t('profile:agent.docs.ktpDirektur') },
        { key: 'fileNpwpPerusahaan', label: t('profile:agent.docs.npwpPerusahaan') },
      ];

  const totalPenjualan = agentData.penjualan?.length || 0;
  const penjualanLunas = agentData.penjualan?.filter((p: any) => p.status === 'LUNAS').length || 0;

  return (
    <div className="space-y-8">
      {agentData.status === 'PENDING' && (
        <div className="bg-amber-50 border border-amber-200 p-5 rounded-2xl shadow-sm flex items-start gap-4 text-amber-800">
          <AlertCircle className="shrink-0 mt-0.5" size={24} />
          <div>
            <h3 className="font-bold text-base mb-1">{t('profile:agent.pendingTitle')}</h3>
            <p className="text-sm font-medium leading-relaxed">
              {t('profile:agent.pendingDescBefore')}
              <strong>{t('profile:agent.pendingDescStrong')}</strong>
              {t('profile:agent.pendingDescAfter')}
            </p>
          </div>
        </div>
      )}

      <div className="bg-gradient-to-r from-blue-600 to-blue-600 p-8 rounded-2xl shadow-lg text-white flex flex-col md:flex-row justify-between items-start md:items-center gap-6">
        <div>
          <span className="px-3 py-1 bg-white/20 rounded-full text-[10px] font-bold uppercase tracking-widest backdrop-blur-sm border border-white/20 mb-3 inline-block">
            {t('profile:agent.badgeType', { type: agentData.type })}
          </span>
          {isPerusahaan && perusahaan ? (
            <>
              <h2 className="text-3xl font-black mb-1">{perusahaan.nama}</h2>
              <p className="text-blue-100 font-medium tracking-wide">
                {t('profile:agent.picLine', { nama: agentData.nama, nik: agentData.nik })}
              </p>
            </>
          ) : (
            <>
              <h2 className="text-3xl font-black mb-1">{agentData.nama}</h2>
              <p className="text-blue-100 font-medium tracking-wide">
                {t('profile:agent.nikLine', { nik: agentData.nik })}
              </p>
            </>
          )}
        </div>
        <div className="flex gap-4 w-full md:w-auto">
          <div className="bg-white/10 p-4 rounded-xl backdrop-blur-sm border border-white/20 flex-1 md:w-32 text-center">
            <p className="text-[10px] font-bold text-blue-100 uppercase tracking-widest mb-1">
              {t('profile:agent.totalClosing')}
            </p>
            <p className="text-2xl font-black">{totalPenjualan}</p>
          </div>
          <div className="bg-white/10 p-4 rounded-xl backdrop-blur-sm border border-white/20 flex-1 md:w-32 text-center">
            <p className="text-[10px] font-bold text-blue-100 uppercase tracking-widest mb-1">
              {t('profile:agent.lunasStatus')}
            </p>
            <p className="text-2xl font-black">{penjualanLunas}</p>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        <div className="lg:col-span-1 space-y-6">
          {isPerusahaan && perusahaan && (
            <div className="bg-white rounded-2xl border border-blue-100 shadow-sm p-6">
              <h3 className="font-bold text-slate-800 mb-4 border-b border-slate-100 pb-4 flex items-center gap-2">
                <Building2 size={16} className="text-blue-600" /> {t('profile:agent.companyDataTitle')}
              </h3>
              <div className="space-y-4 text-sm">
                <div>
                  <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-0.5">
                    {t('profile:agent.companyName')}
                  </p>
                  <p className="font-semibold text-slate-800">{perusahaan.nama}</p>
                </div>
                <div>
                  <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-0.5">
                    {t('profile:agent.npwp')}
                  </p>
                  <p className="font-semibold text-slate-800 font-mono">{perusahaan.npwp || '-'}</p>
                </div>
                <div className="rounded-xl border border-blue-100 bg-blue-50/50 p-4 space-y-2">
                  <p className="text-[10px] font-bold text-blue-800 uppercase tracking-wide">
                    {t('profile:agent.bankFromCompany')}
                  </p>
                  <div>
                    <p className="text-[10px] font-bold text-slate-500 uppercase">{t('profile:agent.bank')}</p>
                    <p className="font-semibold text-slate-900">{commercial.namaBank || '-'}</p>
                  </div>
                  <div>
                    <p className="text-[10px] font-bold text-slate-500 uppercase">{t('profile:agent.accountNo')}</p>
                    <p className="font-semibold text-slate-900 font-mono">{commercial.noRekening || '-'}</p>
                  </div>
                  <div>
                    <p className="text-[10px] font-bold text-slate-500 uppercase">{t('profile:agent.accountHolder')}</p>
                    <p className="font-semibold text-slate-900">{commercial.atasNamaRekening || '-'}</p>
                  </div>
                  <p className="text-[11px] text-slate-500 pt-2 border-t border-blue-100">
                    {t('profile:agent.companyBankNote')}
                  </p>
                </div>
              </div>
            </div>
          )}

          <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-6">
            <div className="flex justify-between items-center mb-6 border-b border-slate-100 pb-4">
              <h3 className="font-bold text-slate-800">
                {isPerusahaan ? t('profile:agent.bioPicTitle') : t('profile:agent.bioTitle')}
              </h3>
              <div className="flex gap-2">
                <button
                  onClick={openProfileModal}
                  className="p-2 bg-blue-50 hover:bg-blue-100 text-blue-600 rounded-lg transition-colors cursor-pointer"
                  title={t('profile:agent.editBioTooltip')}
                >
                  <Pencil size={16} />
                </button>
                <button
                  onClick={openAccountModal}
                  className="p-2 bg-slate-100 hover:bg-slate-200 text-slate-600 rounded-lg transition-colors cursor-pointer"
                  title={t('profile:agent.accountSettingsTooltip')}
                >
                  <Settings size={16} />
                </button>
              </div>
            </div>
            <div className="space-y-4 text-sm">
              {isPerusahaan && (
                <div>
                  <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-0.5">
                    {t('profile:agent.picNameLabel')}
                  </p>
                  <p className="font-semibold text-slate-800">{agentData.nama}</p>
                </div>
              )}
              <div>
                <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-0.5">
                  {t('profile:agent.nik')}
                </p>
                <p className="font-semibold text-slate-800 font-mono">{agentData.nik}</p>
              </div>
              <div>
                <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-0.5">
                  {t('profile:agent.whatsapp')}
                </p>
                <p className="font-semibold text-slate-800">{agentData.noHp}</p>
              </div>
              <div>
                <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-0.5">
                  {t('profile:agent.loginEmail')}
                </p>
                <p className="font-semibold text-slate-800">{agentData.email}</p>
              </div>
              <div>
                <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-0.5">
                  {t('profile:agent.fullAddress')}
                </p>
                <p className="font-medium text-slate-600 leading-relaxed">{agentData.alamat || '-'}</p>
              </div>
            </div>
          </div>

          {agentData.pics && agentData.pics.length > 0 && (
            <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-6">
              <h3 className="font-bold text-slate-800 mb-4 border-b border-slate-100 pb-4 flex items-center gap-2">
                <Users size={16} className="text-blue-600" /> {t('profile:agent.teamPicTitle')}
              </h3>
              <div className="space-y-3">
                {agentData.pics.map((pic: any, idx: number) => (
                  <div key={idx} className="p-3 bg-slate-50 border border-slate-100 rounded-xl">
                    <p className="font-bold text-slate-800 text-sm mb-1">{pic.nama}</p>
                    <p className="text-xs text-slate-500 font-medium">📞 {pic.noHp}</p>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        <div className="lg:col-span-2 space-y-6">
          <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-6">
            <h3 className="font-bold text-slate-800 mb-6 border-b border-slate-100 pb-4 flex items-center gap-2">
              <UploadCloud size={18} className="text-blue-600" />{' '}
              {isPerusahaan ? t('profile:agent.docsTitleCompany') : t('profile:agent.docsTitlePersonal')}
            </h3>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
              {documentFields.map(({ key, label }) => {
                const fileUrl = agentData[key as keyof AgentData] as string | null | undefined;
                return (
                  <div
                    key={key}
                    className="flex flex-col gap-3 p-4 border rounded-xl bg-slate-50/50 hover:bg-slate-50 transition-colors shadow-sm"
                  >
                    <span className="text-[11px] font-black uppercase tracking-wider text-slate-700 text-center">
                      {label}
                    </span>
                    {fileUrl ? (
                      <BuktiFileThumbnail
                        url={fileUrl}
                        onClick={() => setPreviewImage(fileUrl)}
                        alt={label}
                        className="aspect-[4/3] w-full"
                      />
                    ) : (
                      <div className="aspect-[4/3] w-full rounded-xl border-2 border-dashed flex items-center justify-center overflow-hidden relative border-slate-300 bg-slate-100">
                        <span className="text-[10px] font-bold text-slate-400 italic">{t('profile:agent.noDoc')}</span>
                      </div>
                    )}
                    <FileInput
                      label={fileUrl ? t('profile:agent.replaceDoc') : t('profile:agent.uploadDoc')}
                      accept="image/*,.pdf"
                      onChange={(e) => handleUpload(key, e)}
                      disabled={uploadDocMutation.isPending}
                    />
                    {key === 'fileSuratPernyataan' && !fileUrl && agentData.defaultSuratPernyataan && (
                      <button
                        type="button"
                        onClick={() =>
                          void downloadAuthFile(
                            agentData.defaultSuratPernyataan,
                            'Surat_Pernyataan_Agent.pdf',
                          )
                        }
                        className="mt-2 w-full px-3 py-2 bg-blue-50 hover:bg-blue-100 text-blue-700 text-[10px] font-bold uppercase tracking-widest text-center rounded-lg transition-colors border border-blue-100 cursor-pointer"
                      >
                        {t('profile:agent.downloadTemplate')}
                      </button>
                    )}
                  </div>
                );
              })}
            </div>
          </div>

          <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-6">
            <h3 className="font-bold text-slate-800 mb-4 border-b border-slate-100 pb-4 flex items-center gap-2">
              <ShoppingCart size={18} className="text-blue-600" /> {t('profile:agent.closingHistoryTitle')}
            </h3>

            {agentData.penjualan && agentData.penjualan.length > 0 ? (
              <div className="overflow-x-auto border border-slate-200 rounded-xl">
                <table className="w-full text-sm text-left border-collapse">
                  <thead className="bg-slate-50 text-[10px] uppercase font-bold text-slate-500 tracking-wider">
                    <tr>
                      <th className="p-4 border-b border-slate-200">{t('profile:agent.cols.customer')}</th>
                      <th className="p-4 border-b border-slate-200">{t('profile:agent.cols.kavling')}</th>
                      <th className="p-4 border-b border-slate-200 text-right">{t('profile:agent.cols.salePrice')}</th>
                      <th className="p-4 border-b border-slate-200 text-center">{t('profile:agent.cols.status')}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {agentData.penjualan.map((sale: any) => (
                      <tr key={sale.id} className="hover:bg-slate-50 transition-colors">
                        <td className="p-4">
                          <p className="font-bold text-slate-900">{sale.customer?.nama || '-'}</p>
                          <p className="text-[10px] text-slate-500 mt-1">{sale.noTransaksi}</p>
                        </td>
                        <td className="p-4 font-medium text-slate-700">
                          {t('profile:agent.blokUnit', {
                            perumahan: sale.kavling?.perumahan?.nama ?? '',
                            blok: sale.kavling?.blok ?? '',
                            unit: sale.kavling?.nomorUnit ?? '',
                          })}
                        </td>
                        <td className="p-4 text-right font-black text-slate-900 tabular-nums">
                          {formatRupiah(sale.hargaJual)}
                        </td>
                        <td className="p-4 text-center">
                          <span
                            className={`px-2.5 py-1 rounded-md text-[10px] font-bold uppercase tracking-wider ${sale.status === 'LUNAS' ? 'bg-green-100 text-green-700' : sale.status === 'BATAL' ? 'bg-red-100 text-red-700' : 'bg-blue-100 text-blue-700'}`}
                          >
                            {sale.status}
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <div className="text-center py-8 bg-slate-50 rounded-xl border border-dashed border-slate-200">
                <p className="text-sm text-slate-500 italic">{t('profile:agent.noClosingHistory')}</p>
              </div>
            )}
          </div>
        </div>
      </div>

      <Modal
        isOpen={isProfileModalOpen}
        onClose={() => setIsProfileModalOpen(false)}
        title={t('profile:agent.editBioModalTitle')}
      >
        <form onSubmit={handleProfileSubmit} className="space-y-4">
          <div className="p-4 bg-blue-50/50 rounded-xl border border-blue-100 mb-2">
            <p className="text-xs text-slate-600 leading-relaxed font-medium">
              {isPerusahaan ? t('profile:agent.editBioHintCompany') : t('profile:agent.editBioHintPersonal')}
            </p>
          </div>

          <Input
            label={t('profile:agent.nikKtpLabel')}
            name="nik"
            value={profileForm.nik}
            maxLength={16}
            error={profileErrors.nik}
            onChange={(e) => {
              setProfileForm({ ...profileForm, nik: sanitizeNikInput(e.target.value) });
              if (profileErrors.nik) setProfileErrors((prev) => ({ ...prev, nik: undefined }));
            }}
            placeholder={t('profile:agent.nikPlaceholder')}
            required
            inputMode="numeric"
          />

          <Input
            label={isPerusahaan ? t('profile:agent.picNameLabel') : t('profile:agent.fullNameLabel')}
            name="nama"
            value={profileForm.nama}
            error={profileErrors.nama}
            onChange={(e) => {
              setProfileForm({ ...profileForm, nama: e.target.value });
              if (profileErrors.nama) setProfileErrors((prev) => ({ ...prev, nama: undefined }));
            }}
            placeholder={t('profile:agent.namePlaceholder')}
            required
          />

          <Input
            label={t('profile:agent.waLabel')}
            name="noHp"
            value={profileForm.noHp}
            error={profileErrors.noHp}
            onChange={(e) => {
              setProfileForm({ ...profileForm, noHp: e.target.value });
              if (profileErrors.noHp) setProfileErrors((prev) => ({ ...prev, noHp: undefined }));
            }}
            placeholder={t('profile:agent.waPlaceholder')}
            required
          />

          <Input
            label={t('profile:agent.fullAddress')}
            name="alamat"
            value={profileForm.alamat}
            error={profileErrors.alamat}
            onChange={(e) => {
              setProfileForm({ ...profileForm, alamat: e.target.value });
              if (profileErrors.alamat) setProfileErrors((prev) => ({ ...prev, alamat: undefined }));
            }}
            placeholder={t('profile:agent.addressPlaceholder')}
          />

          {!isPerusahaan && (
            <div className="pt-4 border-t border-slate-100 space-y-4">
              <h4 className="text-xs font-bold text-slate-500 uppercase tracking-widest">
                {t('profile:agent.bankSectionTitle')}
              </h4>
              <Input
                label={t('profile:fields.bankName')}
                name="namaBank"
                value={profileForm.namaBank}
                error={profileErrors.namaBank}
                onChange={(e) => {
                  setProfileForm({ ...profileForm, namaBank: e.target.value });
                  if (profileErrors.namaBank) {
                    setProfileErrors((prev) => ({ ...prev, namaBank: undefined }));
                  }
                }}
                placeholder={t('profile:agent.bankPlaceholder')}
              />
              <Input
                label={t('profile:agent.accountNo')}
                name="noRekening"
                value={profileForm.noRekening}
                error={profileErrors.noRekening}
                onChange={(e) => {
                  setProfileForm({ ...profileForm, noRekening: e.target.value });
                  if (profileErrors.noRekening) {
                    setProfileErrors((prev) => ({ ...prev, noRekening: undefined }));
                  }
                }}
                placeholder={t('profile:agent.accountNoPlaceholder')}
              />
              <Input
                label={t('profile:fields.accountHolder')}
                name="atasNamaRekening"
                value={profileForm.atasNamaRekening}
                error={profileErrors.atasNamaRekening}
                onChange={(e) => {
                  setProfileForm({ ...profileForm, atasNamaRekening: e.target.value });
                  if (profileErrors.atasNamaRekening) {
                    setProfileErrors((prev) => ({ ...prev, atasNamaRekening: undefined }));
                  }
                }}
                placeholder={t('profile:agent.accountHolderPlaceholder')}
              />
            </div>
          )}

          <div className="flex justify-end gap-3 pt-4 border-t border-slate-100 mt-6">
            <button
              type="button"
              onClick={() => setIsProfileModalOpen(false)}
              className="px-6 py-2.5 text-sm font-bold text-slate-600 bg-white border border-slate-300 rounded-xl hover:bg-slate-50 transition cursor-pointer"
            >
              {t('common:actions.cancel')}
            </button>
            <button
              type="submit"
              disabled={updateProfileMutation.isPending}
              className="px-6 py-2.5 text-sm font-bold text-white bg-[#14332D] rounded-xl hover:bg-[#1D473F] shadow-md transition cursor-pointer disabled:opacity-50"
            >
              {updateProfileMutation.isPending ? t('profile:agent.saving') : t('profile:saveChanges')}
            </button>
          </div>
        </form>
      </Modal>

      <Modal
        isOpen={isAccountModalOpen}
        onClose={() => setIsAccountModalOpen(false)}
        title={t('profile:agent.accountModalTitle')}
      >
        <form onSubmit={handleAccountSubmit} className="space-y-4">
          <div className="p-4 bg-blue-50/50 rounded-xl border border-blue-100 mb-4">
            <p className="text-xs text-slate-600 leading-relaxed font-medium">
              {t('profile:agent.accountModalHint')}
            </p>
          </div>
          <Input
            label={t('profile:fields.email')}
            name="email"
            type="email"
            error={accountErrors.email}
            value={accountForm.email}
            onChange={(e) => {
              setAccountForm({ ...accountForm, email: e.target.value });
              if (accountErrors.email) setAccountErrors((prev) => ({ ...prev, email: undefined }));
            }}
            placeholder={t('profile:agent.emailPlaceholder')}
          />
          <Input
            label={t('profile:fields.currentPassword')}
            name="currentPassword"
            type="password"
            error={accountErrors.currentPassword}
            value={accountForm.currentPassword}
            onChange={(e) => {
              setAccountForm({ ...accountForm, currentPassword: e.target.value });
              if (accountErrors.currentPassword) {
                setAccountErrors((prev) => ({ ...prev, currentPassword: undefined }));
              }
            }}
            placeholder={t('profile:fields.currentPasswordPlaceholder')}
          />
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-1">
            <Input
              label={t('profile:fields.newPassword')}
              name="password"
              type="password"
              error={accountErrors.password}
              value={accountForm.password}
              onChange={(e) => {
                setAccountForm({ ...accountForm, password: e.target.value });
                if (accountErrors.password) setAccountErrors((prev) => ({ ...prev, password: undefined }));
              }}
              placeholder={t('profile:fields.newPasswordPlaceholder')}
            />
            <Input
              label={t('profile:fields.confirmPassword')}
              name="confirmPassword"
              type="password"
              value={accountForm.confirmPassword}
              onChange={(e) => setAccountForm({ ...accountForm, confirmPassword: e.target.value })}
              placeholder={t('profile:fields.confirmPasswordPlaceholder')}
            />
          </div>

          <div className="flex justify-end gap-3 pt-4 border-t border-[#E2DDD3] mt-6">
            <button
              type="button"
              onClick={() => setIsAccountModalOpen(false)}
              className="px-5 py-2 text-xs font-semibold text-[#16221F] bg-white border border-[#C9C2B4] rounded-[10px] hover:bg-[#EFECE5] transition cursor-pointer"
            >
              {t('common:actions.cancel')}
            </button>
            <button
              type="submit"
              disabled={updateAccountMutation.isPending}
              className="px-5 py-2 text-xs font-semibold text-white bg-[#14332D] rounded-[10px] hover:bg-[#1D473F] transition cursor-pointer disabled:opacity-50"
            >
              {updateAccountMutation.isPending ? t('common:status.loading') : t('profile:saveChanges')}
            </button>
          </div>
        </form>
      </Modal>

      <FilePreviewModal
        isOpen={!!previewImage}
        url={previewImage}
        onClose={() => setPreviewImage(null)}
        title={t('common:actions.preview')}
      />
    </div>
  );
};

export default AgentProfile;
