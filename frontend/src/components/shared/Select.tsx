import { useId, type SelectHTMLAttributes } from 'react';
import { ChevronDown } from 'lucide-react';
import { useTranslation } from 'react-i18next';

interface Option {
  value: string | number;
  label: string;
}

interface SelectProps extends SelectHTMLAttributes<HTMLSelectElement> {
  label?: string;
  options: Option[];
  error?: string;
}

const Select = ({ label, options, error, className, id, ...props }: SelectProps) => {
  const { t } = useTranslation('common');
  const generatedId = useId();
  const selectId = id ?? generatedId;
  const errorId = `${selectId}-error`;
  const hasEmptyOption = options.some((opt) => opt.value === '');

  return (
    <div className={`flex flex-col gap-1.5 mb-4 group w-full ${className ?? ''}`}>
      {label && (
        <label
          htmlFor={selectId}
          className={`text-[11px] font-bold uppercase tracking-wider transition-colors ml-1 ${
            props.disabled
              ? 'text-[#6E7B77]'
              : 'text-[#52605C] group-focus-within:text-[#14332D]'
          }`}
        >
          {label}
        </label>
      )}
      <div className="relative">
        <select
          id={selectId}
          aria-invalid={error ? true : undefined}
          aria-describedby={error ? errorId : undefined}
          className={`peer w-full px-4 pr-10 py-2.5 text-sm rounded-[10px] border transition-all duration-200 outline-none appearance-none
            disabled:bg-[#EFECE5] disabled:text-[#6E7B77] disabled:border-[#E2DDD3] disabled:cursor-not-allowed
            ${props.disabled ? '' : 'cursor-pointer'}
            ${
              error
                ? 'border-[#B43C32] bg-[#FCECEB]/50 focus:ring-4 focus:ring-[#B43C32]/15 focus:border-[#B43C32] text-[#16221F]'
                : 'border-[#E2DDD3] bg-white hover:border-[#C9C2B4] focus:ring-4 focus:ring-[#14332D]/10 focus:border-[#14332D] text-[#16221F]'
            }`}
          {...props}
        >
          {!hasEmptyOption && (
            <option value="" disabled>
              {t('select.placeholder', { label: label || t('select.defaultOption') })}
            </option>
          )}
          {options.map((opt) => (
            <option key={opt.value} value={opt.value} className="py-2">
              {opt.label}
            </option>
          ))}
        </select>
        <div
          aria-hidden="true"
          className="absolute inset-y-0 right-0 flex items-center pr-3.5 pointer-events-none text-[#6E7B77] peer-focus:text-[#14332D] peer-disabled:opacity-40 transition-colors"
        >
          <ChevronDown size={16} strokeWidth={2} />
        </div>
      </div>
      {error && (
        <span
          id={errorId}
          role="alert"
          className="text-xs font-medium text-[#B43C32] mt-0.5 ml-1"
        >
          {error}
        </span>
      )}
    </div>
  );
};

export default Select;
