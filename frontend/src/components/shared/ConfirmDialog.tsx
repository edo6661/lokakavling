import {
  useCallback,
  useEffect,
  useId,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import { createPortal } from 'react-dom';
import { AlertTriangle, HelpCircle, X } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { cn } from '../../utils/cn';
import {
  ConfirmContext,
  type ConfirmFn,
  type ConfirmOptions,
} from '../../context/ConfirmContext';

interface PendingConfirm extends ConfirmOptions {
  resolve: (result: boolean) => void;
}

export const ConfirmProvider = ({ children }: { children: ReactNode }) => {
  const { t } = useTranslation('common');
  const [pending, setPending] = useState<PendingConfirm | null>(null);
  const titleId = useId();
  const descId = useId();
  const cancelBtnRef = useRef<HTMLButtonElement | null>(null);

  const confirm = useCallback<ConfirmFn>((options) => {
    const normalized: ConfirmOptions =
      typeof options === 'string' ? { message: options } : options;
    return new Promise<boolean>((resolve) => {
      setPending({ ...normalized, resolve });
    });
  }, []);

  const handleClose = useCallback(
    (result: boolean) => {
      if (pending) {
        pending.resolve(result);
        setPending(null);
      }
    },
    [pending]
  );

  useEffect(() => {
    if (!pending) return;
    cancelBtnRef.current?.focus();

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        handleClose(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [pending, handleClose]);

  const isDanger = pending?.variant === 'danger';

  return (
    <ConfirmContext.Provider value={confirm}>
      {children}
      {pending &&
        typeof document !== 'undefined' &&
        createPortal(
          <div
            className="no-print fixed inset-0 z-[10001] flex items-center justify-center p-4"
            role="alertdialog"
            aria-modal="true"
            aria-labelledby={titleId}
            aria-describedby={descId}
          >
            <div
              className="absolute inset-0 bg-[#14332D]/45 backdrop-blur-[2px]"
              onClick={() => handleClose(false)}
              aria-hidden="true"
            />
            <div className="relative w-full max-w-md rounded-[14px] border border-[#E2DDD3] bg-white p-6 shadow-[0_20px_48px_-14px_rgba(20,51,45,0.28)]">
              <div className="flex items-start gap-3.5">
                <div
                  className={cn(
                    'flex h-10 w-10 shrink-0 items-center justify-center rounded-xl',
                    isDanger
                      ? 'bg-[#FCECEB] text-[#B43C32]'
                      : 'bg-[#E6EFEA] text-[#14332D]'
                  )}
                >
                  {isDanger ? (
                    <AlertTriangle size={20} aria-hidden="true" />
                  ) : (
                    <HelpCircle size={20} aria-hidden="true" />
                  )}
                </div>
                <div className="min-w-0 flex-1">
                  <h3
                    id={titleId}
                    className="text-base font-bold text-[#16221F]"
                  >
                    {pending.title ||
                      (isDanger ? t('confirm.deleteTitle') : t('confirm.defaultTitle'))}
                  </h3>
                  <p
                    id={descId}
                    className="mt-1.5 text-sm leading-relaxed text-[#52605C]"
                  >
                    {pending.message}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => handleClose(false)}
                  aria-label={t('actions.close')}
                  className="rounded-lg p-1 text-[#6E7B77] hover:bg-[#EFECE5] hover:text-[#16221F] transition-colors cursor-pointer shrink-0"
                >
                  <X size={16} aria-hidden="true" />
                </button>
              </div>

              <div className="mt-6 flex items-center justify-end gap-2.5">
                <button
                  ref={cancelBtnRef}
                  type="button"
                  onClick={() => handleClose(false)}
                  className="rounded-[10px] border border-[#E2DDD3] bg-white px-4 py-2 text-sm font-semibold text-[#16221F] hover:bg-[#EFECE5] transition-colors cursor-pointer"
                >
                  {pending.cancelLabel || t('actions.cancel')}
                </button>
                <button
                  type="button"
                  onClick={() => handleClose(true)}
                  className={cn(
                    'rounded-[10px] px-4 py-2 text-sm font-semibold text-white transition-colors cursor-pointer',
                    isDanger
                      ? 'bg-[#B43C32] hover:bg-[#992F26]'
                      : 'bg-[#14332D] hover:bg-[#1D473F]'
                  )}
                >
                  {pending.confirmLabel || t('actions.confirm')}
                </button>
              </div>
            </div>
          </div>,
          document.body
        )}
    </ConfirmContext.Provider>
  );
};
