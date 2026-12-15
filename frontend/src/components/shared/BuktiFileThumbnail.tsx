import { useEffect, useState } from 'react';
import { FileText, ImageOff, Loader2, ZoomIn } from 'lucide-react';
import { useAuthFileUrl } from '../../hooks/useAuthFileUrl';

export const isBuktiPdfUrl = (url: string) => {
  const lower = url.toLowerCase();
  const path = lower.split('?')[0];
  return (
    path.endsWith('.pdf') ||
    lower.includes('application/pdf') ||
    lower.includes('/raw/upload/') ||
    lower.includes('format=pdf')
  );
};

interface BuktiFileThumbnailProps {
  url: string;
  onClick: () => void;
  alt?: string;
  className?: string;
  isPdf?: boolean;
}

const BuktiFileThumbnail = ({
  url,
  onClick,
  alt = 'Bukti',
  className = 'w-20 h-14',
  isPdf: isPdfOverride,
}: BuktiFileThumbnailProps) => {
  const { resolvedUrl, isLoading, hasError: fetchError, mimeType } = useAuthFileUrl(url);
  const [imgError, setImgError] = useState(false);

  useEffect(() => {
    setImgError(false);
  }, [url]);

  const isPdf =
    isPdfOverride ??
    (mimeType === 'application/pdf' || isBuktiPdfUrl(url));
  const hasError = fetchError || imgError;

  return (
    <button
      type="button"
      onClick={(e) => {
        e.stopPropagation();
        onClick();
      }}
      className={`relative rounded-lg border border-slate-200 overflow-hidden cursor-zoom-in hover:border-blue-400 transition shrink-0 bg-slate-50 ${className}`}
      title={hasError ? 'File tidak tersedia' : 'Perbesar bukti'}
    >
      {hasError ? (
        <div className="w-full h-full flex flex-col items-center justify-center bg-slate-100 text-slate-400 p-1 text-center">
          <ImageOff size={16} />
          <span className="text-[8px] font-semibold leading-tight mt-0.5">
            Tidak tersedia
          </span>
        </div>
      ) : isLoading ? (
        <div className="w-full h-full flex items-center justify-center bg-slate-100 text-slate-400">
          <Loader2 size={16} className="animate-spin" />
        </div>
      ) : isPdf ? (
        <div className="w-full h-full flex flex-col items-center justify-center bg-slate-100 text-red-500">
          <FileText size={18} />
          <span className="text-[8px] font-bold mt-0.5">PDF</span>
        </div>
      ) : resolvedUrl ? (
        <img
          src={resolvedUrl}
          alt={alt}
          onError={() => setImgError(true)}
          className="w-full h-full object-cover"
        />
      ) : null}
      {!hasError && !isLoading && (
        <div className="absolute inset-0 bg-black/30 opacity-0 hover:opacity-100 flex items-center justify-center transition-opacity">
          <ZoomIn className="text-white" size={14} />
        </div>
      )}
    </button>
  );
};

export default BuktiFileThumbnail;
