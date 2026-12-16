import { useState } from "react";
import { Plus, Trash2, User as UserIcon } from "lucide-react";
import { useTranslation } from "react-i18next";
import { useAuth } from "../context/AuthContext";
import Input from "../components/shared/Input";
import { useGetProfile, useUpdateProfile } from "../hooks/queries/useProfile";
import { handleApiError } from "../utils/errorHandler";
import { storage } from "../utils/storage";
import type { User } from "../types/models/user";
import type { MandorRekeningFormRow } from "../utils/mandorRekening";
import { DashboardSkeleton } from "../components/shared/Skeleton";
import QueryErrorState from "../components/shared/QueryErrorState";
import { useToast } from "../context/ToastContext";
import { useEnumLabel } from "../utils/enumLabels";

const newRekeningRow = (isDefault = false): MandorRekeningFormRow => ({
  key: `${Date.now()}-${Math.random()}`,
  label: "",
  namaBank: "",
  noRekening: "",
  atasNamaRekening: "",
  isDefault,
});

const Profile = () => {
  const { t } = useTranslation(["profile", "common"]);
  const enumLabel = useEnumLabel();
  const toast = useToast();
  const { user, setUser } = useAuth();
  const { data: profile, isLoading, isError, error, refetch } = useGetProfile();
  const updateMutation = useUpdateProfile();

  const [formData, setFormData] = useState({
    username: "",
    email: "",
    currentPassword: "",
    password: "",
    confirmPassword: "",
  });
  const [rekeningRows, setRekeningRows] = useState<MandorRekeningFormRow[]>([
    newRekeningRow(true),
  ]);
  const [errors, setErrors] = useState<Record<string, string>>({});

  const isMandor = (profile?.role ?? user?.role) === "MANDOR";
  const [syncedProfileId, setSyncedProfileId] = useState<number | null>(null);

  if (profile && syncedProfileId !== profile.id) {
    setSyncedProfileId(profile.id);
    setFormData({
      username: profile.username,
      email: profile.email,
      currentPassword: "",
      password: "",
      confirmPassword: "",
    });

    const list = profile.mandor?.rekeningList;
    if (list?.length) {
      setRekeningRows(
        list.map((item) => ({
          key: `rek-${item.id}`,
          id: item.id,
          label: item.label ?? "",
          namaBank: item.namaBank,
          noRekening: item.noRekening,
          atasNamaRekening: item.atasNamaRekening,
          isDefault: !!item.isDefault,
        })),
      );
    } else if (profile.mandor) {
      setRekeningRows([
        {
          key: "rek-default",
          label: t("profile:mandor.primary"),
          namaBank: profile.mandor.namaBank,
          noRekening: profile.mandor.noRekening,
          atasNamaRekening: profile.mandor.atasNamaRekening,
          isDefault: true,
        },
      ]);
    }
  }

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const { name, value } = e.target;
    setFormData((prev) => ({ ...prev, [name]: value }));
    if (errors[name]) {
      setErrors((prev) => {
        const next = { ...prev };
        delete next[name];
        return next;
      });
    }
  };

  const updateRekeningRow = (
    key: string,
    patch: Partial<MandorRekeningFormRow>,
  ) => {
    setRekeningRows((prev) =>
      prev.map((row) => (row.key === key ? { ...row, ...patch } : row)),
    );
  };

  const setDefaultRekening = (key: string) => {
    setRekeningRows((prev) =>
      prev.map((row) => ({ ...row, isDefault: row.key === key })),
    );
  };

  const addRekeningRow = () => {
    setRekeningRows((prev) => [...prev, newRekeningRow(false)]);
  };

  const removeRekeningRow = (key: string) => {
    setRekeningRows((prev) => {
      if (prev.length <= 1) return prev;
      const next = prev.filter((row) => row.key !== key);
      if (!next.some((row) => row.isDefault)) {
        next[0] = { ...next[0]!, isDefault: true };
      }
      return next;
    });
  };

  const validateForm = () => {
    const newErrors: Record<string, string> = {};
    if (!formData.username.trim()) newErrors.username = t("profile:validation.usernameRequired");
    if (!formData.email.trim()) newErrors.email = t("profile:validation.emailRequired");
    if (formData.password) {
      if (!formData.currentPassword) {
        newErrors.currentPassword = t("profile:validation.currentPasswordRequired");
      }
      if (formData.password.length < 6) {
        newErrors.password = t("profile:validation.passwordMinLength");
      }
      if (formData.password !== formData.confirmPassword) {
        newErrors.confirmPassword = t("profile:validation.passwordMismatch");
      }
    }
    if (isMandor) {
      rekeningRows.forEach((row, index) => {
        const prefix = `rekening.${index}`;
        if (!row.namaBank.trim()) newErrors[`${prefix}.namaBank`] = t("profile:validation.bankNameRequired");
        if (!row.noRekening.trim()) {
          newErrors[`${prefix}.noRekening`] = t("profile:validation.accountNumberRequired");
        }
        if (!row.atasNamaRekening.trim()) {
          newErrors[`${prefix}.atasNamaRekening`] = t("profile:validation.accountHolderRequired");
        }
      });
    }
    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!validateForm() || !profile) return;

    const payload: {
      username?: string;
      email?: string;
      currentPassword?: string;
      password?: string;
      mandorRekeningList?: Array<{
        id?: number;
        label?: string;
        namaBank: string;
        noRekening: string;
        atasNamaRekening: string;
        isDefault?: boolean;
      }>;
    } = {};

    if (formData.username.trim() !== profile.username) {
      payload.username = formData.username.trim();
    }
    if (formData.email.trim() !== profile.email) {
      payload.email = formData.email.trim();
    }
    if (formData.password) {
      payload.currentPassword = formData.currentPassword;
      payload.password = formData.password;
    }

    if (isMandor) {
      const nextList = rekeningRows.map((row, index) => ({
        id: row.id,
        label: row.label.trim() || (index === 0 ? t("profile:mandor.primary") : `${t("profile:mandor.accountLabel")} ${index + 1}`),
        namaBank: row.namaBank.trim(),
        noRekening: row.noRekening.trim(),
        atasNamaRekening: row.atasNamaRekening.trim(),
        isDefault: row.isDefault,
      }));

      const currentList = profile.mandor?.rekeningList ?? [];
      const rekeningChanged =
        nextList.length !== currentList.length ||
        nextList.some((row, index) => {
          const current = currentList[index];
          if (!current) return true;
          return (
            row.id !== current.id ||
            row.label !== (current.label ?? "") ||
            row.namaBank !== current.namaBank ||
            row.noRekening !== current.noRekening ||
            row.atasNamaRekening !== current.atasNamaRekening ||
            !!row.isDefault !== !!current.isDefault
          );
        }) ||
        (!currentList.length &&
          profile.mandor &&
          (nextList[0]?.namaBank !== profile.mandor.namaBank ||
            nextList[0]?.noRekening !== profile.mandor.noRekening ||
            nextList[0]?.atasNamaRekening !== profile.mandor.atasNamaRekening));

      if (rekeningChanged) {
        payload.mandorRekeningList = nextList;
      }
    }

    if (Object.keys(payload).length === 0) {
      toast.info(t("profile:toast.noChanges"));
      return;
    }

    try {
      const updated = await updateMutation.mutateAsync(payload);
      const defaultRek =
        updated.mandor?.rekeningList?.find((item: { isDefault?: boolean }) => item.isDefault) ??
        updated.mandor?.rekeningList?.[0] ??
        updated.mandor;
      const nextUser: User = {
        id: updated.id,
        username: updated.username,
        email: updated.email,
        role: updated.role ?? profile.role,
        mandor: defaultRek
          ? {
              namaBank: defaultRek.namaBank,
              noRekening: defaultRek.noRekening,
              atasNamaRekening: defaultRek.atasNamaRekening,
              rekeningList: updated.mandor?.rekeningList,
            }
          : null,
        permissions: user?.permissions,
      };
      storage.setUser(nextUser);
      setUser(nextUser);
      setFormData((prev) => ({
        ...prev,
        currentPassword: "",
        password: "",
        confirmPassword: "",
      }));

      if (payload.password || payload.email) {
        toast.success(t("profile:toast.updatedRelogin"));
        return;
      }

      toast.success(t("profile:toast.updated"));
    } catch (err: unknown) {
      const { message, errors: backendErrors } = handleApiError(err);
      if (backendErrors && Array.isArray(backendErrors)) {
        const fieldErrors: Record<string, string> = {};
        backendErrors.forEach((item: { field: string; message: string }) => {
          fieldErrors[item.field] = item.message;
        });
        setErrors(fieldErrors);
      } else {
        toast.error(message || t("common:errors.unexpected"));
      }
    }
  };

  if (isLoading) {
    return (
      <div className="max-w-2xl mx-auto">
        <DashboardSkeleton />
      </div>
    );
  }

  if (isError) {
    return <QueryErrorState error={error} onRetry={() => refetch()} />;
  }

  return (
    <div className="max-w-2xl mx-auto space-y-6">
      <div className="bg-white rounded-[14px] border border-[#E2DDD3] px-6 py-5 flex items-center gap-3.5">
        <div className="w-11 h-11 rounded-[10px] bg-[#14332D] flex items-center justify-center text-white shrink-0">
          <UserIcon size={20} aria-hidden="true" />
        </div>
        <div>
          <h1 className="text-xl sm:text-2xl font-bold text-[#16221F] tracking-tight">
            {t("profile:title")}
          </h1>
          <p className="text-xs sm:text-sm text-[#52605C] mt-0.5">
            {t("profile:subtitle")} ·{" "}
            <span className="font-semibold text-[#14332D]">
              {enumLabel("role", profile?.role ?? user?.role)}
            </span>
          </p>
        </div>
      </div>

      <form
        onSubmit={handleSubmit}
        className="bg-white p-6 rounded-[14px] border border-[#E2DDD3] space-y-4"
      >
        <Input
          label={t("profile:fields.username")}
          name="username"
          value={formData.username}
          onChange={handleChange}
          error={errors.username}
        />
        <Input
          label={t("profile:fields.email")}
          name="email"
          type="email"
          value={formData.email}
          onChange={handleChange}
          error={errors.email}
        />

        <div className="pt-2 border-t border-[#EFECE5] space-y-4">
          <Input
            label={t("profile:fields.currentPassword")}
            name="currentPassword"
            type="password"
            value={formData.currentPassword}
            onChange={handleChange}
            error={errors.currentPassword}
            placeholder={t("profile:fields.currentPasswordPlaceholder")}
          />
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Input
              label={t("profile:fields.newPassword")}
              name="password"
              type="password"
              value={formData.password}
              onChange={handleChange}
              error={errors.password}
              placeholder={t("profile:fields.newPasswordPlaceholder")}
            />
            <Input
              label={t("profile:fields.confirmPassword")}
              name="confirmPassword"
              type="password"
              value={formData.confirmPassword}
              onChange={handleChange}
              error={errors.confirmPassword}
              placeholder={t("profile:fields.confirmPasswordPlaceholder")}
            />
          </div>
        </div>

        {isMandor && (
          <div className="pt-4 border-t border-[#EFECE5] space-y-4">
            <div className="flex items-center justify-between gap-3">
              <h2 className="text-xs font-bold text-[#52605C] uppercase tracking-wider">
                {t("profile:mandor.sectionTitle")}
              </h2>
              <button
                type="button"
                onClick={addRekeningRow}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-[#14332D] border border-[#C9C2B4] rounded-[10px] hover:bg-[#EFECE5] transition-colors cursor-pointer"
              >
                <Plus size={14} aria-hidden="true" />
                {t("profile:mandor.addAccount")}
              </button>
            </div>

            {rekeningRows.map((row, index) => (
              <div
                key={row.key}
                className="rounded-[12px] border border-[#E2DDD3] p-4 space-y-3 bg-[#F6F4EF]/60"
              >
                <div className="flex items-center justify-between gap-3">
                  <p className="text-xs font-bold text-[#16221F] uppercase tracking-wider">
                    {t("profile:mandor.accountLabel")} {index + 1}
                  </p>
                  <div className="flex items-center gap-2">
                    <label className="inline-flex items-center gap-2 text-xs text-[#52605C] cursor-pointer">
                      <input
                        type="radio"
                        name="defaultRekening"
                        checked={row.isDefault}
                        onChange={() => setDefaultRekening(row.key)}
                        className="accent-[#14332D]"
                      />
                      {t("profile:mandor.primary")}
                    </label>
                    {rekeningRows.length > 1 && (
                      <button
                        type="button"
                        onClick={() => removeRekeningRow(row.key)}
                        className="p-1.5 text-[#B43C32] hover:bg-[#FCECEB] rounded-lg cursor-pointer"
                        title={t("profile:mandor.removeAccount")}
                        aria-label={t("profile:mandor.removeAccount")}
                      >
                        <Trash2 size={14} aria-hidden="true" />
                      </button>
                    )}
                  </div>
                </div>
                <Input
                  label={t("profile:mandor.labelOptional")}
                  name={`label-${row.key}`}
                  value={row.label}
                  onChange={(e) => updateRekeningRow(row.key, { label: e.target.value })}
                  placeholder={t("profile:mandor.labelPlaceholder")}
                />
                <Input
                  label={t("profile:mandor.bankName")}
                  name={`namaBank-${row.key}`}
                  value={row.namaBank}
                  onChange={(e) => updateRekeningRow(row.key, { namaBank: e.target.value })}
                  error={errors[`rekening.${index}.namaBank`]}
                />
                <Input
                  label={t("profile:mandor.accountNumber")}
                  name={`noRekening-${row.key}`}
                  value={row.noRekening}
                  onChange={(e) => updateRekeningRow(row.key, { noRekening: e.target.value })}
                  error={errors[`rekening.${index}.noRekening`]}
                />
                <Input
                  label={t("profile:mandor.accountHolder")}
                  name={`atasNamaRekening-${row.key}`}
                  value={row.atasNamaRekening}
                  onChange={(e) =>
                    updateRekeningRow(row.key, { atasNamaRekening: e.target.value })
                  }
                  error={errors[`rekening.${index}.atasNamaRekening`]}
                />
              </div>
            ))}
          </div>
        )}

        <div className="flex justify-end pt-2">
          <button
            type="submit"
            disabled={updateMutation.isPending}
            className="px-6 py-2.5 text-xs font-semibold text-white bg-[#14332D] rounded-[10px] hover:bg-[#1D473F] disabled:opacity-50 transition-colors cursor-pointer"
          >
            {updateMutation.isPending
              ? t("common:status.loading")
              : t("profile:saveChanges")}
          </button>
        </div>
      </form>
    </div>
  );
};

export default Profile;
