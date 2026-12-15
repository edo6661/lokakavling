import {
  useEffect,
  useRef,
  useState,
  type ChangeEvent,
  type ClipboardEvent,
  type DragEvent,
  type InputHTMLAttributes,
} from 'react';
import { FileText, UploadCloud, X } from 'lucide-react';

const ALLOWED_MIMES = new Set([
  'image/jpeg',
  'image/jpg',
  'image/png',
  'image/webp',
  'application/pdf',
]);

const DEFAULT_MAX_IMAGE_BYTES = 5 * 1024 * 1024; // 5 MB
const DEFAULT_MAX_PDF_BYTES = 15 * 1024 * 1024; // 15 MB

interface FileInputProps extends InputHTMLAttributes<HTMLInputElement> {
  label: string;
  error?: string;
  maxImageSizeMB?: number;
  maxPdfSizeMB?: number;
}

const FileInput = ({
  label,
  error,
  onChange,
  accept,
  disabled,
  maxImageSizeMB = 5,
  maxPdfSizeMB = 15,
  ...props
}: FileInputProps) => {
  const inputRef = useRef<HTMLInputElement | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [validationError, setValidationError] = useState<string | null>(null);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);

  useEffect(() => {
    return () => {
      if (previewUrl) {
        URL.revokeObjectURL(previewUrl);
      }
    };
  }, [previewUrl]);

  const validateFile = (file: File): string | null => {
    const mime = (file.type || '').toLowerCase();
    const name = file.name.toLowerCase();

    if (mime === 'image/svg+xml' || name.endsWith('.svg')) {
      return 'File SVG tidak diperbolehkan. Gunakan JPG, PNG, WebP, atau PDF.';
    }

    const isPdf = mime === 'application/pdf' || name.endsWith('.pdf');
    const isAllowedImage =
      mime === 'image/jpeg' ||
      mime === 'image/jpg' ||
      mime === 'image/png' ||
      mime === 'image/webp' ||
      (!mime && /\.(jpe?g|png|webp)$/.test(name));

    if (!ALLOWED_MIMES.has(mime) && !isPdf && !isAllowedImage) {
      return 'Format file tidak didukung. Gunakan gambar (JPG, PNG, WebP) atau PDF.';
    }

    if (accept) {
      const acceptTokens = accept.split(',').map((t) => t.trim().toLowerCase());
      const acceptsPdf = acceptTokens.some((t) => t === '.pdf' || t === 'application/pdf');
      const acceptsImage = acceptTokens.some((t) => t.startsWith('image/'));
      if (isPdf && !acceptsPdf) {
        return 'Hanya file gambar yang diperbolehkan untuk kolom ini.';
      }
      if (!isPdf && !acceptsImage) {
        return 'Hanya file PDF yang diperbolehkan untuk kolom ini.';
      }
    }

    const maxBytes = isPdf
      ? maxPdfSizeMB * 1024 * 1024 || DEFAULT_MAX_PDF_BYTES
      : maxImageSizeMB * 1024 * 1024 || DEFAULT_MAX_IMAGE_BYTES;

    if (file.size > maxBytes) {
      const limitLabel = isPdf ? `${maxPdfSizeMB} MB` : `${maxImageSizeMB} MB`;
      return `Ukuran file terlalu besar. Maksimal ${limitLabel}.`;
    }

    return null;
  };

  const applyFile = (file: File | null, syntheticEvent?: ChangeEvent<HTMLInputElement>) => {
    if (!file) {
      setValidationError(null);
      setSelectedFile(null);
      setPreviewUrl((prev) => {
        if (prev) URL.revokeObjectURL(prev);
        return null;
      });
      return;
    }

    const err = validateFile(file);
    if (err) {
      setValidationError(err);
      if (inputRef.current) {
        inputRef.current.value = '';
      }
      return;
    }

    setValidationError(null);
    setSelectedFile(file);
    setPreviewUrl((prev) => {
      if (prev) URL.revokeObjectURL(prev);
      return URL.createObjectURL(file);
    });

    if (syntheticEvent) {
      onChange?.(syntheticEvent);
    } else if (inputRef.current) {
      const dt = new DataTransfer();
      dt.items.add(file);
      inputRef.current.files = dt.files;
      const event = new Event('change', { bubbles: true });
      inputRef.current.dispatchEvent(event);
      onChange?.({
        target: inputRef.current,
        currentTarget: inputRef.current,
      } as ChangeEvent<HTMLInputElement>);
    }
  };

  const handleInputChange = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0] ?? null;
    applyFile(file, e);
  };

  const handleDrag = (e: DragEvent<HTMLDivElement>, active: boolean) => {
    e.preventDefault();
    e.stopPropagation();
    if (!disabled) {
      setIsDragging(active);
    }
  };

  const handleDrop = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(false);
    if (disabled) return;
    const file = e.dataTransfer.files?.[0];
    if (file) {
      applyFile(file);
    }
  };

  const handlePaste = (e: ClipboardEvent<HTMLDivElement>) => {
    if (disabled) return;
    const items = e.clipboardData?.files;
    if (items && items.length > 0) {
      e.preventDefault();
      applyFile(items[0]);
    }
  };

  const clearSelection = () => {
    if (inputRef.current) {
      inputRef.current.value = '';
      onChange?.({
        target: inputRef.current,
        currentTarget: inputRef.current,
      } as ChangeEvent<HTMLInputElement>);
    }
    applyFile(null);
  };

  const displayError = error || validationError;
  const isPdfSelected =
    selectedFile?.type === 'application/pdf' ||
    selectedFile?.name.toLowerCase().endsWith('.pdf');

  return (
    <div className="flex flex-col gap-1.5 mb-4 group w-full">
      <label className="text-[13px] font-bold text-slate-600 uppercase tracking-wider transition-colors group-focus-within:text-black ml-1">
        {label}
      </label>

      <div
        tabIndex={disabled ? -1 : 0}
        onDragEnter={(e) => handleDrag(e, true)}
        onDragOver={(e) => handleDrag(e, true)}
        onDragLeave={(e) => handleDrag(e, false)}
        onDrop={handleDrop}
        onPaste={handlePaste}
        className={`relative rounded-xl border-2 border-dashed p-3 transition-all duration-200 outline-none ${
          disabled ? 'opacity-60 cursor-not-allowed bg-slate-50' : 'cursor-pointer'
        } ${
          displayError
            ? 'border-red-400 bg-red-50/30'
            : isDragging
              ? 'border-blue-500 bg-blue-50/50'
              : 'border-slate-200 bg-white hover:border-slate-300 focus:border-black'
        }`}
        onClick={() => {
          if (!disabled) inputRef.current?.click();
        }}
      >
        <input
          ref={inputRef}
          type="file"
          accept={accept}
          disabled={disabled}
          onChange={handleInputChange}
          className="sr-only"
          {...props}
        />

        {selectedFile ? (
          <div
            className="flex items-center justify-between gap-3"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center gap-3 min-w-0">
              {isPdfSelected ? (
                <div className="w-11 h-11 rounded-lg bg-red-50 border border-red-200 flex items-center justify-center text-red-600 shrink-0">
                  <FileText size={20} />
                </div>
              ) : previewUrl ? (
                <img
                  src={previewUrl}
                  alt={selectedFile.name}
                  className="w-11 h-11 rounded-lg object-cover border border-slate-200 shrink-0"
                />
              ) : null}
              <div className="min-w-0">
                <p className="text-xs font-bold text-slate-800 truncate">
                  {selectedFile.name}
                </p>
                <p className="text-[11px] text-slate-500">
                  {(selectedFile.size / 1024).toFixed(0)} KB
                </p>
              </div>
            </div>
            <div className="flex items-center gap-1.5 shrink-0">
              <button
                type="button"
                onClick={() => inputRef.current?.click()}
                disabled={disabled}
                className="px-2.5 py-1 text-[11px] font-bold text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg transition cursor-pointer"
              >
                Ganti
              </button>
              <button
                type="button"
                onClick={clearSelection}
                disabled={disabled}
                className="p-1.5 text-slate-400 hover:text-red-600 rounded-lg transition cursor-pointer"
                title="Hapus pilihan"
              >
                <X size={16} />
              </button>
            </div>
          </div>
        ) : (
          <div className="flex items-center justify-between gap-3 py-1 px-1">
            <div className="flex items-center gap-3 min-w-0">
              <div className="px-3 py-1.5 rounded-lg bg-slate-900 text-white text-[11px] font-bold uppercase tracking-wider shrink-0">
                Pilih File
              </div>
              <span className="text-xs text-slate-500 truncate">
                Klik, seret file, atau tempel (Ctrl+V)
              </span>
            </div>
            <UploadCloud size={18} className="text-slate-400 shrink-0" />
          </div>
        )}
      </div>

      {displayError && (
        <span className="text-xs font-medium text-red-500 mt-1 ml-1 animate-in fade-in slide-in-from-top-1">
          {displayError}
        </span>
      )}
    </div>
  );
};

export default FileInput;
