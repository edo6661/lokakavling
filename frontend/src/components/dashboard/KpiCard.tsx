import type { LucideIcon } from 'lucide-react';
import { ArrowDownRight, ArrowUpRight, Minus } from 'lucide-react';
import { useTranslation } from 'react-i18next';

interface KpiComparison {
  changePercent: number | null;
  trend: 'up' | 'down' | 'flat';
}

interface KpiCardProps {
  title: string;
  value: string;
  subtitle?: string;
  comparison?: KpiComparison;
  comparisonLabel?: string;
  severity?: 'normal' | 'warning' | 'critical';
  icon: LucideIcon;
  onClick: () => void;
}

const severityConfig = {
  normal: {
    iconWell: 'bg-[#E6EFEA] text-[#14332D]',
    borderHover: 'hover:border-[#C9C2B4]',
  },
  warning: {
    iconWell: 'bg-[#FEF4E6] text-[#9E5810]',
    borderHover: 'hover:border-[#F3D4A8]',
  },
  critical: {
    iconWell: 'bg-[#FCECEB] text-[#B43C32]',
    borderHover: 'hover:border-[#F2C0BC]',
  },
};

export default function KpiCard({
  title,
  value,
  subtitle,
  comparison,
  comparisonLabel,
  severity = 'normal',
  icon: Icon,
  onClick,
}: KpiCardProps) {
  const { t } = useTranslation('dashboard');
  const config = severityConfig[severity];

  const TrendIcon =
    comparison?.trend === 'up'
      ? ArrowUpRight
      : comparison?.trend === 'down'
        ? ArrowDownRight
        : Minus;

  const trendStyle =
    comparison?.trend === 'up'
      ? 'text-[#1B6B4F] bg-[#E8F5EE] border border-[#B8DFCA]'
      : comparison?.trend === 'down'
        ? 'text-[#B43C32] bg-[#FCECEB] border border-[#F2C0BC]'
        : 'text-[#52605C] bg-[#EFECE5] border border-[#E2DDD3]';

  return (
    <button
      type="button"
      onClick={onClick}
      className={`group relative w-full text-left bg-white rounded-[14px] border border-[#E2DDD3] ${config.borderHover} hover:shadow-[0_12px_28px_-14px_rgba(20,51,45,0.18)] transition-all duration-200 cursor-pointer flex flex-col justify-between p-5`}
    >
      <div className="flex items-start justify-between gap-3 mb-4">
        <div
          className={`w-10 h-10 rounded-[10px] ${config.iconWell} flex items-center justify-center shrink-0 transition-transform duration-200 group-hover:scale-105`}
        >
          <Icon size={18} strokeWidth={2} aria-hidden="true" />
        </div>

        {comparison && comparison.changePercent !== null && (
          <span
            className={`inline-flex items-center gap-0.5 text-[11px] font-bold px-2.5 py-0.5 rounded-full tabular-nums ${trendStyle}`}
          >
            <TrendIcon size={12} strokeWidth={2.5} aria-hidden="true" />
            {comparison.changePercent > 0 ? '+' : ''}
            {comparison.changePercent}%
          </span>
        )}
      </div>

      <div>
        <p className="text-[11px] font-bold text-[#52605C] uppercase tracking-wider mb-1">
          {title}
        </p>
        <p className="text-2xl font-extrabold text-[#16221F] tabular-nums tracking-tight leading-tight">
          {value}
        </p>
        {subtitle && (
          <p className="text-xs text-[#6E7B77] mt-1 font-medium">{subtitle}</p>
        )}
        {comparison && comparison.changePercent !== null && (
          <p className="text-[11px] text-[#6E7B77] mt-1.5">
            {comparisonLabel ?? t('cards.vsLastMonth')}
          </p>
        )}
      </div>
    </button>
  );
}
