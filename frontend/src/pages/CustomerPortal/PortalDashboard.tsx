import React, { useState } from 'react';
import { useTranslation } from 'react-i18next';
import {
  useGetCustomerDashboard,
  useUploadMyBuktiTagihan,
  useUploadMyDocument,
  useUpdateMyAccount,
} from '../../hooks/queries/useCustomerPortal';
import Modal from '../../components/shared/Modal';
import Input from '../../components/shared/Input';
import { useAuth } from '../../context/AuthContext';
import {
  LogOut,
  User,
  Home,
  Clock,
  PlusCircle,
  CheckCircle2,
  UploadCloud,
  Settings,
  Hammer,
} from 'lucide-react';
import { formatRupiah, formatDate } from '../../utils/formatters';
import { handleApiError } from '../../utils/errorHandler';
import BuktiFileThumbnail from '../../components/shared/BuktiFileThumbnail';
import FilePreviewModal from '../../components/shared/FilePreviewModal';
import { getTagihanFileBuktiList } from '../../utils/tagihanBukti';
import BrandLogo from '../../components/shared/BrandLogo';
import LanguageSwitcher from '../../components/shared/LanguageSwitcher';
import { DashboardSkeleton } from '../../components/shared/Skeleton';
import QueryErrorState from '../../components/shared/QueryErrorState';
import { useToast } from '../../context/ToastContext';
import { useEnumLabel } from '../../utils/enumLabels';

interface PortalTahapan {
  id: number;
  namaTahapan: string;
  persentase: number;
  deskripsi: string | null;
  tanggal: string;
  foto: string[];
}

interface PortalTagihan {
  id: number;
  noTagihan: string;
  tujuan: string;
  pembayaran: string;
  nominal: number;
  jatuhTempo: string;
  status: string;
  fileBukti: string | null;
  fileBuktiList: string[];
}

interface PortalTransaksi {
  noTransaksi: string;
  kavling: string;
  perumahan: string;
  statusPenjualan: string;
  hargaJual: number;
  progressProyek?: {
    persentase: number;
    tahapan: PortalTahapan[];
  };
  tagihan: PortalTagihan[];
}

const TAGIHAN_BADGE_MAP: Record<string, string> = {
  LUNAS: 'bg-[#E8F5EE] text-[#1B6B4F] border-[#B8DFCA]',
  MENUNGGU_KONFIRMASI: 'bg-[#FEF4E6] text-[#9E5810] border-[#F3D4A8]',
  OVERDUE: 'bg-[#FCECEB] text-[#B43C32] border-[#F2C0BC]',
  BELUM_BAYAR: 'bg-[#FCECEB] text-[#B43C32] border-[#F2C0BC]',
};

