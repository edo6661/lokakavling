import type { KeyboardEvent } from 'react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
} from 'recharts';
import { useTranslation } from 'react-i18next';
import type { MonthlyMetricRow } from '../../services/dashboard.service';
import { formatCurrencyIdr } from '../../utils/i18nFormatters';
import { CHART_AXIS_STYLE, CHART_TOOLTIP_STYLE, DASHBOARD_COLORS } from './dashboardTheme';

interface DashboardMonthlyReportCardProps {
  title: string;
  subtitle?: string;
  year?: number;
  totalPeriodLabel?: string;
  periodColumnLabel?: string;
  rows: MonthlyMetricRow[];
  showCount?: boolean;
  totalLabel?: string;
  chartColor?: string;
  onRowClick?: (row: MonthlyMetricRow) => void;
}

function sumRows(rows: MonthlyMetricRow[]) {
  return rows.reduce(
    (acc, row) => ({
      total: acc.total + row.total,
      count: acc.count + row.count,
    }),
    { total: 0, count: 0 },
  );
}

export default function DashboardMonthlyReportCard({
  title,
  subtitle,
  year,
  totalPeriodLabel,
  periodColumnLabel,
  rows,
  showCount = false,
  totalLabel,
  chartColor = DASHBOARD_COLORS.primary,
  onRowClick,
}: DashboardMonthlyReportCardProps) {
  const { t } = useTranslation('dashboard');
  const totals = sumRows(rows);
  const footerPeriod = totalPeriodLabel ?? (year != null ? String(year) : '');
  const resolvedPeriodCol = periodColumnLabel ?? t('reports.monthColumn');
  const resolvedTotalLabel = totalLabel ?? t('reports.totalLabel');

  const chartData = rows.map((row) => {
    const shortYear =
      row.year != null ? String(row.year).slice(-2) : undefined;
    const shortMonth = row.monthLabel.slice(0, 3);
    return {
      name: shortYear ? `${shortMonth} '${shortYear}` : shortMonth,
      fullName: row.monthLabel,
      total: row.total,
      count: row.count,
      month: row.month,
      monthLabel: row.monthLabel,
      year: row.year,
    };
  });

  const handleRowActivate = (row: MonthlyMetricRow) => {
    if (row.total > 0) onRowClick?.(row);
  };

  const handleRowKeyDown = (
    event: KeyboardEvent<HTMLTableRowElement>,
    row: MonthlyMetricRow,
  ) => {
    if (!onRowClick || row.total <= 0) return;
    if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault();
      handleRowActivate(row);
    }
  };

  return (
    <div className="bg-white rounded-[14px] border border-[#E2DDD3] overflow-hidden">
      <div className="grid grid-cols-1 lg:grid-cols-3">
        {/* Chart — 2/3 lebar di desktop */}
        <div className="lg:col-span-2 p-4 sm:p-5 lg:p-6 border-b lg:border-b-0 lg:border-r border-[#E2DDD3] flex flex-col">
          {subtitle && (
            <p className="text-xs text-[#52605C] font-medium mb-3 lg:hidden">{subtitle}</p>
          )}
          <div className="w-full h-[260px] lg:h-[300px]">
            <ResponsiveContainer width="100%" height={260} minWidth={220}>
              <BarChart data={chartData} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#EFECE5" vertical={false} />
                <XAxis
                  dataKey="name"
                  tick={CHART_AXIS_STYLE}
                  axisLine={false}
                  tickLine={false}
                  interval={0}
                  angle={-45}
                  textAnchor="end"
                  height={52}
                />
                <YAxis
                  tick={CHART_AXIS_STYLE}
                  axisLine={false}
                  tickLine={false}
                  tickFormatter={(v) => `${(v / 1_000_000).toFixed(0)}M`}
                  width={44}
                />
                <Tooltip
                  contentStyle={CHART_TOOLTIP_STYLE}
                  labelFormatter={(_, payload) =>
                    (payload?.[0]?.payload as { fullName?: string } | undefined)?.fullName ?? ''
                  }
                  formatter={(value, _name, item) => {
                    const num = Number(value ?? 0);
                    const payload = item?.payload as { count?: number } | undefined;
                    if (showCount && payload?.count !== undefined) {
                      return [
                        `${formatCurrencyIdr(num)} · ${payload.count} ${t('unitLower')}`,
                        t('reports.totalLabel'),
                      ];
                    }
                    return [formatCurrencyIdr(num), t('reports.totalLabel')];
                  }}
                />
                <Bar
                  dataKey="total"
                  fill={chartColor}
                  radius={[6, 6, 0, 0]}
                  maxBarSize={36}
                  cursor={onRowClick ? 'pointer' : undefined}
                  onClick={(data) => {
                    const payload = data?.payload as MonthlyMetricRow | undefined;
                    if (payload) handleRowActivate(payload);
                  }}
                />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Tabel — 1/3 lebar di desktop */}
        <div className="p-4 sm:p-5 flex flex-col min-h-0">
          <div className="mb-4 shrink-0">
            <h3 className="font-bold text-[#16221F] text-base tracking-tight leading-snug">
              {title}
            </h3>
            {subtitle && (
              <p className="text-xs text-[#52605C] mt-1 font-medium hidden lg:block">
                {subtitle}
              </p>
            )}
          </div>

          <div className="flex-1 overflow-x-auto lg:overflow-y-auto lg:max-h-[260px]">
            <table className="w-full min-w-[200px]">
              <thead className="sticky top-0 bg-white z-10">
                <tr className="border-b border-[#E2DDD3]">
                  <th className="text-left py-2 pr-2 text-[11px] font-bold text-[#52605C] uppercase tracking-wider">
                    {resolvedPeriodCol}
                  </th>
                  <th className="text-right py-2 pl-2 text-[11px] font-bold text-[#52605C] uppercase tracking-wider">
                    {t('reports.totalLabel')}
                  </th>
                  {showCount && (
                    <th className="text-right py-2 pl-2 text-[11px] font-bold text-[#52605C] uppercase tracking-wider">
                      {t('unitSuffix')}
                    </th>
                  )}
                </tr>
              </thead>
              <tbody>
                {rows.map((row) => {
                  const clickable = Boolean(onRowClick && row.total > 0);
                  return (
                    <tr
                      key={row.year != null ? `${row.year}-${row.month}` : row.month}
                      onClick={() => handleRowActivate(row)}
                      onKeyDown={(event) => handleRowKeyDown(event, row)}
                      tabIndex={clickable ? 0 : undefined}
                      role={clickable ? 'button' : undefined}
                      className={`group border-b border-[#EFECE5] transition-colors ${
                        clickable
                          ? 'hover:bg-[#E6EFEA]/60 cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-[#14332D]'
                          : 'hover:bg-[#F6F4EF]'
                      }`}
                    >
                      <td className="py-2 pr-2 text-xs font-semibold text-[#16221F]">
                        {row.monthLabel}
                      </td>
                      <td className="py-2 pl-2 text-right text-xs font-bold text-[#16221F] tabular-nums whitespace-nowrap">
                        {formatCurrencyIdr(row.total)}
                      </td>
                      {showCount && (
                        <td className="py-2 pl-2 text-right text-xs font-semibold text-[#52605C] tabular-nums whitespace-nowrap">
                          {row.count}
                        </td>
                      )}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          <div className="mt-3 pt-3 border-t border-[#E2DDD3] shrink-0">
            <div className="flex items-start justify-between gap-2">
              <span className="text-xs font-bold text-[#16221F] leading-snug">
                {resolvedTotalLabel}{footerPeriod ? ` ${footerPeriod}` : ''}
              </span>
              <div className="text-right">
                <p className="text-sm font-extrabold text-[#14332D] tabular-nums whitespace-nowrap">
                  {formatCurrencyIdr(totals.total)}
                </p>
                {showCount && (
                  <p className="text-xs font-semibold text-[#52605C] tabular-nums mt-0.5">
                    {totals.count} {t('unitLower')}
                  </p>
                )}
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
