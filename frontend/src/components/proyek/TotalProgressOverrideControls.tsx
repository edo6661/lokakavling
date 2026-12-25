import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import {
  useGetProgressProyek,
  useResetTotalProgressByKavling,
  useSetTotalProgressByKavling,
  type ProgressProyekScope,
} from '../../hooks/queries/useProgressProyek';
import { handleApiError } from '../../utils/errorHandler';
import { getEffectiveTotalProgress } from '../../utils/progressProyek';
import { useToast } from '../../context/ToastContext';

const clampPercent = (value: number) => Math.min(100, Math.max(0, value));

interface TotalProgressOverrideControlsProps {
  scope: ProgressProyekScope;
  kavlingId: number;
  canEdit: boolean;
  compact?: boolean;
}

const TotalProgressOverrideControls = ({
  scope,
  kavlingId,
  canEdit,
  compact = false,
}: TotalProgressOverrideControlsProps) => {
  const { t } = useTranslation(['proyek', 'common']);
  const toast = useToast();
  const { data, isLoading } = useGetProgressProyek(scope);
  const setTotalMutation = useSetTotalProgressByKavling();
  const resetTotalMutation = useResetTotalProgressByKavling();

  const isOverride = data?.persentaseIsOverride ?? false;
  const current = data
    ? getEffectiveTotalProgress({
        persentase: Number(data.persentase ?? 0),
        persentaseIsOverride: isOverride,
        tahapan: data.tahapan,
      })
    : 0;
  const [input, setInput] = useState(String(current));

  useEffect(() => {
    setInput(String(current));
  }, [current]);

  const isMutating = setTotalMutation.isPending || resetTotalMutation.isPending;

  if (isLoading) {
    return <span className="text-xs text-slate-400">...</span>;
  }

  return (
    <div className={compact ? 'flex items-center gap-2 flex-wrap' : 'space-y-2'}>
      <div className="flex items-center gap-2">
        <div
          className={`bg-slate-200 rounded-full h-2 overflow-hidden ${compact ? 'w-16' : 'w-32'}`}
        >
          <div
            className={`h-full rounded-full ${current === 100 ? 'bg-emerald-500' : 'bg-[#14332D]'}`}
            style={{ width: `${current}%` }}
          />
        </div>
        <span className="text-xs font-black text-slate-700">
          {current}%{isOverride ? ' *' : ''}
        </span>
        {!compact && (
          <span className="text-[10px] text-slate-500">
            {isOverride ? '(manual)' : '(default dari tahapan)'}
          </span>
        )}
      </div>

      {canEdit && (
        <div className="flex items-center gap-2 flex-wrap">
          <input
            type="text"
            inputMode="numeric"
            pattern="[0-9]*"
            maxLength={3}
            value={input}
            onChange={(e) => setInput(e.target.value.replace(/\D/g, '').slice(0, 3))}
            onBlur={() => {
              if (input === '') setInput(String(current));
              else setInput(String(clampPercent(parseInt(input, 10))));
            }}
            className="w-14 px-2 py-1 bg-white border border-slate-200 rounded-lg text-xs font-black text-slate-800 text-center outline-none"
          />
          <span className="text-xs font-bold text-slate-500">%</span>
          <button
            type="button"
            disabled={isMutating}
            onClick={async () => {
              const parsed = input === '' ? current : clampPercent(parseInt(input, 10));
              try {
                await setTotalMutation.mutateAsync({ kavlingId, persentase: parsed });
                toast.success(t('proyek:progress.overrideSaved'));
              } catch (err: unknown) {
                toast.error(handleApiError(err).message ?? 'Terjadi kesalahan.');
              }
            }}
            className="px-2.5 py-1 text-[10px] font-bold rounded-[10px] bg-[var(--lk-primary)] text-white hover:bg-[var(--lk-primary-hover)] disabled:opacity-50 cursor-pointer"
          >
            {t('common:action.save')}
          </button>
          <button
            type="button"
            disabled={isMutating || !isOverride}
            onClick={async () => {
              try {
                await resetTotalMutation.mutateAsync({ kavlingId });
                toast.success(t('proyek:progress.overrideReset'));
              } catch (err: unknown) {
                toast.error(handleApiError(err).message ?? 'Terjadi kesalahan.');
              }
            }}
            className="px-2.5 py-1 text-[10px] font-bold rounded-[10px] bg-[var(--lk-surface)] border border-[var(--lk-border)] text-[var(--lk-ink)] hover:bg-[var(--lk-surface-muted)] disabled:opacity-40 cursor-pointer"
          >
            {t('common:action.reset')}
          </button>
        </div>
      )}
    </div>
  );
};

export default TotalProgressOverrideControls;