const PortalDashboard = () => {
  const { t } = useTranslation(['portal', 'common']);
  const enumLabel = useEnumLabel();
  const toast = useToast();
  const { logout } = useAuth();

  const { data, isLoading, isError, error, refetch } = useGetCustomerDashboard();
  const uploadBuktiMutation = useUploadMyBuktiTagihan();
  const uploadMutation = useUploadMyDocument();
  const updateAccountMutation = useUpdateMyAccount();

  const [previewImage, setPreviewImage] = useState<string | null>(null);
  const [newDocName, setNewDocName] = useState('');

  const [isAccountModalOpen, setIsAccountModalOpen] = useState(false);
  const [accountForm, setAccountForm] = useState({
    username: '',
    email: '',
    currentPassword: '',
    password: '',
    confirmPassword: '',
  });
  const [accountErrors, setAccountErrors] = useState<Record<string, string | undefined>>({});

  if (isLoading) {
    return (
      <div className="min-h-screen bg-[#F6F4EF] p-6 max-w-6xl mx-auto">
        <DashboardSkeleton />
      </div>
    );
  }

  if (isError || !data) {
    return (
      <div className="min-h-screen bg-[#F6F4EF] flex items-center justify-center p-4">
        <QueryErrorState error={error} onRetry={() => refetch()} />
      </div>
    );
  }

  const { profil, transaksi } = data as {
    profil: {
      nama: string;
      nikKtp: string;
      noHp: string;
      email: string | null;
      pekerjaan: string | null;
      alamatKtp: string;
      fileKtp: string | null;
      fileKk: string | null;
      fileNpwp: string | null;
      dokumenLainnya?: Array<{ id?: string | number; nama: string; fileUrl: string | string[] }>;
    };
    transaksi: PortalTransaksi[];
  };

  const handleUpload = async (docType: string, e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      await uploadMutation.mutateAsync({ docType, file });
      toast.success(t('portal:toast.docUploaded'));
    } catch (err: unknown) {
      toast.error(handleApiError(err).message || t('common:errors.unexpected'));
    } finally {
      e.target.value = '';
    }
  };

  const handleUploadBuktiTagihan = async (id: number, e: React.ChangeEvent<HTMLInputElement>) => {
    const selected = e.target.files ? Array.from(e.target.files) : [];
    if (!selected.length) return;
    try {
      await uploadBuktiMutation.mutateAsync({ id, files: selected });
      toast.success(
        selected.length > 1
          ? t('portal:toast.proofUploadedMany', { count: selected.length })
          : t('portal:toast.proofUploadedOne'),
      );
    } catch (err: unknown) {
      toast.error(handleApiError(err).message || t('common:errors.unexpected'));
    } finally {
      e.target.value = '';
    }
  };

  const handleUploadLainnya = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!newDocName.trim()) {
      toast.warning(t('portal:toast.docNameRequired'));
      e.target.value = '';
      return;
    }
    if (!file.type.startsWith('image/') && file.type !== 'application/pdf') {
      toast.warning(t('portal:toast.invalidFileType'));
      e.target.value = '';
      return;
    }
    try {
      await uploadMutation.mutateAsync({ docType: 'lainnya', file, namaDokumen: newDocName });
      setNewDocName('');
      toast.success(t('portal:toast.extraDocUploaded'));
    } catch (err: unknown) {
      toast.error(handleApiError(err).message || t('common:errors.unexpected'));
    } finally {
      e.target.value = '';
    }
  };

  const openAccountModal = () => {
    setAccountForm({
      username: '',
      email: profil.email || '',
      currentPassword: '',
      password: '',
      confirmPassword: '',
    });
    setAccountErrors({});
    setIsAccountModalOpen(true);
  };

  const handleAccountSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (accountForm.password) {
      if (!accountForm.currentPassword) {
        setAccountErrors((prev) => ({
          ...prev,
          currentPassword: t('portal:account.currentPasswordRequired'),
        }));
        return;
      }
      if (accountForm.password.length < 6) {
        toast.warning(t('portal:toast.passwordMinLength'));
        return;
      }
      if (accountForm.password !== accountForm.confirmPassword) {
        toast.warning(t('portal:toast.passwordMismatch'));
        return;
      }
    }

    try {
      const payload: {
        username?: string;
        email?: string;
        currentPassword?: string;
        password?: string;
      } = {};

      if (accountForm.username.trim()) payload.username = accountForm.username.trim();
      if (accountForm.email && accountForm.email !== profil.email) {
        payload.email = accountForm.email;
      }
      if (accountForm.password) {
        payload.currentPassword = accountForm.currentPassword;
        payload.password = accountForm.password;
      }

      if (Object.keys(payload).length === 0) {
        toast.info(t('portal:toast.noChanges'));
        setIsAccountModalOpen(false);
        return;
      }

      await updateAccountMutation.mutateAsync(payload);
      setAccountForm({
        username: '',
        email: profil.email || '',
        currentPassword: '',
        password: '',
        confirmPassword: '',
      });
      setIsAccountModalOpen(false);
      toast.success(t('portal:toast.accountUpdated'));
      logout();
    } catch (err: unknown) {
      const { message, errors: backendErrors } = handleApiError(err);
      if (backendErrors && Array.isArray(backendErrors)) {
        const fieldErrors: Record<string, string> = {};
        backendErrors.forEach((item: { field: string; message: string }) => {
          fieldErrors[item.field] = item.message;
        });
        setAccountErrors(fieldErrors);
      } else {
        toast.error(message || t('common:errors.unexpected'));
      }
    }
  };

  const dokumenUtama = [
    { key: 'fileKtp', label: 'KTP' },
    { key: 'fileKk', label: t('portal:docs.kk') },
    { key: 'fileNpwp', label: 'NPWP' },
  ] as const;

  return (
    <div className="min-h-screen bg-[#F6F4EF] pb-12">
      <header className="bg-white border-b border-[#E2DDD3] sticky top-0 z-30 px-4 sm:px-6 py-3.5 flex justify-between items-center gap-3">
        <div className="flex items-center gap-2.5 min-w-0">
          <BrandLogo variant="full" size="sm" />
          <span className="hidden sm:inline-block text-xs font-semibold text-[#52605C] border-l border-[#E2DDD3] pl-2.5">
            {t('portal:title')}
          </span>
        </div>
        <div className="flex items-center gap-2 sm:gap-3 shrink-0">
          <LanguageSwitcher size="sm" />
          <button
            type="button"
            onClick={logout}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-[10px] text-xs font-semibold text-[#B43C32] bg-[#FCECEB] hover:bg-[#F8DAD7] transition-colors cursor-pointer"
          >
            <LogOut size={14} aria-hidden="true" />
            <span>{t('portal:logout')}</span>
          </button>
        </div>
      </header>

      <main className="max-w-6xl mx-auto mt-6 px-4 space-y-6">
        <section className="bg-white p-5 sm:p-6 rounded-[14px] border border-[#E2DDD3]">
          <div className="flex flex-wrap justify-between items-center gap-3 mb-5 border-b border-[#EFECE5] pb-4">
            <div className="flex items-center gap-3">
              <div className="p-2.5 bg-[#E6EFEA] text-[#14332D] rounded-[10px]">
                <User size={18} aria-hidden="true" />
              </div>
              <div>
                <h1 className="text-lg font-bold text-[#16221F]">{t('portal:profileSectionTitle')}</h1>
                <p className="text-xs text-[#52605C]">{t('portal:subtitle')}</p>
              </div>
            </div>
            <button
              type="button"
              onClick={openAccountModal}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-[#16221F] bg-[#EFECE5] hover:bg-[#E2DDD3] rounded-[10px] transition-colors cursor-pointer"
            >
              <Settings size={14} aria-hidden="true" />
              {t('portal:accountSettings')}
            </button>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <div>
              <h2 className="text-[11px] font-bold text-[#52605C] uppercase mb-3 tracking-wider">
                {t('portal:biodataTitle')}
              </h2>
              <div className="overflow-hidden border border-[#E2DDD3] rounded-[12px]">
                <table className="w-full text-xs sm:text-sm text-left border-collapse bg-white">
                  <tbody className="divide-y divide-[#EFECE5]">
                    <tr>
                      <td className="py-2.5 px-4 font-semibold text-[#52605C] w-2/5 bg-[#EFECE5]/50">
                        {t('portal:fields.fullName')}
                      </td>
                      <td className="py-2.5 px-4 font-semibold text-[#16221F] break-words">
                        {profil.nama}
                      </td>
                    </tr>
                    <tr>
                      <td className="py-2.5 px-4 font-semibold text-[#52605C] w-2/5 bg-[#EFECE5]/50">
                        {t('portal:fields.nik')}
                      </td>
                      <td className="py-2.5 px-4 font-mono text-[#16221F] tabular-nums">
                        {profil.nikKtp}
                      </td>
                    </tr>
                    <tr>
                      <td className="py-2.5 px-4 font-semibold text-[#52605C] w-2/5 bg-[#EFECE5]/50">
                        {t('portal:fields.phone')}
                      </td>
                      <td className="py-2.5 px-4 text-[#16221F] tabular-nums">{profil.noHp}</td>
                    </tr>
                    <tr>
                      <td className="py-2.5 px-4 font-semibold text-[#52605C] w-2/5 bg-[#EFECE5]/50">
                        {t('portal:fields.email')}
                      </td>
                      <td className="py-2.5 px-4 text-[#16221F] break-all">
                        {profil.email || '-'}
                      </td>
                    </tr>
                    <tr>
                      <td className="py-2.5 px-4 font-semibold text-[#52605C] w-2/5 bg-[#EFECE5]/50">
                        {t('portal:fields.occupation')}
                      </td>
                      <td className="py-2.5 px-4 text-[#16221F]">
                        {profil.pekerjaan || '-'}
                      </td>
                    </tr>
                    <tr>
                      <td className="py-2.5 px-4 font-semibold text-[#52605C] w-2/5 bg-[#EFECE5]/50">
                        {t('portal:fields.address')}
                      </td>
                      <td className="py-2.5 px-4 text-[#16221F] leading-relaxed">
                        {profil.alamatKtp}
                      </td>
                    </tr>
                  </tbody>
                </table>
              </div>
            </div>

            <div>
              <h2 className="text-[11px] font-bold text-[#52605C] uppercase mb-3 tracking-wider">
                {t('portal:docsTitle')}
              </h2>
              <div className="overflow-x-auto border border-[#E2DDD3] rounded-[12px]">
                <table className="w-full text-xs sm:text-sm text-left border-collapse bg-white">
                  <thead className="bg-[#EFECE5]/70 text-[10px] uppercase font-bold text-[#52605C] tracking-wider border-b border-[#E2DDD3]">
                    <tr>
                      <th className="py-2.5 px-4">{t('portal:docs.nameCol')}</th>
                      <th className="py-2.5 px-4 text-center">{t('portal:docs.statusCol')}</th>
                      <th className="py-2.5 px-4 text-center">{t('common:table.actions')}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#EFECE5]">
                    {dokumenUtama.map(({ key, label }) => {
                      const fileUrl = profil[key];
                      return (
                        <tr key={key} className="hover:bg-[#EFECE5]/30 transition-colors">
                          <td className="py-2.5 px-4 font-semibold text-[#16221F]">{label}</td>
                          <td className="py-2.5 px-4 text-center">
                            {fileUrl ? (
                              <BuktiFileThumbnail
                                url={fileUrl}
                                onClick={() => setPreviewImage(fileUrl)}
                                className="w-14 h-10 mx-auto"
                              />
                            ) : (
                              <span className="text-[10px] font-bold text-[#B43C32] bg-[#FCECEB] px-2 py-1 rounded-full">
                                {t('portal:docs.missing')}
                              </span>
                            )}
                          </td>
                          <td className="py-2.5 px-4 text-center">
                            <label
                              className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-[10px] font-bold uppercase tracking-wider rounded-[10px] transition-colors cursor-pointer ${
                                fileUrl
                                  ? 'bg-[#EFECE5] text-[#16221F] hover:bg-[#E2DDD3]'
                                  : 'bg-[#14332D] text-white hover:bg-[#1D473F]'
                              }`}
                            >
                              <UploadCloud size={13} aria-hidden="true" />
                              {uploadMutation.isPending
                                ? t('common:status.loading')
                                : fileUrl
                                  ? t('portal:docs.replace')
                                  : t('common:actions.upload')}
                              <input
                                type="file"
                                className="hidden"
                                accept="image/*,.pdf"
                                onChange={(e) => handleUpload(key, e)}
                                disabled={uploadMutation.isPending}
                              />
                            </label>
                          </td>
                        </tr>
                      );
                    })}
                    {profil.dokumenLainnya?.flatMap((doc, docIdx) => {
                      const urls = Array.isArray(doc.fileUrl) ? doc.fileUrl : [doc.fileUrl];
                      return urls.filter(Boolean).map((url, urlIdx) => (
                        <tr key={`${doc.id ?? doc.nama}-${docIdx}-${urlIdx}`} className="hover:bg-[#EFECE5]/30 transition-colors">
                          <td className="py-2.5 px-4 font-semibold text-[#16221F]">
                            {doc.nama}{urls.length > 1 ? ` (${urlIdx + 1})` : ''}
                          </td>
                          <td className="py-2.5 px-4 text-center">
                            <BuktiFileThumbnail
                              url={url}
                              onClick={() => setPreviewImage(url)}
                              className="w-14 h-10 mx-auto"
                            />
                          </td>
                          <td className="py-2.5 px-4 text-center">
                            <span className="inline-flex items-center justify-center gap-1 text-[10px] font-bold text-[#1B6B4F] bg-[#E8F5EE] px-2.5 py-1 rounded-full border border-[#B8DFCA]">
                              <CheckCircle2 size={12} aria-hidden="true" />
                              {t('portal:docs.uploaded')}
                            </span>
                          </td>
                        </tr>
                      ));
                    })}
                    <tr className="bg-[#EFECE5]/40">
                      <td className="py-3 px-4">
                        <input
                          type="text"
                          value={newDocName}
                          onChange={(e) => setNewDocName(e.target.value)}
                          placeholder={t('portal:docs.extraPlaceholder')}
                          aria-label={t('portal:docs.extraPlaceholder')}
                          className="w-full px-3 py-1.5 text-xs font-medium rounded-[10px] border border-[#C9C2B4] outline-none focus:border-[#14332D] bg-white text-[#16221F]"
                        />
                      </td>
                      <td colSpan={2} className="py-3 px-4 text-right">
                        <label
                          className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-[10px] font-bold uppercase tracking-wider rounded-[10px] transition-colors ${
                            !newDocName.trim() || uploadMutation.isPending
                              ? 'bg-[#E2DDD3] text-[#6E7B77] cursor-not-allowed'
                              : 'bg-[#14332D] text-white hover:bg-[#1D473F] cursor-pointer'
                          }`}
                        >
                          <PlusCircle size={13} aria-hidden="true" />
                          {uploadMutation.isPending
                            ? t('common:status.loading')
                            : t('portal:docs.addAndUpload')}
                          <input
                            type="file"
                            className="hidden"
                            accept="image/*,application/pdf"
                            onChange={handleUploadLainnya}
                            disabled={uploadMutation.isPending || !newDocName.trim()}
                          />
                        </label>
                      </td>
                    </tr>
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        </section>

        <section className="space-y-5">
          <h2 className="text-lg font-bold text-[#16221F] flex items-center gap-2 px-1">
            <Home className="text-[#14332D]" size={20} aria-hidden="true" />
            {t('portal:unitsAndInvoices')}
          </h2>

          {transaksi.length === 0 ? (
            <div className="bg-white p-8 rounded-[14px] border border-[#E2DDD3] text-center text-sm text-[#52605C]">
              {t('portal:emptyTransactions')}
            </div>
          ) : (
            transaksi.map((trx) => {
              const progressPct = trx.progressProyek?.persentase ?? 0;
              const tahapanList = trx.progressProyek?.tahapan ?? [];

              return (
                <div
                  key={trx.noTransaksi}
                  className="bg-white rounded-[14px] border border-[#E2DDD3] overflow-hidden"
                >
                  <div className="p-5 bg-[#14332D] text-white flex flex-col sm:flex-row justify-between sm:items-center gap-3">
                    <div>
                      <p className="text-[11px] text-[#CBD7D3] font-semibold uppercase tracking-wider mb-0.5">
                        {trx.perumahan}
                      </p>
                      <p className="text-lg sm:text-xl font-bold">{trx.kavling}</p>
                    </div>
                    <div className="text-left sm:text-right">
                      <p className="text-[11px] text-[#CBD7D3] font-semibold uppercase tracking-wider mb-1">
                        {t('portal:salesStatus')}
                      </p>
                      <span className="inline-block px-3 py-1 rounded-full text-xs font-bold tracking-wider uppercase bg-white/15 text-white">
                        {enumLabel('penjualanStatus', trx.statusPenjualan)}
                      </span>
                    </div>
                  </div>

                  {/* Progress Pembangunan Unit */}
                  <div className="p-5 border-b border-[#E2DDD3] bg-[#F6F4EF]/50">
                    <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
                      <div className="flex items-center gap-2">
                        <Hammer size={16} className="text-[#14332D]" aria-hidden="true" />
                        <h3 className="text-sm font-bold text-[#16221F]">
                          {t('portal:progress.title')}
                        </h3>
                      </div>
                      <span className="text-xs font-bold text-[#14332D] bg-[#E6EFEA] px-3 py-1 rounded-full tabular-nums">
                        {progressPct}%
                      </span>
                    </div>

                    <div className="w-full h-2.5 bg-[#E2DDD3] rounded-full overflow-hidden mb-4">
                      <div
                        className="h-full bg-[#1B6B4F] rounded-full transition-all duration-300"
                        style={{ width: `${Math.min(100, Math.max(0, progressPct))}%` }}
                      />
                    </div>

                    {tahapanList.length === 0 ? (
                      <p className="text-xs text-[#6E7B77]">{t('portal:progress.empty')}</p>
                    ) : (
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                        {tahapanList.map((th) => (
                          <div
                            key={th.id}
                            className="bg-white rounded-[12px] border border-[#E2DDD3] p-3.5 space-y-2"
                          >
                            <div className="flex items-start justify-between gap-2">
                              <div>
                                <p className="text-xs font-bold text-[#16221F]">{th.namaTahapan}</p>
                                <p className="text-[11px] text-[#6E7B77] tabular-nums">
                                  {formatDate(th.tanggal)}
                                </p>
                              </div>
                              <span className="text-xs font-bold text-[#1B6B4F] tabular-nums">
                                {th.persentase}%
                              </span>
                            </div>
                            {th.deskripsi && (
                              <p className="text-xs text-[#52605C] leading-relaxed">{th.deskripsi}</p>
                            )}
                            {th.foto.length > 0 && (
                              <div className="flex flex-wrap gap-2 pt-1">
                                {th.foto.map((url, idx) => (
                                  <BuktiFileThumbnail
                                    key={`${th.id}-foto-${idx}`}
                                    url={url}
                                    onClick={() => setPreviewImage(url)}
                                    className="w-16 h-12"
                                  />
                                ))}
                              </div>
                            )}
                          </div>
                        ))}
                      </div>
                    )}
                  </div>

                  {/* Mobile Card View (< md) so Rp amounts never get clipped at 390px */}
                  <div className="md:hidden divide-y divide-[#EFECE5]">
                    {trx.tagihan.length === 0 ? (
                      <p className="p-6 text-center text-xs text-[#6E7B77]">
                        {t('portal:invoices.empty')}
                      </p>
                    ) : (
                      trx.tagihan.map((inv) => {
                        const buktiList = getTagihanFileBuktiList(inv);
                        const canUploadBukti =
                          inv.status === 'BELUM_BAYAR' || inv.status === 'MENUNGGU_KONFIRMASI';
                        return (
                          <div key={inv.noTagihan} className="p-4 space-y-2.5">
                            <div className="flex items-start justify-between gap-2">
                              <p className="text-xs font-bold text-[#16221F]">{inv.pembayaran}</p>
                              <span
                                className={`px-2 py-0.5 rounded-full text-[10px] font-bold border shrink-0 ${
                                  TAGIHAN_BADGE_MAP[inv.status] ??
                                  'bg-[#EFECE5] text-[#4E5753] border-[#D7D2C7]'
                                }`}
                              >
                                {enumLabel('tagihanStatus', inv.status)}
                              </span>
                            </div>
                            <div className="flex items-center justify-between text-xs">
                              <span className="text-[#52605C] flex items-center gap-1 tabular-nums">
                                <Clock size={12} aria-hidden="true" />
                                {formatDate(inv.jatuhTempo)}
                              </span>
                              <span className="font-bold text-[#16221F] tabular-nums">
                                {formatRupiah(inv.nominal)}
                              </span>
                            </div>
                            <div className="flex flex-wrap items-center gap-2 pt-1">
                              <a
                                href={`/verify/${inv.status === 'LUNAS' ? inv.noTagihan.replace('INV-', 'KWT-') : inv.noTagihan}`}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="px-3 py-1.5 bg-[#EFECE5] text-[#16221F] hover:bg-[#E2DDD3] text-[10px] uppercase tracking-wider font-bold rounded-[10px] transition-colors"
                              >
                                {inv.status === 'LUNAS'
                                  ? t('portal:invoices.receipt')
                                  : t('portal:invoices.invoice')}
                              </a>
                              {canUploadBukti && (
                                <label className="px-3 py-1.5 bg-[#14332D] text-white text-[10px] uppercase tracking-wider font-bold rounded-[10px] cursor-pointer hover:bg-[#1D473F] transition-colors inline-flex items-center gap-1.5">
                                  <UploadCloud size={13} aria-hidden="true" />
                                  {uploadBuktiMutation.isPending
                                    ? t('common:status.loading')
                                    : buktiList.length > 0
                                      ? t('portal:invoices.addProof')
                                      : t('portal:invoices.uploadProof')}
                                  <input
                                    type="file"
                                    className="hidden"
                                    multiple
                                    accept="image/*,application/pdf"
                                    onChange={(e) => handleUploadBuktiTagihan(inv.id, e)}
                                    disabled={uploadBuktiMutation.isPending}
                                  />
                                </label>
                              )}
                              {buktiList.length > 0 && (
                                <div className="flex items-center gap-1.5 flex-wrap">
                                  {buktiList.slice(0, 3).map((url, index) => (
                                    <BuktiFileThumbnail
                                      key={`${inv.id}-mob-${index}`}
                                      url={url}
                                      onClick={() => setPreviewImage(url)}
                                      className="w-12 h-8"
                                    />
                                  ))}
                                </div>
                              )}
                            </div>
                          </div>
                        );
                      })
                    )}
                  </div>

                  {/* Desktop Table View (md+) */}
                  <div className="hidden md:block overflow-x-auto">
                    <table className="w-full text-left text-xs sm:text-sm border-collapse min-w-[700px]">
                      <thead className="bg-[#EFECE5]/60 text-[10px] uppercase font-bold text-[#52605C] tracking-wider">
                        <tr>
                          <th className="p-4 border-b border-[#E2DDD3]">{t('portal:invoices.descCol')}</th>
                          <th className="p-4 border-b border-[#E2DDD3]">{t('portal:invoices.dueCol')}</th>
                          <th className="p-4 border-b border-[#E2DDD3] text-right">{t('portal:invoices.amountCol')}</th>
                          <th className="p-4 border-b border-[#E2DDD3] text-center">{t('common:table.actions')}</th>
                          <th className="p-4 border-b border-[#E2DDD3] text-center">{t('portal:invoices.docsCol')}</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#EFECE5]">
                        {trx.tagihan.map((inv) => {
                          const buktiList = getTagihanFileBuktiList(inv);
                          const canUploadBukti =
                            inv.status === 'BELUM_BAYAR' || inv.status === 'MENUNGGU_KONFIRMASI';
                          return (
                            <tr key={inv.noTagihan} className="hover:bg-[#EFECE5]/30 transition-colors">
                              <td className="p-4 font-semibold text-[#16221F]">{inv.pembayaran}</td>
                              <td className="p-4 text-[#52605C]">
                                <span className="flex items-center gap-1.5 tabular-nums">
                                  <Clock className="text-[#6E7B77]" size={14} aria-hidden="true" />
                                  {formatDate(inv.jatuhTempo)}
                                </span>
                              </td>
                              <td className="p-4 text-right font-bold text-[#16221F] tabular-nums">
                                {formatRupiah(inv.nominal)}
                              </td>
                              <td className="p-4 text-center">
                                <span
                                  className={`px-2.5 py-1 rounded-full text-[10px] font-bold uppercase tracking-wider border ${
                                    TAGIHAN_BADGE_MAP[inv.status] ??
                                    'bg-[#EFECE5] text-[#4E5753] border-[#D7D2C7]'
                                  }`}
                                >
                                  {enumLabel('tagihanStatus', inv.status)}
                                </span>
                              </td>
                              <td className="p-4 text-center">
                                <div className="flex items-center justify-center gap-2.5">
                                  <a
                                    href={`/verify/${inv.status === 'LUNAS' ? inv.noTagihan.replace('INV-', 'KWT-') : inv.noTagihan}`}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="px-3 py-1.5 bg-[#EFECE5] text-[#16221F] hover:bg-[#E2DDD3] text-[10px] uppercase tracking-wider font-bold rounded-[10px] transition-colors shrink-0"
                                  >
                                    {inv.status === 'LUNAS'
                                      ? t('portal:invoices.receipt')
                                      : t('portal:invoices.invoice')}
                                  </a>
                                  {canUploadBukti && (
                                    <label className="px-3 py-1.5 bg-[#14332D] text-white text-[10px] uppercase tracking-wider font-bold rounded-[10px] cursor-pointer hover:bg-[#1D473F] transition-colors shrink-0 flex items-center gap-1.5">
                                      <UploadCloud size={13} aria-hidden="true" />
                                      {uploadBuktiMutation.isPending
                                        ? t('common:status.loading')
                                        : buktiList.length > 0
                                          ? t('portal:invoices.addProof')
                                          : t('portal:invoices.uploadProof')}
                                      <input
                                        type="file"
                                        className="hidden"
                                        multiple
                                        accept="image/*,application/pdf"
                                        onChange={(e) => handleUploadBuktiTagihan(inv.id, e)}
                                        disabled={uploadBuktiMutation.isPending}
                                      />
                                    </label>
                                  )}
                                  {buktiList.length > 0 ? (
                                    <div className="flex items-center gap-1.5 flex-wrap justify-center max-w-[200px]">
                                      {buktiList.slice(0, 3).map((url, index) => (
                                        <BuktiFileThumbnail
                                          key={`${inv.id}-bukti-${index}`}
                                          url={url}
                                          onClick={() => setPreviewImage(url)}
                                          className="w-14 h-9"
                                        />
                                      ))}
                                      {buktiList.length > 3 && (
                                        <span className="text-[10px] font-bold text-[#52605C]">
                                          +{buktiList.length - 3}
                                        </span>
                                      )}
                                    </div>
                                  ) : (
                                    !canUploadBukti && (
                                      <span className="text-[11px] text-[#6E7B77]">-</span>
                                    )
                                  )}
                                </div>
                              </td>
                            </tr>
                          );
                        })}
                        {trx.tagihan.length === 0 && (
                          <tr>
                            <td colSpan={5} className="p-6 text-center text-[#6E7B77]">
                              {t('portal:invoices.empty')}
                            </td>
                          </tr>
                        )}
                      </tbody>
                    </table>
                  </div>
                </div>
              );
            })
          )}
        </section>
      </main>

      <Modal
        isOpen={isAccountModalOpen}
        onClose={() => setIsAccountModalOpen(false)}
        title={t('portal:account.modalTitle')}
      >
        <form onSubmit={handleAccountSubmit} className="space-y-4">
          <div className="p-3.5 bg-[#E6EFEA] rounded-[10px] border border-[#B8DFCA]">
            <p className="text-xs text-[#14332D] leading-relaxed font-medium">
              {t('portal:account.helper')}
            </p>
          </div>

          <Input
            label={t('portal:account.newUsername')}
            name="username"
            type="text"
            error={accountErrors.username}
            value={accountForm.username}
            onChange={(e) => {
              setAccountForm({ ...accountForm, username: e.target.value });
              if (accountErrors.username) setAccountErrors((prev) => ({ ...prev, username: undefined }));
            }}
            placeholder={t('portal:account.newUsernamePlaceholder')}
          />

          <Input
            label={t('portal:account.newEmail')}
            name="email"
            type="email"
            error={accountErrors.email}
            value={accountForm.email}
            onChange={(e) => {
              setAccountForm({ ...accountForm, email: e.target.value });
              if (accountErrors.email) setAccountErrors((prev) => ({ ...prev, email: undefined }));
            }}
            placeholder="nama@email.com"
          />

          <Input
            label={t('portal:account.currentPassword')}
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
            placeholder={t('portal:account.currentPasswordPlaceholder')}
          />

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-1">
            <Input
              label={t('portal:account.newPassword')}
              name="password"
              type="password"
              error={accountErrors.password}
              value={accountForm.password}
              onChange={(e) => {
                setAccountForm({ ...accountForm, password: e.target.value });
                if (accountErrors.password) setAccountErrors((prev) => ({ ...prev, password: undefined }));
              }}
              placeholder={t('portal:account.minChars')}
            />
            <Input
              label={t('portal:account.confirmPassword')}
              name="confirmPassword"
              type="password"
              value={accountForm.confirmPassword}
              onChange={(e) => setAccountForm({ ...accountForm, confirmPassword: e.target.value })}
              placeholder={t('portal:account.retypePassword')}
            />
          </div>

          <div className="flex justify-end gap-3 pt-4 border-t border-[#E2DDD3] mt-4">
            <button
              type="button"
              onClick={() => setIsAccountModalOpen(false)}
              className="px-5 py-2 text-xs font-semibold text-[#16221F] bg-white border border-[#C9C2B4] rounded-[10px] hover:bg-[#EFECE5] transition-colors cursor-pointer"
            >
              {t('common:actions.cancel')}
            </button>
            <button
              type="submit"
              disabled={updateAccountMutation.isPending}
              className="px-5 py-2 text-xs font-semibold text-white bg-[#14332D] rounded-[10px] hover:bg-[#1D473F] transition-colors cursor-pointer disabled:opacity-50"
            >
              {updateAccountMutation.isPending
                ? t('common:status.loading')
                : t('portal:account.saveChanges')}
            </button>
          </div>
        </form>
      </Modal>

      <FilePreviewModal
        isOpen={!!previewImage}
        url={previewImage}
        onClose={() => setPreviewImage(null)}
        title={t('portal:docPreviewTitle')}
      />
    </div>
  );
};

export default PortalDashboard;
