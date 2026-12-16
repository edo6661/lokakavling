import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import {
  Download,
  ExternalLink,
  FileWarning,
  Loader2,
  RotateCcw,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import Modal from './Modal';
import { useAuthFileUrl } from '../../hooks/useAuthFileUrl';
import { isBuktiPdfUrl } from '../../utils/fileUrl';

interface FilePreviewModalProps {
  isOpen: boolean;
  onClose: () => void;
  url: string | null | undefined;
  title?: string;
  isPdf?: boolean;
}

const FilePreviewModal = ({
  isOpen,
  onClose,
  url,
  title,
  isPdf: isPdfOverride,
}: FilePreviewModalProps) => {
  const { t } = useTranslation('common');
  const resolvedTitle = title ?? t('filePreview.defaultTitle');
  const { resolvedUrl, isLoading, hasError: fetchError, mimeType } = useAuthFileUrl(
    isOpen ? url : null,
  );
  const currentKey = `${url ?? ''}:${isOpen}`;
  const [failedKey, setFailedKey] = useState<string | null>(null);
  const [zoomState, setZoomState] = useState<{ key: string; value: number }>({ key: '', value: 1 });
  const imgError = failedKey === currentKey;
  const zoom = zoomState.key === currentKey ? zoomState.value : 1;
  const setZoom = (updater: number | ((prev: number) => number)) => {
    setZoomState((prev) => {
      const base = prev.key === currentKey ? prev.value : 1;
      const next = typeof updater === 'function' ? updater(base) : updater;
      return { key: currentKey, value: next };
    });
  };

  const isPdf =
    isPdfOverride ??
    (mimeType === 'application/pdf' || (url ? isBuktiPdfUrl(url) : false));
  const hasError = fetchError || imgError;

  return (
    <Modal isOpen={isOpen} onClose={onClose} title={resolvedTitle} size="lg">
      <div className="flex flex-col items-center">
        <div className="relative w-full min-h-[300px] flex items-center justify-center bg-slate-100 rounded-2xl p-3 border border-slate-200 shadow-inner overflow-auto max-h-[70vh]">
          {isLoading ? (
            <div className="flex flex-col items-center gap-2 text-slate-500 py-16">
              <Loader2 size={32} className="animate-spin text-slate-600" />
              <span className="text-xs font-medium">{t('filePreview.loading')}</span>
            </div>
          ) : hasError || !resolvedUrl ? (
            <div className="flex flex-col items-center gap-3 text-slate-500 py-16 px-6 text-center">
              <div className="p-4 rounded-2xl bg-slate-200/70 text-slate-500">
                <FileWarning size={36} />
              </div>
              <div className="space-y-1">
                <p className="text-sm font-bold text-slate-700">
                  {t('filePreview.unavailableTitle')}
                </p>
                <p className="text-xs text-slate-500 max-w-sm">
                  {t('filePreview.unavailableDesc')}
                </p>
              </div>
            </div>
          ) : isPdf ? (
            <iframe
              src={resolvedUrl}
              className="w-full h-[65vh] rounded-lg border-none bg-white"
              title={resolvedTitle}
            />
          ) : (
            <img
              src={resolvedUrl}
              alt={resolvedTitle}
              onError={() => setFailedKey(currentKey)}
              style={{ transform: `scale(${zoom})`, transformOrigin: 'center center' }}
              className="max-w-full max-h-[65vh] rounded-lg shadow-xl object-contain transition-transform duration-200"
            />
          )}
        </div>

        <div className="mt-5 flex flex-wrap items-center justify-between gap-3 w-full">
          {!isPdf && resolvedUrl && !hasError ? (
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => setZoom((z) => Math.max(0.5, Number((z - 0.25).toFixed(2))))}
                className="p-2 rounded-lg border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 cursor-pointer"
                title={t('filePreview.zoomOut')}
              >
                <ZoomOut size={16} />
              </button>
              <span className="text-xs font-bold text-slate-600 min-w-[48px] text-center">
                {Math.round(zoom * 100)}%
              </span>
              <button
                type="button"
                onClick={() => setZoom((z) => Math.min(3, Number((z + 0.25).toFixed(2))))}
                className="p-2 rounded-lg border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 cursor-pointer"
                title={t('filePreview.zoomIn')}
              >
                <ZoomIn size={16} />
              </button>
              {zoom !== 1 && (
                <button
                  type="button"
                  onClick={() => setZoom(1)}
                  className="p-2 rounded-lg border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 cursor-pointer"
                  title={t('filePreview.resetZoom')}
                >
                  <RotateCcw size={16} />
                </button>
              )}
            </div>
          ) : (
            <div />
          )}

          <div className="flex flex-wrap items-center gap-2.5">
            {resolvedUrl && !hasError && (
              <>
                <a
                  href={resolvedUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1.5 px-4 py-2.5 bg-white border border-slate-200 text-slate-700 rounded-xl font-bold text-xs uppercase tracking-wider hover:bg-slate-50 transition-all cursor-pointer"
                >
                  <ExternalLink size={14} />
                  {t('filePreview.openNewTab')}
                </a>
                <a
                  href={resolvedUrl}
                  download={resolvedTitle.replace(/[^a-zA-Z0-9._-]/g, '_')}
                  className="inline-flex items-center gap-1.5 px-4 py-2.5 bg-white border border-slate-200 text-slate-700 rounded-xl font-bold text-xs uppercase tracking-wider hover:bg-slate-50 transition-all cursor-pointer"
                >
                  <Download size={14} />
                  {t('filePreview.download')}
                </a>
              </>
            )}
            <button
              type="button"
              onClick={onClose}
              className="px-8 py-2.5 bg-black text-white rounded-xl font-bold text-xs uppercase tracking-widest hover:bg-slate-800 transition-all cursor-pointer shadow-md"
            >
              {t('filePreview.close')}
            </button>
          </div>
        </div>
      </div>
    </Modal>
  );
};

interface InlineFilePreviewProps {
  url: string;
  title: string;
  isPdf?: boolean;
  className?: string;
}

/**
 * Inline preview box for cards (Kavling, ProgressPenjualan) with authenticated fetch and onError fallback.
 */
export const InlineFilePreview = ({
  url,
  title,
  isPdf: isPdfOverride,
  className = 'w-full h-full',
}: InlineFilePreviewProps) => {
  const { t } = useTranslation('common');
  const { resolvedUrl, isLoading, hasError: fetchError, mimeType } = useAuthFileUrl(url);
  const [failedUrl, setFailedUrl] = useState<string | null>(null);
  const imgError = failedUrl === url;

  const isPdf =
    isPdfOverride ??
    (mimeType === 'application/pdf' || isBuktiPdfUrl(url));
  const hasError = fetchError || imgError;

  if (isLoading) {
    return (
      <div className={`${className} flex items-center justify-center bg-slate-100 text-slate-400`}>
        <Loader2 size={24} className="animate-spin" />
      </div>
    );
  }

  if (hasError || !resolvedUrl) {
    return (
      <div className={`${className} flex flex-col items-center justify-center bg-slate-100 text-slate-400 p-4 text-center gap-1.5`}>
        <FileWarning size={28} />
        <span className="text-xs font-semibold text-slate-500">
          {t('filePreview.unavailableTitle')}
        </span>
      </div>
    );
  }

  if (isPdf) {
    return (
      <iframe
        src={resolvedUrl}
        className={`${className} border-none bg-white`}
        title={title}
      />
    );
  }

  return (
    <img
      src={resolvedUrl}
      alt={title}
      onError={() => setFailedUrl(url)}
      className={`${className} object-cover group-hover:scale-105 transition-transform duration-300`}
    />
  );
};

export default FilePreviewModal;
