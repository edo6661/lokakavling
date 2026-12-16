import { useTranslation } from 'react-i18next';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
} from 'recharts';
import type { BookingRateRow } from '../../services/dashboard.service';
import { CHART_AXIS_STYLE, CHART_TOOLTIP_STYLE, DASHBOARD_COLORS } from './dashboardTheme';

interface BookingRateChartProps {
  year: number;
  data: BookingRateRow[];
  onMonthClick?: (month: number, monthLabel: string) => void;
  onTotalClick?: () => void;
}

export default function BookingRateChart({ year, data, onMonthClick, onTotalClick }: BookingRateChartProps) {
  const { t } = useTranslation('laporan');
  const chartData = data.map((row) => ({
    name: row.monthLabel.slice(0, 3),
    fullName: row.monthLabel,
    month: row.month,
    pemesanan: row.jumlahPemesanan,
    tingkat: row.tingkatPersen,
  }));

  const totalPemesanan = data.reduce((sum, row) => sum + row.jumlahPemesanan, 0);
  const isInteractive = Boolean(onMonthClick);

  const handleBarActivate = (payload: { month?: number; fullName?: string; pemesanan?: number }) => {
    if (!onMonthClick || !payload.month || (payload.pemesanan ?? 0) <= 0) return;
    onMonthClick(payload.month, payload.fullName ?? '');
  };

  return (
    <div className="bg-white rounded-[14px] border border-[#E2DDD3] overflow-hidden print-break-avoid">
      <div className="px-5 py-4 bg-[#EFECE5]/40 border-b border-[#E2DDD3] flex flex-wrap items-center justify-between gap-2">
        <div>
          <h3 className="font-bold text-[#16221F] text-sm tracking-tight">
            {t('eksekutif.bookingRateTitle', { year })}
          </h3>
          <p className="text-xs text-[#52605C] mt-0.5">
            {t('eksekutif.bookingRateSubtitle')}
            {isInteractive ? ` · ${t('eksekutif.bookingRateInteractive')}` : ''}
          </p>
        </div>
        <button
          type="button"
          onClick={onTotalClick}
          disabled={!onTotalClick || totalPemesanan === 0}
          className="text-xs font-bold text-[#14332D] bg-[#E6EFEA] px-3 py-1.5 rounded-full tabular-nums disabled:opacity-60"
        >
          {t('eksekutif.totalBookingCount', { count: totalPemesanan })}
        </button>
      </div>

      <div className="p-4 h-[320px]">
        <ResponsiveContainer width="100%" height={288} minWidth={0}>
          <BarChart data={chartData} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
            <CartesianGrid strokeDasharray="3 3" stroke="#E2DDD3" vertical={false} />
            <XAxis dataKey="name" tick={CHART_AXIS_STYLE} axisLine={false} tickLine={false} />
            <YAxis yAxisId="left" tick={CHART_AXIS_STYLE} axisLine={false} tickLine={false} />
            <YAxis
              yAxisId="right"
              orientation="right"
              tick={CHART_AXIS_STYLE}
              axisLine={false}
              tickLine={false}
              unit="%"
            />
            <Tooltip
              contentStyle={CHART_TOOLTIP_STYLE}
              formatter={(value, name) => {
                const num = Number(value ?? 0);
                if (name === 'tingkat') return [`${num}%`, t('eksekutif.rateLabel')];
                return [t('eksekutif.unitCount', { count: num }), t('eksekutif.bookingLabel')];
              }}
            />
            <Legend
              wrapperStyle={{ fontSize: 11, fontWeight: 700, paddingTop: 8 }}
              formatter={(value) =>
                value === 'pemesanan' ? t('eksekutif.bookingUnitLegend') : t('eksekutif.ratePercentLegend')
              }
            />
            <Bar
              yAxisId="left"
              dataKey="pemesanan"
              fill={DASHBOARD_COLORS.primary}
              radius={[6, 6, 0, 0]}
              name="pemesanan"
              cursor={isInteractive ? 'pointer' : undefined}
              onClick={(data) => {
                const payload = data?.payload as { month?: number; fullName?: string; pemesanan?: number } | undefined;
                if (payload) handleBarActivate(payload);
              }}
            />
            <Bar
              yAxisId="right"
              dataKey="tingkat"
              fill={DASHBOARD_COLORS.chart[4]}
              radius={[6, 6, 0, 0]}
              name="tingkat"
              cursor={isInteractive ? 'pointer' : undefined}
              onClick={(data) => {
                const payload = data?.payload as { month?: number; fullName?: string; pemesanan?: number } | undefined;
                if (payload) handleBarActivate(payload);
              }}
            />
          </BarChart>
        </ResponsiveContainer>
      </div>

      <div className="px-6 py-4 border-t border-slate-100 bg-slate-50/50 flex justify-between items-center">
        <span className="text-[12px] font-bold text-slate-600">Total pemesanan {year}</span>
        <button
          type="button"
          onClick={onTotalClick}
          disabled={!onTotalClick || totalPemesanan <= 0}
          className={`text-[14px] font-black text-blue-700 ${
            onTotalClick && totalPemesanan > 0
              ? 'hover:text-blue-800 hover:underline cursor-pointer'
              : 'cursor-default'
          }`}
        >
          {totalPemesanan} unit
        </button>
      </div>
    </div>
  );
}
