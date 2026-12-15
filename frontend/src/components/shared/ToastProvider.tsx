import {
  useCallback,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import { createPortal } from 'react-dom';
import { AlertCircle, AlertTriangle, CheckCircle2, Info, X } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { cn } from '../../utils/cn';
import {
  ToastContext,
  type ToastContextValue,
  type ToastOptions,
  type ToastVariant,
} from '../../context/ToastContext';

export interface ToastItem {
  id: string;
  title?: string;
  message: string;
  variant: ToastVariant;
  durationMs: number;
}

const VARIANT_STYLES: Record<
  ToastVariant,
  { container: string; iconColor: string; Icon: typeof CheckCircle2 }
> = {
  success: {
    container: 'border-[#B8DFCA] bg-[#FFFFFF] text-[#16221F]',
    iconColor: 'text-[#1B6B4F]',
    Icon: CheckCircle2,
  },
  error: {
    container: 'border-[#F2C0BC] bg-[#FFFFFF] text-[#16221F]',
    iconColor: 'text-[#B43C32]',
    Icon: AlertCircle,
  },
  warning: {
    container: 'border-[#F3D4A8] bg-[#FFFFFF] text-[#16221F]',
    iconColor: 'text-[#9E5810]',
    Icon: AlertTriangle,
  },
  info: {
    container: 'border-[#BDD6EA] bg-[#FFFFFF] text-[#16221F]',
    iconColor: 'text-[#23537D]',
    Icon: Info,
  },
};

export const ToastProvider = ({ children }: { children: ReactNode }) => {
  const { t } = useTranslation('common');
  const [toasts, setToasts] = useState<ToastItem[]>([]);
  const timersRef = useRef<Map<string, ReturnType<typeof setTimeout>>>(new Map());

  const dismiss = useCallback((id: string) => {
    const timer = timersRef.current.get(id);
    if (timer) {
      clearTimeout(timer);
      timersRef.current.delete(id);
    }
    setToasts((prev) => prev.filter((item) => item.id !== id));
  }, []);

  const showToast = useCallback(
    (message: string, variant: ToastVariant = 'info', options?: ToastOptions) => {
      const id = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
      const durationMs = options?.durationMs ?? (variant === 'error' ? 5500 : 4000);

      setToasts((prev) => [...prev.slice(-4), { id, message, title: options?.title, variant, durationMs }]);

      if (durationMs > 0) {
        const timer = setTimeout(() => {
          dismiss(id);
        }, durationMs);
        timersRef.current.set(id, timer);
      }
    },
    [dismiss]
  );

  const value = useMemo<ToastContextValue>(
    () => ({
      showToast,
      success: (msg, opts) => showToast(msg, 'success', opts),
      error: (msg, opts) => showToast(msg, 'error', opts),
      warning: (msg, opts) => showToast(msg, 'warning', opts),
      info: (msg, opts) => showToast(msg, 'info', opts),
      dismiss,
    }),
    [showToast, dismiss]
  );

  return (
    <ToastContext.Provider value={value}>
      {children}
      {typeof document !== 'undefined' &&
        createPortal(
          <div
            role="region"
            aria-label="Notifications"
            aria-live="polite"
            className="no-print fixed bottom-4 right-4 z-[10000] flex w-[calc(100vw-2rem)] max-w-sm flex-col gap-2.5 pointer-events-none"
          >
            {toasts.map((item) => {
              const { container, iconColor, Icon } = VARIANT_STYLES[item.variant];
              return (
                <div
                  key={item.id}
                  role={item.variant === 'error' ? 'alert' : 'status'}
                  className={cn(
                    'pointer-events-auto flex items-start gap-3 rounded-[14px] border p-3.5 shadow-[0_14px_34px_-10px_rgba(20,51,45,0.2)] transition-all duration-200',
                    container
                  )}
                >
                  <Icon size={18} className={cn('mt-0.5 shrink-0', iconColor)} aria-hidden="true" />
                  <div className="min-w-0 flex-1">
                    {item.title && (
                      <p className="text-xs font-bold text-[#16221F] mb-0.5">{item.title}</p>
                    )}
                    <p className="text-xs font-medium leading-relaxed text-[#16221F] break-words">
                      {item.message}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => dismiss(item.id)}
                    aria-label={t('toast.close')}
                    className="rounded-lg p-1 text-[#6E7B77] hover:bg-[#EFECE5] hover:text-[#16221F] transition-colors cursor-pointer shrink-0"
                  >
                    <X size={14} aria-hidden="true" />
                  </button>
                </div>
              );
            })}
          </div>,
          document.body
        )}
    </ToastContext.Provider>
  );
};
