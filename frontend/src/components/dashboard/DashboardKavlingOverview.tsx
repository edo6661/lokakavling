import {
  Cell,
  Legend,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
} from 'recharts';
import {
  CheckCircle2,
  ChevronRight,
  Home,
  Layers,
  Map as MapIcon,
  MapPin,
  PauseCircle,
} from 'lucide-react';
import { useTranslation } from 'react-i18next';
import type { StatusBreakdown } from '../../services/dashboard.service';
import {
  CHART_TOOLTIP_STYLE,
  DASHBOARD_COLORS,
  STATUS_COLORS,
} from './dashboardTheme';

export type KavlingOverviewAction =
  | { type: 'navigate-all' }
  | { type: 'navigate-siteplan' }
  | { type: 'drilldown-status'; status: string; label: string };

interface DashboardKavlingOverviewProps {
  total: number;
  tersedia: number;
  terProses: number;
  terjual: number;
  hold: number;
  kavlingByStatus: StatusBreakdown[];
  onAction: (action: KavlingOverviewAction) => void;
}

function StatTile({
  label,
  value,
  subtitle,
  icon: Icon,
  accent,
  actionHint,
  onClick,
}: {
  label: string;
  value: number;
  subtitle?: string;
  icon: typeof Home;
  accent: 'slate' | 'amber' | 'emerald' | 'blue' | 'neutral';
  actionHint?: string;
  onClick: () => void;
}) {
  const accents = {
    slate: {
      border: 'hover:border-[#C9C2B4]',
      iconBg: 'bg-[#E6EFEA]',
      icon: 'text-[#14332D]',
      value: 'text-[#16221F]',
      label: 'text-[#52605C]',
      hint: 'text-[#6E7B77]',
    },
    emerald: {
      border: 'hover:border-[#B8DFCA]',
      iconBg: 'bg-[#E8F5EE]',
      icon: 'text-[#1B6B4F]',
      value: 'text-[#1B6B4F]',
      label: 'text-[#52605C]',
      hint: 'text-[#1B6B4F]',
    },
    amber: {
      border: 'hover:border-[#F3D4A8]',
      iconBg: 'bg-[#FEF4E6]',
      icon: 'text-[#9E5810]',
      value: 'text-[#9E5810]',
      label: 'text-[#52605C]',
      hint: 'text-[#9E5810]',
    },
    blue: {
      border: 'hover:border-[#BDD6EA]',
      iconBg: 'bg-[#EAF2F8]',
      icon: 'text-[#23537D]',
      value: 'text-[#23537D]',
      label: 'text-[#52605C]',
      hint: 'text-[#23537D]',
    },
    neutral: {
      border: 'hover:border-[#C9C2B4]',
      iconBg: 'bg-[#EFECE5]',
      icon: 'text-[#4E5753]',
      value: 'text-[#4E5753]',
      label: 'text-[#52605C]',
      hint: 'text-[#6E7B77]',
    },
  }[accent];

  return (
    <button
      type="button"
      onClick={onClick}
      className={`w-full text-left bg-white border border-[#E2DDD3] p-4 rounded-[14px] hover:shadow-[0_8px_20px_-10px_rgba(20,51,45,0.14)] transition-all duration-200 flex flex-col justify-between group cursor-pointer ${accents.border}`}
    >
      <div className="flex justify-between items-start mb-2.5">
        <div className={`p-2 rounded-[10px] ${accents.iconBg} group-hover:scale-105 transition-transform`}>
          <Icon size={17} className={accents.icon} aria-hidden="true" />
        </div>
        <ChevronRight
          size={15}
          aria-hidden="true"
          className={`${accents.hint} opacity-0 group-hover:opacity-100 group-hover:translate-x-0.5 transition-all`}
        />
      </div>
      <div>
        <p className={`text-2xl font-extrabold tabular-nums tracking-tight ${accents.value}`}>{value}</p>
        <p className={`text-[11px] font-bold uppercase tracking-wider mt-0.5 ${accents.label}`}>{label}</p>
        {subtitle && (
          <p className="text-[11px] text-[#6E7B77] mt-0.5 font-medium">{subtitle}</p>
        )}
        {actionHint && (
          <p className={`text-[10px] font-semibold mt-1.5 ${accents.hint}`}>
            {actionHint}
          </p>
        )}
      </div>
    </button>
  );
}

