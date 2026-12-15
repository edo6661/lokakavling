import {
  useEffect,
  useId,
  useRef,
  useState,
  type ChangeEvent,
  type ClipboardEvent,
  type DragEvent,
  type InputHTMLAttributes,
} from 'react';
import { FileText, UploadCloud, X } from 'lucide-react';
import { useTranslation } from 'react-i18next';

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
  id,
  ...props
}: FileInputProps) => {
  const { t } = useTranslation('common');
  const generatedId = useId();
  const inputId = id ?? generatedId;
  const errorId = `${inputId}-error`;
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
      return t('fileInput.svgNotAllowed');
    }

    const isPdf = mime === 'application/pdf' || name.endsWith('.pdf');
    const isAllowedImage =
      mime === 'image/jpeg' ||
      mime === 'image/jpg' ||
      mime === 'image/png' ||
      mime === 'image/webp' ||
      (!mime && /\.(jpe?g|png|webp)$/.test(name));

    if (!ALLOWED_MIMES.has(mime) && !isPdf && !isAllowedImage) {
      return t('fileInput.unsupportedFormat');
    }

    if (accept) {
      const acceptTokens = accept.split(',').map((token) => token.trim().toLowerCase());
      const acceptsPdf = acceptTokens.some((token) => token === '.pdf' || token === 'application/pdf');
      const acceptsImage = acceptTokens.some((token) => token.startsWith('image/'));
      if (isPdf && !acceptsPdf) {
        return t('fileInput.imageOnly');
      }
      if (!isPdf && !acceptsImage) {
        return t('fileInput.pdfOnly');
      }
    }

    const maxBytes = isPdf
      ? maxPdfSizeMB * 1024 * 1024 || DEFAULT_MAX_PDF_BYTES
      : maxImageSizeMB * 1024 * 1024 || DEFAULT_MAX_IMAGE_BYTES;

    if (file.size > maxBytes) {
      const limitValue = isPdf ? maxPdfSizeMB : maxImageSizeMB;
      return t('fileInput.maxSize', { size: limitValue });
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
      <label
        htmlFor={inputId}
        className="text-[11px] font-bold text-[#52605C] uppercase tracking-wider transition-colors group-focus-within:text-[#14332D] ml-1"
      >
        {label}
      </label>

      <div
        tabIndex={disabled ? -1 : 0}
        onDragEnter={(e) => handleDrag(e, true)}
        onDragOver={(e) => handleDrag(e, true)}
        onDragLeave={(e) => handleDrag(e, false)}
        onDrop={handleDrop}
        onPaste={handlePaste}
        onKeyDown={(e) => {
          if (!disabled && (e.key === 'Enter' || e.key === ' ')) {
            e.preventDefault();
            inputRef.current?.click();
          }
        }}
        className={`relative rounded-[10px] border-2 border-dashed p-3 transition-all duration-200 outline-none ${
          disabled ? 'opacity-60 cursor-not-allowed bg-[#EFECE5]' : 'cursor-pointer'
        } ${
          displayError
            ? 'border-[#B43C32] bg-[#FCECEB]/35'
            : isDragging
              ? 'border-[#14332D] bg-[#E6EFEA]/60'
              : 'border-[#E2DDD3] bg-white hover:border-[#C9C2B4] focus:border-[#14332D]'
        }`}
        onClick={() => {
          if (!disabled) inputRef.current?.click();
        }}
      >
        <input
          id={inputId}
          ref={inputRef}
          type="file"
          accept={accept}
          disabled={disabled}
          aria-invalid={displayError ? true : undefined}
          aria-describedby={displayError ? errorId : undefined}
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
                <div className="w-11 h-11 rounded-lg bg-[#FCECEB] border border-[#F2C0BC] flex items-center justify-center text-[#B43C32] shrink-0">
                  <FileText size={20} aria-hidden="true" />
                </div>
              ) : previewUrl ? (
                <img
                  src={previewUrl}
                  alt={selectedFile.name}
                  className="w-11 h-11 rounded-lg object-cover border border-[#E2DDD3] shrink-0"
                />
              ) : null}
              <div className="min-w-0">
                <p className="text-xs font-bold text-[#16221F] truncate">
                  {selectedFile.name}
                </p>
                <p className="text-[11px] text-[#52605C] tabular-nums">
                  {(selectedFile.size / 1024).toFixed(0)} KB
                </p>
              </div>
            </div>
            <div className="flex items-center gap-1.5 shrink-0">
              <button
                type="button"
                onClick={() => inputRef.current?.click()}
                disabled={disabled}
                className="px-2.5 py-1 text-[11px] font-bold text-[#16221F] bg-[#EFECE5] hover:bg-[#E2DDD3] rounded-lg transition cursor-pointer"
              >
                {t('fileInput.change')}
              </button>
              <button
                type="button"
                onClick={clearSelection}
                disabled={disabled}
                aria-label={t('fileInput.clear')}
                className="p-1.5 text-[#6E7B77] hover:text-[#B43C32] rounded-lg transition cursor-pointer"
                title={t('fileInput.clear')}
              >
                <X size={16} aria-hidden="true" />
              </button>
            </div>
          </div>
        ) : (
          <div className="flex items-center justify-between gap-3 py-1 px-1">
            <div className="flex items-center gap-3 min-w-0">
              <div className="px-3 py-1.5 rounded-lg bg-[#14332D] text-white text-[11px] font-bold uppercase tracking-wider shrink-0">
                {t('fileInput.chooseFile')}
              </div>
              <span className="text-xs text-[#52605C] truncate">
                {t('fileInput.dropHint')}
              </span>
            </div>
            <UploadCloud size={18} className="text-[#6E7B77] shrink-0" aria-hidden="true" />
          </div>
        )}
      </div>

      {displayError && (
        <span
          id={errorId}
          role="alert"
          className="text-xs font-medium text-[#B43C32] mt-0.5 ml-1"
        >
          {displayError}
        </span>
      )}
    </div>
  );
};

export default FileInput;
