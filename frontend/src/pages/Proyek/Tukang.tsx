import { useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { FileSpreadsheet, HardHat, UploadCloud } from 'lucide-react';
import DataTable from '../../components/shared/DataTable';
import Modal from '../../components/shared/Modal';
import Input from '../../components/shared/Input';
import BuktiFileThumbnail from '../../components/shared/BuktiFileThumbnail';
import FilePreviewModal from '../../components/shared/FilePreviewModal';
import { useAuthFileUrl } from '../../hooks/useAuthFileUrl';
import PageLoader from '../PageLoader';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { useConfirm } from '../../context/ConfirmContext';
import { usePermission } from '../../hooks/usePermission';
import {
  useDeleteTukang,
  useGetTukangList,
  useUploadTukangKtp,
  useUpsertTukang,
} from '../../hooks/queries/useTukang';
import { tukangService, type TukangData } from '../../services/tukang.service';
import { handleApiError } from '../../utils/errorHandler';
import { getNikValidationError, isNikDuplicate, normalizeNikInput } from '../../utils/nik';
import {
  TUKANG_MAX_JUMLAH_ANAK,
  formatTukangStatusPernikahan,
  initialTukangMaritalForm,
  tukangMaritalFromData,
  tukangMaritalToPayload,
  validateTukangMaritalForm,
  type TukangMaritalFormValue,
} from '../../utils/tukang';

interface TukangFormState {
  nik: string;
  nama: string;
  marital: TukangMaritalFormValue;
}

const initialForm = (): TukangFormState => ({
  nik: '',
  nama: '',
  marital: initialTukangMaritalForm(),
});

const isPdfUrl = (url: string) =>
  url.split('?')[0].toLowerCase().endsWith('.pdf') || url.includes('application/pdf');

const TukangMaritalFields = ({
  marital,
  onChange,
  errors,
  idPrefix,
}: {
  marital: TukangMaritalFormValue;
  onChange: (next: TukangMaritalFormValue) => void;
  errors: Partial<Record<'sudahMenikah' | 'jumlahAnak', string>>;
  idPrefix: string;
}) => {
  const { t } = useTranslation('proyek');
  return (
  <div className="space-y-3">
    <div>
      <label className="block text-sm font-medium text-slate-700 mb-1.5">
        {t('tukang.maritalStatusLabel')}
      </label>
      <select
        id={`${idPrefix}-sudah-menikah`}
        name="sudahMenikah"
        value={marital.sudahMenikah === '' ? '' : marital.sudahMenikah ? '1' : '0'}
        onChange={(e) => {
          const value = e.target.value;
          if (value === '') {
            onChange({ sudahMenikah: '', jumlahAnak: '' });
            return;
          }
          const sudahMenikah = value === '1';
          onChange({
            sudahMenikah,
            jumlahAnak: sudahMenikah ? marital.jumlahAnak : 0,
          });
        }}
        className={`w-full px-3 py-2 border rounded-lg text-sm text-black ${
          errors.sudahMenikah ? 'border-red-400' : 'border-slate-200'
        }`}
      >
        <option value="">{t('tukang.selectStatus')}</option>
        <option value="0">{t('tukang.unmarried')}</option>
        <option value="1">{t('tukang.married')}</option>
      </select>
      {errors.sudahMenikah && (
        <p className="mt-1 text-xs text-red-600">{errors.sudahMenikah}</p>
      )}
    </div>
    {marital.sudahMenikah === true && (
      <div>
        <label
          htmlFor={`${idPrefix}-jumlah-anak`}
          className="block text-sm font-medium text-slate-700 mb-1.5"
        >
          {t('tukang.childrenCountLabel')}
        </label>
        <select
          id={`${idPrefix}-jumlah-anak`}
          name="jumlahAnak"
          value={marital.jumlahAnak === '' ? '' : String(marital.jumlahAnak)}
          onChange={(e) =>
            onChange({
              ...marital,
              jumlahAnak: e.target.value === '' ? '' : Number(e.target.value),
            })
          }
          className={`w-full px-3 py-2 border rounded-lg text-sm text-black ${
            errors.jumlahAnak ? 'border-red-400' : 'border-slate-200'
          }`}
        >
          <option value="">{t('tukang.selectChildrenCount')}</option>
          {Array.from({ length: TUKANG_MAX_JUMLAH_ANAK + 1 }, (_, i) => (
            <option key={i} value={i}>
              {t('tukang.childrenOption', { count: i })}
            </option>
          ))}
        </select>
        {errors.jumlahAnak && (
          <p className="mt-1 text-xs text-red-600">{errors.jumlahAnak}</p>
        )}
      </div>
    )}
  </div>
  );
};

const Tukang = () => {
  const { t } = useTranslation(['proyek', 'common']);
  const toast = useToast();
  const confirm = useConfirm();
  const { user } = useAuth();
  const isMandor = user?.role === 'MANDOR';
  const { canCreate, canUpdate } = usePermission('SPK');
  const canManage = isMandor ? true : canCreate || canUpdate;

  const [search, setSearch] = useState('');
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingNik, setEditingNik] = useState<string | null>(null);
  const [form, setForm] = useState<TukangFormState>(initialForm);
  const [errors, setErrors] = useState<Partial<Record<string, string>>>({});
  const [existingFileKtp, setExistingFileKtp] = useState<string | null>(null);
  const [ktpFile, setKtpFile] = useState<File | null>(null);
  const [ktpPreview, setKtpPreview] = useState<string | null>(null);
  const [previewKtpUrl, setPreviewKtpUrl] = useState<string | null>(null);
  const [isExporting, setIsExporting] = useState(false);
  const ktpInputRef = useRef<HTMLInputElement>(null);

  const { data: list = [], isLoading } = useGetTukangList(search || undefined);
  const upsertMutation = useUpsertTukang();
  const uploadKtpMutation = useUploadTukangKtp();
  const deleteMutation = useDeleteTukang();

  const handleExportExcel = async () => {
    setIsExporting(true);
    try {
      await tukangService.exportExcel(search || undefined);
    } catch (err: unknown) {
      toast.error(handleApiError(err).message ?? t('proyek:common.errorGeneric'));
    } finally {
      setIsExporting(false);
    }
  };

  const columns = [
    { header: t('proyek:tukang.cols.nik'), accessor: 'nik' as const },
    { header: t('proyek:tukang.cols.name'), accessor: 'nama' as const },
    {
      header: t('proyek:tukang.cols.maritalStatus'),
      accessor: 'sudahMenikah' as const,
      render: (_: boolean | null, row: TukangData) => (
        <span className="text-slate-600">
          {formatTukangStatusPernikahan(row.sudahMenikah, row.jumlahAnak)}
        </span>
      ),
    },
    ...(!isMandor
      ? [
          {
            header: t('proyek:tukang.cols.mandor'),
            accessor: 'mandorUsername' as const,
            render: (val: string | null | undefined) => (
              <span className="text-slate-600">{val || '—'}</span>
            ),
          },
        ]
      : []),
    {
      header: t('proyek:tukang.cols.ktp'),
      accessor: 'fileKtp' as const,
      render: (val: string | null | undefined) => {
        if (!val) return <span className="text-slate-400">—</span>;
        return (
          <BuktiFileThumbnail
            url={val}
            onClick={() => setPreviewKtpUrl(val)}
            alt={t('proyek:tukang.ktpAlt')}
            className="w-14 h-10"
          />
        );
      },
    },
  ];

  const resetKtpState = () => {
    if (ktpPreview?.startsWith('blob:')) URL.revokeObjectURL(ktpPreview);
    setExistingFileKtp(null);
    setKtpFile(null);
    setKtpPreview(null);
    if (ktpInputRef.current) ktpInputRef.current.value = '';
  };

  const openCreate = () => {
    setEditingNik(null);
    setForm(initialForm());
    setErrors({});
    resetKtpState();
    setIsModalOpen(true);
  };

  const openEdit = (row: TukangData) => {
    setEditingNik(row.nik);
    setForm({
      nik: row.nik,
      nama: row.nama,
      marital: tukangMaritalFromData(row.sudahMenikah, row.jumlahAnak),
    });
    setErrors({});
    resetKtpState();
    setExistingFileKtp(row.fileKtp);
    setKtpPreview(row.fileKtp);
    setIsModalOpen(true);
  };

  const closeModal = () => {
    setIsModalOpen(false);
    setEditingNik(null);
    setForm(initialForm());
    resetKtpState();
  };

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const { name, value } = e.target;
    // Max 20 digit agar NIK lama (prod) tetap utuh; create tetap divalidasi 16 digit.
    const nextValue = name === 'nik' ? normalizeNikInput(value) : value;
    setForm((prev) => ({ ...prev, [name]: nextValue }));
    if (errors[name]) setErrors((prev) => ({ ...prev, [name]: undefined }));
  };

  const handleMaritalChange = (marital: TukangMaritalFormValue) => {
    setForm((prev) => ({ ...prev, marital }));
    setErrors((prev) => ({
      ...prev,
      sudahMenikah: undefined,
      jumlahAnak: undefined,
    }));
  };

  const handleKtpFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith('image/') && file.type !== 'application/pdf') {
      toast.error(t('proyek:common.invalidFileType'));
      e.target.value = '';
      return;
    }
    if (ktpPreview?.startsWith('blob:')) URL.revokeObjectURL(ktpPreview);
    setKtpFile(file);
    setKtpPreview(URL.createObjectURL(file));
    if (errors.fileKtp) setErrors((prev) => ({ ...prev, fileKtp: undefined }));
  };

  const validate = () => {
    const next: Partial<Record<string, string>> = {};
    const nikError = getNikValidationError(form.nik, t('proyek:tukang.validation.nikField'), { unchangedFrom: editingNik ?? undefined });
    if (nikError) next.nik = nikError;
    else if (
      isNikDuplicate(form.nik, list, {
        field: 'nik',
        unchangedFrom: editingNik ?? undefined,
      })
    ) {
      next.nik = t('proyek:tukang.validation.nikDuplicate');
    }
    if (!form.nama.trim()) next.nama = t('proyek:tukang.validation.nameRequired');
    const maritalErrors = validateTukangMaritalForm(form.marital);
    Object.assign(next, maritalErrors);
    setErrors(next);
    return Object.keys(next).length === 0;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!validate()) return;
    try {
      const maritalPayload = tukangMaritalToPayload(form.marital);
      // Jangan potong ke 16 saat NIK tidak berubah — data lama bisa >16 digit.
      const nik =
        editingNik && form.nik.trim() === editingNik.trim()
          ? editingNik.trim()
          : normalizeNikInput(form.nik);
      await upsertMutation.mutateAsync({
        nik,
        nama: form.nama.trim(),
        ...(editingNik ? { originalNik: editingNik } : {}),
        ...maritalPayload,
      });
      if (ktpFile) {
        await uploadKtpMutation.mutateAsync({ nik, file: ktpFile });
      }
      toast.success(t('proyek:tukang.saveSuccess'));
      closeModal();
    } catch (err: unknown) {
      toast.error(handleApiError(err).message ?? t('proyek:common.errorGeneric'));
    }
  };

  const handleDelete = async (row: TukangData) => {
    if (deleteMutation.isPending) return;
    const confirmed = await confirm({
      title: t('proyek:tukang.confirmDeleteTitle'),
      message: t('proyek:tukang.confirmDeleteMessage', { nama: row.nama, nik: row.nik }),
      confirmLabel: t('common:action.delete'),
      variant: 'danger',
    });
    if (!confirmed) return;
    try {
      await deleteMutation.mutateAsync(row.id);
      toast.success(t('proyek:tukang.deleteSuccess'));
    } catch (err: unknown) {
      toast.error(handleApiError(err).message ?? t('proyek:common.errorGeneric'));
    }
  };

  const previewUrl = ktpPreview ?? existingFileKtp;
  const { resolvedUrl: authPreviewUrl } = useAuthFileUrl(
    previewUrl && !previewUrl.startsWith('blob:') ? previewUrl : null,
  );
  const resolvedFormPreviewUrl = previewUrl?.startsWith('blob:')
    ? previewUrl
    : authPreviewUrl;
  const isSaving = upsertMutation.isPending || uploadKtpMutation.isPending;

  if (isLoading) return <PageLoader />;

  return (
    <div className="space-y-4 max-w-[1000px] mx-auto pb-10">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex items-start gap-3 min-w-0">
          <div className="p-2.5 bg-teal-50 text-teal-700 rounded-xl border border-teal-100 shrink-0">
            <HardHat size={22} />
          </div>
          <div className="min-w-0">
            <h1 className="text-xl font-bold text-slate-900">{t('proyek:tukang.pageTitle')}</h1>
            <p className="text-sm text-slate-500 mt-0.5">
              {isMandor
                ? t('proyek:tukang.mandorSubtitle')
                : t('proyek:tukang.adminSubtitle')}
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={handleExportExcel}
          disabled={isExporting}
          className="inline-flex items-center gap-2 px-4 py-2.5 bg-emerald-600 hover:bg-emerald-700 disabled:opacity-60 disabled:cursor-not-allowed text-white text-sm font-bold rounded-xl shadow-sm transition-colors shrink-0"
        >
          <FileSpreadsheet size={18} />
          {isExporting ? t('proyek:tukang.exporting') : t('proyek:tukang.exportExcel')}
        </button>
      </div>

      <DataTable
        title={t('proyek:tukang.tableTitle')}
        columns={columns}
        data={list}
        searchTerm={search}
        onSearchChange={setSearch}
        searchPlaceholder={t('proyek:tukang.searchPlaceholder')}
        onAdd={canManage ? openCreate : undefined}
        onEdit={canManage ? openEdit : undefined}
        onDelete={canManage ? handleDelete : undefined}
      />

      <Modal
        isOpen={isModalOpen}
        onClose={closeModal}
        title={editingNik ? t('proyek:tukang.modalEditTitle') : t('proyek:tukang.modalAddTitle')}
        size="md"
      >
        <form onSubmit={handleSubmit} className="space-y-4">
          <Input
            label={t('proyek:tukang.nikLabel')}
            name="nik"
            value={form.nik}
            onChange={handleChange}
            error={errors.nik}
            disabled={isSaving}
            placeholder={t('proyek:tukang.nikPlaceholder')}
            inputMode="numeric"
            maxLength={20}
          />
          <Input
            label={t('proyek:tukang.nameLabel')}
            name="nama"
            value={form.nama}
            onChange={handleChange}
            error={errors.nama}
          />
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1.5">
              {t('proyek:tukang.ktpPhotoLabel')}
            </label>
            <div className="rounded-xl border border-slate-200 overflow-hidden">
              <div className="flex items-center justify-between gap-3 px-3 py-2.5 bg-slate-50 border-b border-slate-200">
                <span className="text-xs text-slate-500">
                  {t('proyek:tukang.ktpPhotoHint')}
                </span>
                <label className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-teal-50 hover:text-teal-700 hover:border-teal-200 cursor-pointer">
                  <UploadCloud size={14} />
                  {previewUrl ? t('proyek:tukang.changeFile') : t('proyek:tukang.uploadFile')}
                  <input
                    ref={ktpInputRef}
                    type="file"
                    accept="image/*,.pdf"
                    className="hidden"
                    onChange={handleKtpFileChange}
                    disabled={isSaving}
                  />
                </label>
              </div>
              <div className="h-44 bg-slate-100 flex items-center justify-center">
                {previewUrl && resolvedFormPreviewUrl ? (
                  isPdfUrl(previewUrl) ? (
                    <iframe
                      src={resolvedFormPreviewUrl}
                      title={t('proyek:tukang.previewKtpTooltip')}
                      className="w-full h-full border-none"
                    />
                  ) : (
                    <img
                      src={resolvedFormPreviewUrl}
                      alt={t('proyek:tukang.previewKtpAlt')}
                      className="w-full h-full object-contain"
                    />
                  )
                ) : (
                  <span className="text-sm text-slate-400">{t('proyek:tukang.noKtpPhoto')}</span>
                )}
              </div>
            </div>
            {errors.fileKtp && (
              <p className="mt-1 text-xs text-red-600">{errors.fileKtp}</p>
            )}
          </div>
          <TukangMaritalFields
            idPrefix="tukang-form"
            marital={form.marital}
            onChange={handleMaritalChange}
            errors={{
              sudahMenikah: errors.sudahMenikah,
              jumlahAnak: errors.jumlahAnak,
            }}
          />
          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={closeModal}
              className="px-4 py-2 text-sm font-semibold text-slate-600 hover:bg-slate-100 rounded-lg"
            >
              {t('proyek:tukang.cancelBtn')}
            </button>
            <button
              type="submit"
              disabled={isSaving}
              className="px-4 py-2 text-sm font-bold text-white bg-teal-600 rounded-lg hover:bg-teal-700 disabled:opacity-50"
            >
              {isSaving ? t('proyek:tukang.savingBtn') : t('proyek:tukang.saveBtn')}
            </button>
          </div>
        </form>
      </Modal>

      <FilePreviewModal
        isOpen={!!previewKtpUrl}
        onClose={() => setPreviewKtpUrl(null)}
        url={previewKtpUrl}
        title={t('proyek:tukang.ktpPreviewModalTitle')}
      />
    </div>
  );
};

export default Tukang;