function PercentPill({
  label,
  value,
  colorClass,
  onClick,
}: {
  label: string;
  value: number;
  colorClass: string;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="rounded-[10px] bg-[#F6F4EF] border border-[#E2DDD3] px-3 py-2 text-center hover:bg-white hover:border-[#C9C2B4] transition-all cursor-pointer"
    >
      <p className="text-[10px] font-bold text-[#52605C] uppercase tracking-wider truncate">
        {label}
      </p>
      <p className={`text-sm font-extrabold tabular-nums mt-0.5 ${colorClass}`}>{value}%</p>
    </button>
  );
}

export default function DashboardKavlingOverview({
  total,
  tersedia,
  terProses,
  terjual,
  hold,
  kavlingByStatus,
  onAction,
}: DashboardKavlingOverviewProps) {
  const { t } = useTranslation(['dashboard', 'enums']);

  const chartData = kavlingByStatus
    .filter((item) => item.count > 0)
    .map((item) => ({
      ...item,
      displayLabel: t(`enums:kavlingStatus.${item.status}`, { defaultValue: item.label }),
    }));

  const tersediaPct = total > 0 ? Math.round((tersedia / total) * 100) : 0;
  const prosesPct = total > 0 ? Math.round((terProses / total) * 100) : 0;
  const terjualPct = total > 0 ? Math.round((terjual / total) * 100) : 0;
  const holdPct = total > 0 ? Math.round((hold / total) * 100) : 0;

  const openStatus = (status: string, label: string) => {
    onAction({ type: 'drilldown-status', status, label });
  };

  return (
    <div className="bg-white rounded-[14px] border border-[#E2DDD3] overflow-hidden">
      <div className="px-5 py-4 border-b border-[#E2DDD3] flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 bg-[#F6F4EF]/60">
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 bg-[#E6EFEA] text-[#14332D] rounded-[10px] flex items-center justify-center shrink-0">
            <MapPin size={17} strokeWidth={2.2} aria-hidden="true" />
          </div>
          <div>
            <h3 className="font-bold text-[#16221F] text-sm tracking-tight">
              {t('dashboard:kavlingOverview.title')}
            </h3>
            <p className="text-xs text-[#52605C] font-medium">
              {t('dashboard:kavlingOverview.subtitle')}
            </p>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2 self-start sm:self-auto">
          <button
            type="button"
            onClick={() => onAction({ type: 'navigate-siteplan' })}
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#14332D] px-3 py-1.5 rounded-[10px] bg-[#E6EFEA] hover:bg-[#d7e6de] transition-colors cursor-pointer"
          >
            <MapIcon size={14} aria-hidden="true" />
            {t('dashboard:kavlingOverview.sitePlanBtn')}
          </button>
          <button
            type="button"
            onClick={() => onAction({ type: 'navigate-all' })}
            className="inline-flex items-center gap-1 text-xs font-semibold text-white px-3 py-1.5 rounded-[10px] bg-[#14332D] hover:bg-[#1D473F] transition-colors cursor-pointer"
          >
            {t('dashboard:kavlingOverview.manageBtn')}
            <ChevronRight size={14} aria-hidden="true" />
          </button>
        </div>
      </div>

      <div className="p-5 grid grid-cols-1 xl:grid-cols-5 gap-5">
        <div className="xl:col-span-2 grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div className="sm:col-span-2">
            <StatTile
              label={t('dashboard:kavlingOverview.totalPlots')}
              value={total}
              subtitle={t('dashboard:kavlingOverview.totalSubtitle')}
              icon={MapPin}
              accent="slate"
              onClick={() => onAction({ type: 'navigate-all' })}
            />
          </div>
          <StatTile
            label={t('dashboard:kavlingOverview.available')}
            value={tersedia}
            subtitle={t('dashboard:kavlingOverview.availableSubtitle', { pct: tersediaPct })}
            icon={Home}
            accent="emerald"
            actionHint={t('dashboard:kavlingOverview.viewList')}
            onClick={() => openStatus('AVAILABLE', t('dashboard:kavlingOverview.available'))}
          />
          <StatTile
            label={t('dashboard:kavlingOverview.booking')}
            value={terProses}
            subtitle={t('dashboard:kavlingOverview.bookingSubtitle', { pct: prosesPct })}
            icon={Layers}
            accent="amber"
            actionHint={t('dashboard:kavlingOverview.viewList')}
            onClick={() => openStatus('BOOKING', t('dashboard:kavlingOverview.booking'))}
          />
          <StatTile
            label={t('dashboard:kavlingOverview.sold')}
            value={terjual}
            subtitle={t('dashboard:kavlingOverview.soldSubtitle', { pct: terjualPct })}
            icon={CheckCircle2}
            accent="blue"
            actionHint={t('dashboard:kavlingOverview.viewList')}
            onClick={() => openStatus('TERJUAL', t('dashboard:kavlingOverview.sold'))}
          />
          <StatTile
            label={t('dashboard:kavlingOverview.hold')}
            value={hold}
            subtitle={t('dashboard:kavlingOverview.holdSubtitle', { pct: holdPct })}
            icon={PauseCircle}
            accent="neutral"
            actionHint={t('dashboard:kavlingOverview.viewList')}
            onClick={() => openStatus('HOLD', t('dashboard:kavlingOverview.hold'))}
          />
        </div>

        <div className="xl:col-span-3 flex flex-col justify-between min-h-[280px]">
          <div className="w-full h-[250px] relative">
            {chartData.length > 0 ? (
              <ResponsiveContainer width="100%" height={250} minWidth={200}>
                <PieChart>
                  <Pie
                    data={chartData}
                    dataKey="count"
                    nameKey="displayLabel"
                    cx="50%"
                    cy="48%"
                    innerRadius="52%"
                    outerRadius="76%"
                    paddingAngle={2}
                    className="cursor-pointer outline-none"
                    onClick={(entry) => {
                      const item = (entry as { payload?: StatusBreakdown }).payload ?? entry;
                      const row = item as StatusBreakdown;
                      if (row.status) {
                        openStatus(
                          row.status,
                          t(`enums:kavlingStatus.${row.status}`, { defaultValue: row.label }),
                        );
                      }
                    }}
                  >
                    {chartData.map((entry) => (
                      <Cell
                        key={entry.status}
                        fill={STATUS_COLORS[entry.status] ?? DASHBOARD_COLORS.neutral}
                        stroke="#FFFFFF"
                        strokeWidth={2}
                      />
                    ))}
                  </Pie>
                  <Tooltip
                    contentStyle={CHART_TOOLTIP_STYLE}
                    formatter={(value, name) => [`${value} ${t('dashboard:unitLower')}`, name]}
                  />
                  <Legend
                    iconType="circle"
                    iconSize={9}
                    wrapperStyle={{ fontSize: 12, paddingTop: 6, cursor: 'pointer' }}
                    formatter={(value) => (
                      <span className="text-xs font-medium text-[#16221F] ml-1 mr-3">
                        {value}
                      </span>
                    )}
                    onClick={(entry) => {
                      const payload = (entry as { payload?: StatusBreakdown }).payload;
                      if (payload?.status) {
                        openStatus(
                          payload.status,
                          t(`enums:kavlingStatus.${payload.status}`, { defaultValue: payload.label }),
                        );
                      }
                    }}
                  />
                </PieChart>
              </ResponsiveContainer>
            ) : (
              <div className="h-full flex items-center justify-center text-[#6E7B77] text-sm font-medium">
                {t('dashboard:kavlingOverview.noData')}
              </div>
            )}
          </div>

          <div className="mt-3 grid grid-cols-2 sm:grid-cols-4 gap-2">
            <PercentPill
              label={t('dashboard:kavlingOverview.available')}
              value={tersediaPct}
              colorClass="text-[#1B6B4F]"
              onClick={() => openStatus('AVAILABLE', t('dashboard:kavlingOverview.available'))}
            />
            <PercentPill
              label={t('dashboard:kavlingOverview.booking')}
              value={prosesPct}
              colorClass="text-[#9E5810]"
              onClick={() => openStatus('BOOKING', t('dashboard:kavlingOverview.booking'))}
            />
            <PercentPill
              label={t('dashboard:kavlingOverview.sold')}
              value={terjualPct}
              colorClass="text-[#23537D]"
              onClick={() => openStatus('TERJUAL', t('dashboard:kavlingOverview.sold'))}
            />
            <PercentPill
              label={t('dashboard:kavlingOverview.hold')}
              value={holdPct}
              colorClass="text-[#4E5753]"
              onClick={() => openStatus('HOLD', t('dashboard:kavlingOverview.hold'))}
            />
          </div>
        </div>
      </div>
    </div>
  );
}
