import { useId, type InputHTMLAttributes } from 'react';

interface InputProps extends InputHTMLAttributes<HTMLInputElement> {
  label?: string;
  error?: string;
}

const inputBaseClass =
  'w-full px-4 py-2.5 text-sm rounded-[10px] border transition-all duration-200 outline-none placeholder:text-[#6E7B77] text-[#16221F] disabled:bg-[#EFECE5] disabled:text-[#6E7B77] disabled:border-[#E2DDD3] disabled:cursor-not-allowed';

const Input = ({ label, error, className, id, ...props }: InputProps) => {
  const generatedId = useId();
  const inputId = id ?? generatedId;
  const errorId = `${inputId}-error`;

  return (
    <div className={`flex flex-col gap-1.5 mb-4 group w-full ${className ?? ''}`}>
      {label && (
        <label
          htmlFor={inputId}
          className={`text-[11px] font-bold uppercase tracking-wider transition-colors ml-1 ${
            props.disabled
              ? 'text-[#6E7B77]'
              : 'text-[#52605C] group-focus-within:text-[#14332D]'
          }`}
        >
          {label}
        </label>
      )}
      <input
        id={inputId}
        aria-invalid={error ? true : undefined}
        aria-describedby={error ? errorId : undefined}
        className={`${inputBaseClass} ${
          error
            ? 'border-[#B43C32] bg-[#FCECEB]/50 focus:ring-4 focus:ring-[#B43C32]/15 focus:border-[#B43C32]'
            : 'border-[#E2DDD3] bg-white hover:border-[#C9C2B4] focus:ring-4 focus:ring-[#14332D]/10 focus:border-[#14332D]'
        }`}
        {...props}
      />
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

export default Input;
