import { AlertTriangle, RotateCw } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { cn } from '../../utils/cn';
import { handleApiError } from '../../utils/errorHandler';

export interface QueryErrorStateProps {
  title?: string;
  description?: string;
  error?: unknown;
  onRetry?: () => void;
  compact?: boolean;
  className?: string;
}

const QueryErrorState = ({
  title,
  description,
  error,
  onRetry,
  compact = false,
  className,
}: QueryErrorStateProps) => {
  const { t } = useTranslation('common');
  const resolvedDescription =
    description || (error ? handleApiError(error).message : t('errorState.description'));

  return (
    <div
      role="alert"
      className={cn(
        'flex flex-col items-center justify-center text-center rounded-[14px] border border-[#F2C0BC] bg-[#FFFFFF] mx-auto',
        compact ? 'p-6 max-w-md' : 'p-10 max-w-lg my-6',
        className
      )}
    >
      <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-[#FCECEB] text-[#B43C32] mb-3.5">
        <AlertTriangle size={22} aria-hidden="true" />
      </div>
      <h3 className="text-sm font-bold text-[#16221F]">
        {title || t('errorState.title')}
      </h3>
      <p className="mt-1.5 text-xs leading-relaxed text-[#52605C]">
        {resolvedDescription}
      </p>
      {onRetry && (
        <button
          type="button"
          onClick={onRetry}
          className="mt-4 inline-flex items-center gap-2 rounded-[10px] bg-[#14332D] px-4 py-2 text-xs font-semibold text-white hover:bg-[#1D473F] transition-colors cursor-pointer"
        >
          <RotateCw size={14} aria-hidden="true" />
          {t('errorState.retry')}
        </button>
      )}
    </div>
  );
};

export default QueryErrorState;
