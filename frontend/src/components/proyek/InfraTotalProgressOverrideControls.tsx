import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import {
  useGetProgressInfraDetail,
  useResetTotalProgressBySpk,
  useSetTotalProgressBySpk,
} from '../../hooks/queries/useProgressProyek';
import { handleApiError } from '../../utils/errorHandler';
import { useToast } from '../../context/ToastContext';

const clampPercent = (value: number) => Math.min(100, Math.max(0, value));

interface InfraTotalProgressOverrideControlsProps {
  spkId: number;
  fallbackProgress?: number;
  fallbackIsOverride?: boolean;
  canEdit: boolean;
  compact?: boolean;
}

const InfraTotalProgressOverrideControls = ({
  spkId,
  fallbackProgress = 0,
  fallbackIsOverride = false,
  canEdit,
  compact = false,
}: InfraTotalProgressOverrideControlsProps) => {
  const { t } = useTranslation(['proyek', 'common']);
  const toast = useToast();
  const { data, isLoading } = useGetProgressInfraDetail(spkId);
  const setTotalMutation = useSetTotalProgressBySpk();
  const resetTotalMutation = useResetTotalProgressBySpk();

  const isOverride = data?.progress.persentaseIsOverride ?? fallbackIsOverride;
  const current = data?.progress.persentase ?? fallbackProgress;
  const [input, setInput] = useState(String(current));

  useEffect(() => {
    setInput(String(current));
  }, [current]);

  const isMutating = setTotalMutation.isPending || resetTotalMutation.isPending;

  if (isLoading && !data) {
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
            {isOverride ? '(manual)' : '(default dari item pekerjaan)'}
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
                await setTotalMutation.mutateAsync({ spkId, persentase: parsed });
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
                await resetTotalMutation.mutateAsync({ spkId });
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

export default InfraTotalProgressOverrideControls;
