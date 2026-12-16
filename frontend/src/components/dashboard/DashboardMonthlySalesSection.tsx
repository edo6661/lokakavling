import { Banknote, Building2, CalendarDays, Landmark, LayoutGrid } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import type { PenjualanBulanCaraPembayaran, PenjualanPeriodeSummary } from '../../services/dashboard.service';
import { formatPenjualanPeriodeLabel } from '../../utils/penjualanPeriode';
import KpiCard from './KpiCard';

interface DashboardMonthlySalesSectionProps {
  dateFrom: string;
  dateTo: string;
  onDateFromChange: (value: string) => void;
  onDateToChange: (value: string) => void;
  summary?: PenjualanPeriodeSummary;
  isLoadingCounts: boolean;
  onCaraClick: (cara: PenjualanBulanCaraPembayaran, label: string) => void;
}

const EMPTY_SUMMARY: PenjualanPeriodeSummary = {
  kpr: 0,
  cashBertahap: 0,
  cashKeras: 0,
  semua: 0,
};

export default function DashboardMonthlySalesSection({
  dateFrom,
  dateTo,
  onDateFromChange,
  onDateToChange,
  summary,
  isLoadingCounts,
  onCaraClick,
}: DashboardMonthlySalesSectionProps) {
  const { t } = useTranslation('dashboard');
  const counts = summary ?? EMPTY_SUMMARY;
  const periodLabel = formatPenjualanPeriodeLabel(dateFrom, dateTo);
  const periodTitle = t('monthlySales.periodTitle', { period: periodLabel });
  const unitSuffix = t('unitSuffix');

  return (
    <div className="bg-white rounded-[14px] border border-[#E2DDD3] overflow-hidden">
      <div className="px-5 py-4 border-b border-[#E2DDD3] bg-[#F6F4EF]/60 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
        <div>
          <h3 className="font-bold text-[#16221F] text-sm tracking-tight">
            {t('monthlySales.title')}
          </h3>
          <p className="text-xs text-[#52605C] mt-1 font-medium">
            {t('monthlySales.subtitle')}
          </p>
        </div>

        <div className="flex flex-col sm:flex-row sm:items-end gap-3 shrink-0">
          <div className="hidden sm:flex items-center gap-2 text-[#6E7B77] pb-2">
            <CalendarDays size={15} aria-hidden="true" />
          </div>
          <div>
            <label
              htmlFor="dashboard-sales-date-from"
              className="block text-[11px] font-bold text-[#52605C] uppercase tracking-wider mb-1"
            >
              {t('monthlySales.dateFrom')}
            </label>
            <input
              id="dashboard-sales-date-from"
              type="date"
              value={dateFrom}
              max={dateTo || undefined}
              onChange={(event) => onDateFromChange(event.target.value)}
              className="w-full sm:w-auto px-3 py-2 text-xs font-semibold text-[#16221F] bg-white border border-[#E2DDD3] rounded-[10px] focus:outline-none focus:ring-2 focus:ring-[#14332D]/15 focus:border-[#14332D]"
            />
          </div>
          <div>
            <label
              htmlFor="dashboard-sales-date-to"
              className="block text-[11px] font-bold text-[#52605C] uppercase tracking-wider mb-1"
            >
              {t('monthlySales.dateTo')}
            </label>
            <input
              id="dashboard-sales-date-to"
              type="date"
              value={dateTo}
              min={dateFrom || undefined}
              onChange={(event) => onDateToChange(event.target.value)}
              className="w-full sm:w-auto px-3 py-2 text-xs font-semibold text-[#16221F] bg-white border border-[#E2DDD3] rounded-[10px] focus:outline-none focus:ring-2 focus:ring-[#14332D]/15 focus:border-[#14332D]"
            />
          </div>
        </div>
      </div>

      <div className="px-5 py-4">
        <p className="text-xs text-[#52605C] mb-4 font-semibold">
          {periodLabel}:{' '}
          <span className="text-[#16221F] tabular-nums font-bold">
            {isLoadingCounts ? '…' : counts.semua} {t('unitLower')}
          </span>{' '}
          {t('monthlySales.soldCount')}
        </p>

        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
          <KpiCard
            title={t('monthlySales.all')}
            value={isLoadingCounts ? '…' : `${counts.semua} ${unitSuffix}`}
            subtitle={t('monthlySales.allSubtitle', { period: periodLabel })}
            icon={LayoutGrid}
            onClick={() => onCaraClick('SEMUA', periodTitle)}
          />
          <KpiCard
            title={t('monthlySales.kpr')}
            value={isLoadingCounts ? '…' : `${counts.kpr} ${unitSuffix}`}
            subtitle={t('monthlySales.kprSubtitle', { period: periodLabel })}
            icon={Landmark}
            onClick={() => onCaraClick('KPR', periodTitle)}
          />
          <KpiCard
            title={t('monthlySales.cashBertahap')}
            value={isLoadingCounts ? '…' : `${counts.cashBertahap} ${unitSuffix}`}
            subtitle={t('monthlySales.cashBertahapSubtitle', { period: periodLabel })}
            icon={Building2}
            onClick={() => onCaraClick('CASH_BERTAHAP', periodTitle)}
          />
          <KpiCard
            title={t('monthlySales.cashKeras')}
            value={isLoadingCounts ? '…' : `${counts.cashKeras} ${unitSuffix}`}
            subtitle={t('monthlySales.cashKerasSubtitle', { period: periodLabel })}
            icon={Banknote}
            onClick={() => onCaraClick('CASH_KERAS', periodTitle)}
          />
        </div>
      </div>
    </div>
  );
}
