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
import { formatRupiah } from '../../utils/formatters';
import { CHART_AXIS_STYLE, CHART_TOOLTIP_STYLE, DASHBOARD_COLORS } from '../dashboard/dashboardTheme';

interface ArusKasPoint {
  bulanLabel: string;
  masuk: number;
  keluar: number;
}

export default function KeuanganArusKasChart({ data }: { data: ArusKasPoint[] }) {
  const { t } = useTranslation('laporan');

  if (data.length === 0) {
    return (
      <div className="bg-white rounded-[14px] border border-[#E2DDD3] p-8 text-center text-sm text-[#6E7B77]">
        {t('keuangan.emptyCashflow')}
      </div>
    );
  }

  const chartData = data.map((d) => ({
    label: d.bulanLabel,
    masuk: d.masuk,
    keluar: d.keluar,
  }));

  return (
    <div className="bg-white rounded-[14px] border border-[#E2DDD3] overflow-hidden print-break-avoid">
      <div className="px-5 py-4 bg-[#EFECE5]/40 border-b border-[#E2DDD3]">
        <h3 className="font-bold text-[#16221F] text-sm tracking-tight">
          {t('keuangan.cashflowTitle')}
        </h3>
        <p className="text-xs text-[#52605C] mt-0.5">
          {t('keuangan.cashflowSubtitle')}
        </p>
      </div>
      <div className="p-4 min-h-[220px]">
        <ResponsiveContainer width="100%" height={220} minWidth={0}>
          <BarChart data={chartData} margin={{ top: 5, right: 10, left: 0, bottom: 0 }}>
            <CartesianGrid strokeDasharray="3 3" stroke="#E2DDD3" vertical={false} />
            <XAxis dataKey="label" tick={CHART_AXIS_STYLE} axisLine={false} tickLine={false} />
            <YAxis
              tick={CHART_AXIS_STYLE}
              axisLine={false}
              tickLine={false}
              tickFormatter={(v) => `${(v / 1_000_000).toFixed(0)}jt`}
              width={42}
            />
            <Tooltip
              contentStyle={CHART_TOOLTIP_STYLE}
              formatter={(value, name) => [
                formatRupiah(Number(value)),
                name === 'masuk' ? t('keuangan.inflow') : t('keuangan.outflow'),
              ]}
            />
            <Legend
              wrapperStyle={{ fontSize: 11, paddingTop: 8 }}
              formatter={(value) => (value === 'masuk' ? t('keuangan.cashIn') : t('keuangan.cashOut'))}
            />
            <Bar dataKey="masuk" fill={DASHBOARD_COLORS.success} radius={[4, 4, 0, 0]} />
            <Bar dataKey="keluar" fill={DASHBOARD_COLORS.warning} radius={[4, 4, 0, 0]} />
          </BarChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
}
