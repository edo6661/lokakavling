import type { ReactNode } from 'react';
import { FolderOpen, type LucideIcon } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { cn } from '../../utils/cn';

export interface EmptyStateProps {
  icon?: LucideIcon;
  title?: string;
  description?: string;
  actionLabel?: string;
  onAction?: () => void;
  action?: ReactNode;
  compact?: boolean;
  className?: string;
}

const EmptyState = ({
  icon: Icon = FolderOpen,
  title,
  description,
  actionLabel,
  onAction,
  action,
  compact = false,
  className,
}: EmptyStateProps) => {
  const { t } = useTranslation('common');

  return (
    <div
      className={cn(
        'flex flex-col items-center justify-center text-center mx-auto',
        compact ? 'py-8 px-4 max-w-sm' : 'py-14 px-6 max-w-md',
        className
      )}
    >
      <div
        className={cn(
          'flex items-center justify-center rounded-2xl border border-[#E2DDD3] bg-[#F6F4EF] text-[#14332D] mb-4',
          compact ? 'h-12 w-12' : 'h-14 w-14'
        )}
      >
        <Icon size={compact ? 22 : 26} strokeWidth={1.75} aria-hidden="true" />
      </div>
      <h3 className="text-sm font-bold text-[#16221F]">
        {title || t('emptyState.defaultTitle')}
      </h3>
      <p className="mt-1.5 text-xs leading-relaxed text-[#52605C]">
        {description || t('emptyState.defaultDescription')}
      </p>
      {(action || (actionLabel && onAction)) && (
        <div className="mt-4">
          {action || (
            <button
              type="button"
              onClick={onAction}
              className="inline-flex items-center justify-center gap-2 rounded-[10px] bg-[#14332D] px-4 py-2 text-xs font-semibold text-white hover:bg-[#1D473F] transition-colors cursor-pointer"
            >
              {actionLabel}
            </button>
          )}
        </div>
      )}
    </div>
  );
};

export default EmptyState;
