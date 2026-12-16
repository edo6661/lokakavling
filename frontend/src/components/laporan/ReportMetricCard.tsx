import type { ReactNode } from 'react';

type ReportMetricTone = 'default' | 'success' | 'warning' | 'danger';

const TONE_SURFACE: Record<ReportMetricTone, string> = {
  default: 'bg-white border-[#E2DDD3]',
  success: 'bg-[#E8F5EE] border-[#B8DFCA]',
  warning: 'bg-[#FEF4E6] border-[#F3D4A8]',
  danger: 'bg-[#FCECEB] border-[#F2C0BC]',
};

interface ReportMetricCardProps {
  label: string;
  value: ReactNode;
  hint?: string;
  subValue?: ReactNode;
  valueClassName?: string;
  compact?: boolean;
  tone?: ReportMetricTone;
  className?: string;
}

export default function ReportMetricCard({
  label,
  value,
  hint,
  subValue,
  valueClassName = 'text-[#16221F]',
  compact = false,
  tone = 'default',
  className = '',
}: ReportMetricCardProps) {
  if (compact) {
    return (
      <div
        className={`bg-[#EFECE5]/60 rounded-[10px] border border-[#E2DDD3] px-3 py-2 text-center ${className}`}
      >
        <p className="text-[10px] font-bold text-[#52605C] uppercase tracking-wider">{label}</p>
        <p className={`text-xs font-bold tabular-nums mt-0.5 ${valueClassName}`}>{value}</p>
        {hint && <p className="text-[10px] text-[#6E7B77] mt-0.5 leading-tight">{hint}</p>}
      </div>
    );
  }

  return (
    <div
      className={`rounded-[14px] border p-4 print-break-avoid ${TONE_SURFACE[tone]} ${className}`}
    >
      <p className="text-[11px] font-bold text-[#52605C] uppercase tracking-wider mb-1">
        {label}
      </p>
      <p className={`text-lg font-extrabold tabular-nums ${valueClassName}`}>{value}</p>
      {subValue && <p className="text-xs text-[#52605C] mt-0.5 tabular-nums">{subValue}</p>}
      {hint && (
        <p className="text-[11px] text-[#6E7B77] mt-1 leading-snug">{hint}</p>
      )}
    </div>
  );
}
