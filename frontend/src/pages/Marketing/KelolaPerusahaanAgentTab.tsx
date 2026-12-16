import React, { useState } from "react";
import { useTranslation } from "react-i18next";
import DataTable from "../../components/shared/DataTable";
import Modal from "../../components/shared/Modal";
import Input from "../../components/shared/Input";
import CurrencyInput from "../../components/shared/CurrencyInput";
import PageLoader from "../PageLoader";
import FilePreviewModal from "../../components/shared/FilePreviewModal";
import { formatRupiah } from "../../utils/formatters";
import { Edit2, Trash2, UploadCloud, Eye } from "lucide-react";
import { useToast } from "../../context/ToastContext";
import { useConfirm } from "../../context/ConfirmContext";
import {
  useGetPerusahaanAgents,
  useCreatePerusahaanAgent,
  useUpdatePerusahaanAgent,
  useDeletePerusahaanAgent,
  useUploadAktePerusahaan,
} from "../../hooks/queries/usePerusahaanAgent";
import type { PerusahaanAgentData } from "../../services/perusahaanAgent.service";
import { handleApiError } from "../../utils/errorHandler";

const KelolaPerusahaanAgentTab = () => {
  const { t } = useTranslation(["marketing", "common"]);
  const toast = useToast();
  const confirm = useConfirm();
  const { data: perusahaanData = [], isLoading } = useGetPerusahaanAgents();
  const createMutation = useCreatePerusahaanAgent();
  const updateMutation = useUpdatePerusahaanAgent();
  const deleteMutation = useDeletePerusahaanAgent();
  const uploadAkteMutation = useUploadAktePerusahaan();

  const [isModalOpen, setIsModalOpen] = useState(false);
  const emptyForm = {
    id: "",
    nama: "",
    npwp: "",
    namaBank: "",
    noRekening: "",
    atasNamaRekening: "",
    feeMarketingPct: "" as number | "",
    feeClosingNominal: "" as number | "",
    potonganPph: "" as number | "",
    isPkp: false,
  };
  const [formData, setFormData] = useState(emptyForm);
  const [isEditing, setIsEditing] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});

  const [previewImage, setPreviewImage] = useState<string | null>(null);
  const columns = [
    { header: t('kelolaPerusahaanTab.cols.name'), accessor: "nama", render: (val: string) => <span className="font-bold text-slate-900">{val}</span> },
    { header: t('kelolaPerusahaanTab.cols.npwp'), accessor: "npwp", render: (val: string) => <span className="font-mono text-xs">{val || '-'}</span> },
    {
      header: t('kelolaPerusahaanTab.cols.feePct'),
      accessor: "feeMarketingPct",
      render: (val: number | null) => (
        <span className="text-xs tabular-nums">{val != null ? `${val}%` : "-"}</span>
      ),
    },
    {
      header: t('kelolaPerusahaanTab.cols.feeClosing'),
      accessor: "feeClosingNominal",
      render: (val: number | null, row: PerusahaanAgentData) => (
        <div className="text-xs tabular-nums">
          <span>{val != null ? formatRupiah(val) : "-"}</span>
          {row.isPkp && val != null ? (
            <p className="text-[10px] text-emerald-700 font-medium mt-0.5">{t('kelolaPerusahaanTab.includesVat')}</p>
          ) : null}
        </div>
      ),
    },
    {
      header: t('kelolaPerusahaanTab.cols.pkp'),
      accessor: "isPkp",
      render: (val: boolean | undefined) => (
        <span className={`text-xs font-bold px-2 py-0.5 rounded-full ${val ? "bg-emerald-50 text-emerald-700" : "bg-slate-100 text-slate-500"}`}>
          {val ? t('kelolaPerusahaanTab.pkp') : t('kelolaPerusahaanTab.nonPkp')}
        </span>
      ),
    },
    {
      header: t('kelolaPerusahaanTab.cols.pphCut'),
      accessor: "potonganPph",
      render: (val: number | null) => (
        <span className="text-xs tabular-nums">{val != null ? `${val}%` : "-"}</span>
      ),
    },
    {
      header: t('kelolaPerusahaanTab.cols.bankDetail'),
      accessor: "namaBank",
      render: (_: unknown, row: PerusahaanAgentData) => (
        row.namaBank ? (
          <div className="text-xs">
            <p className="font-bold">{row.namaBank}</p>
            <p className="font-mono">{row.noRekening}</p>
            <p className="text-slate-500 italic">{t('kelolaPerusahaanTab.accountHolderPrefix', { name: row.atasNamaRekening })}</p>
          </div>
        ) : <span className="text-xs text-slate-400 italic">-</span>
      )
    },
    {
      header: t('kelolaPerusahaanTab.cols.deed'),
      accessor: "akte",
      render: (val: string | null) => (
        val ? (
          <button
            onClick={(e) => { e.stopPropagation(); setPreviewImage(val); }}
            className="px-3 py-1 bg-blue-50 text-blue-700 text-xs font-bold rounded-lg border border-blue-200 hover:bg-blue-100 transition shadow-sm flex items-center gap-1.5 cursor-pointer"
          >
            <Eye size={12} />
          </button>
        ) : (
          <span className="text-xs text-slate-400 italic">-</span>
        )
      )
    },
    {
      header: t('kelolaPerusahaanTab.cols.actions'),
      accessor: "id",
      render: (_: unknown, row: PerusahaanAgentData) => (
        <div className="flex items-center gap-1.5">
          <button onClick={() => openModal(row)} className="p-1.5 text-slate-400 hover:text-blue-600 hover:bg-blue-50 rounded-md transition-all cursor-pointer" title={t('kelolaPerusahaanTab.editTooltip')}>
            <Edit2 size={16} />
          </button>
          <label className="p-1.5 text-slate-400 hover:text-emerald-600 hover:bg-emerald-50 rounded-md transition-all cursor-pointer" title={t('kelolaPerusahaanTab.uploadDeedTooltip')}>
            <UploadCloud size={16} />
            <input type="file" accept="image/*,.pdf" className="hidden" onChange={(e) => handleUpload(row.id, e)} />
          </label>
          <button onClick={() => handleDelete(row)} className="p-1.5 text-slate-400 hover:text-red-600 hover:bg-red-50 rounded-md transition-all cursor-pointer" title={t('kelolaPerusahaanTab.deleteTooltip')}>
            <Trash2 size={16} />
          </button>
        </div>
      )
    }
  ];

  const openModal = (item?: PerusahaanAgentData) => {
    if (item) {
      setFormData({
        id: item.id.toString(),
        nama: item.nama,
        npwp: item.npwp || "",
        namaBank: item.namaBank || "",
        noRekening: item.noRekening || "",
        atasNamaRekening: item.atasNamaRekening || "",
        feeMarketingPct: item.feeMarketingPct ?? "",
        feeClosingNominal: item.feeClosingNominal ?? "",
        potonganPph: item.potonganPph ?? "",
        isPkp: item.isPkp ?? false,
      });
      setIsEditing(true);
    } else {
      setFormData(emptyForm);
      setIsEditing(false);
    }
    setErrors({});
    setIsModalOpen(true);
  };

  const closeModal = () => {
    setIsModalOpen(false);
    setFormData(emptyForm);
    setErrors({});
  };

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const { name, value } = e.target;
    setFormData((prev) => ({ ...prev, [name]: value }));
    if (errors[name]) setErrors({});
  };

  const handleCurrencyChange = (name: string, value: number) => {
    setFormData((prev) => ({ ...prev, [name]: value }));
    if (errors[name]) setErrors({});
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.nama.trim()) {
      setErrors({ nama: t('kelolaPerusahaanTab.nameRequired') });
      return;
    }

    try {
      const payload = {
        nama: formData.nama,
        npwp: formData.npwp,
        namaBank: formData.namaBank,
        noRekening: formData.noRekening,
        atasNamaRekening: formData.atasNamaRekening,
        feeMarketingPct: formData.feeMarketingPct !== "" ? Number(formData.feeMarketingPct) : undefined,
        feeClosingNominal: formData.feeClosingNominal !== "" ? Number(formData.feeClosingNominal) : undefined,
        potonganPph: formData.potonganPph !== "" ? Number(formData.potonganPph) : undefined,
        isPkp: formData.isPkp,
      };
      if (isEditing && formData.id) {
        await updateMutation.mutateAsync({ id: Number(formData.id), data: payload });
      } else {
        await createMutation.mutateAsync(payload);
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
        toast.error(message ?? '');
      }
    }
  };

  const handleDelete = async (item: PerusahaanAgentData) => {
    const ok = await confirm({
      title: t("common:confirm.deleteTitle"),
      message: t("marketing:perusahaanAgent.messages.deleteConfirm", { name: item.nama }),
      variant: "danger",
      confirmLabel: t("common:actions.delete"),
    });
    if (ok) {
      try {
        await deleteMutation.mutateAsync(item.id);
        toast.success(t("marketing:perusahaanAgent.messages.deleteSuccess"));
      } catch (error) {
        const { message } = handleApiError(error);
        toast.error(message ?? '');
      }
    }
  };

  const handleUpload = async (id: number, e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (!file.type.startsWith('image/') && file.type !== 'application/pdf') {
      toast.error(t("marketing:agents.validation.invalidFileType"));
      e.target.value = '';
      return;
    }

    try {
      await uploadAkteMutation.mutateAsync({ id, file });
      toast.success(t("marketing:perusahaanAgent.messages.akteUploaded"));
    } catch (error) {
      const { message } = handleApiError(error);
      toast.error(message ?? '');
    } finally {
      e.target.value = '';
    }
  };

  if (isLoading) return <PageLoader />;

  return (
    <div className="space-y-6">
      <DataTable
        title={t('kelolaPerusahaanTab.title')}
        columns={columns}
        data={perusahaanData}
        onAdd={() => openModal()}
      />

      <Modal isOpen={isModalOpen} onClose={closeModal} title={isEditing ? t('kelolaPerusahaanTab.modalEditTitle') : t('kelolaPerusahaanTab.modalAddTitle')}>
        <form onSubmit={handleSubmit} className="space-y-4">
          <Input
            label={t('kelolaPerusahaanTab.fields.name')}
            value={formData.nama}
            onChange={(e) => {
              setFormData({ ...formData, nama: e.target.value });
              if (errors.nama) setErrors({});
            }}
            error={errors.nama}
            placeholder={t('kelolaPerusahaanTab.fields.namePlaceholder')}
          />

          <Input
            label={t('kelolaPerusahaanTab.fields.npwp')}
            value={formData.npwp}
            onChange={(e) => setFormData({ ...formData, npwp: e.target.value })}
            placeholder={t('kelolaPerusahaanTab.fields.npwpPlaceholder')}
          />

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <Input
              label={t('kelolaPerusahaanTab.fields.feeMarketing')}
              name="feeMarketingPct"
              type="number"
              step="any"
              value={formData.feeMarketingPct}
              onChange={handleChange}
              placeholder={t('kelolaPerusahaanTab.fields.feePlaceholder')}
            />
            <div>
              <CurrencyInput
                label={t('kelolaPerusahaanTab.fields.feeClosing')}
                name="feeClosingNominal"
                value={Number(formData.feeClosingNominal) || 0}
                onValueChange={(_, val) => handleCurrencyChange("feeClosingNominal", val)}
                placeholder="0"
              />
              {formData.isPkp ? (
                <p className="text-[11px] text-emerald-700 mt-1">
                  {t('kelolaPerusahaanTab.fields.pkpNote')}
                </p>
              ) : null}
            </div>
            <Input
              label={t('kelolaPerusahaanTab.fields.pphCut')}
              name="potonganPph"
              type="number"
              step="any"
              value={formData.potonganPph}
              onChange={handleChange}
              placeholder={t('kelolaPerusahaanTab.fields.feePlaceholder')}
            />
          </div>

          <label className="flex items-start gap-3 rounded-lg border border-slate-200 bg-slate-50 px-4 py-3 cursor-pointer">
            <input
              type="checkbox"
              checked={formData.isPkp}
              onChange={(e) => setFormData((prev) => ({ ...prev, isPkp: e.target.checked }))}
              className="mt-0.5 h-4 w-4 rounded border-slate-300 text-slate-900 focus:ring-slate-500"
            />
            <span>
              <span className="block text-sm font-bold text-slate-900">{t('kelolaPerusahaanTab.fields.isPkpLabel')}</span>
              <span className="block text-xs text-slate-500 mt-0.5">
                {t('kelolaPerusahaanTab.fields.isPkpDesc')}
              </span>
            </span>
          </label>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <Input
              label={t('kelolaPerusahaanTab.fields.bankName')}
              value={formData.namaBank}
              onChange={(e) => setFormData({ ...formData, namaBank: e.target.value })}
              placeholder={t('kelolaPerusahaanTab.fields.bankNamePlaceholder')}
            />
            <Input
              label={t('kelolaPerusahaanTab.fields.accountNo')}
              value={formData.noRekening}
              onChange={(e) => setFormData({ ...formData, noRekening: e.target.value })}
              placeholder={t('kelolaPerusahaanTab.fields.accountNoPlaceholder')}
            />
            <Input
              label={t('kelolaPerusahaanTab.fields.accountHolder')}
              value={formData.atasNamaRekening}
              onChange={(e) => setFormData({ ...formData, atasNamaRekening: e.target.value })}
              placeholder={t('kelolaPerusahaanTab.fields.accountHolderPlaceholder')}
            />
          </div>

          <div className="flex justify-end gap-3 pt-4 border-t border-slate-100 mt-4">
            <button type="button" onClick={closeModal} className="px-4 py-2 bg-white border text-sm font-bold rounded-lg cursor-pointer transition-colors hover:bg-slate-50 text-black">
              {t('kelolaPerusahaanTab.cancel')}
            </button>
            <button type="submit" disabled={createMutation.isPending || updateMutation.isPending} className="px-6 py-2 bg-slate-900 text-white text-sm font-bold rounded-lg cursor-pointer shadow-md hover:bg-black transition-colors disabled:opacity-50">
              {createMutation.isPending || updateMutation.isPending ? t('kelolaPerusahaanTab.saving') : t('kelolaPerusahaanTab.save')}
            </button>
          </div>
        </form>
      </Modal>

      <FilePreviewModal
        isOpen={!!previewImage}
        onClose={() => setPreviewImage(null)}
        url={previewImage}
        title={t('kelolaPerusahaanTab.previewTitle')}
      />
    </div>
  );
};

export default KelolaPerusahaanAgentTab;
