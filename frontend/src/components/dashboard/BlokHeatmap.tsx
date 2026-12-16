import { MapPin } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import type { BlokHeatmapItem } from '../../services/dashboard.service';
import EmptyState from '../shared/EmptyState';

interface BlokHeatmapProps {
  data: BlokHeatmapItem[];
  onBlokClick?: (blok: string) => void;
}

function getHeatColor(soldPercent: number): { bg: string; text: string; subtext: string; border: string } {
  if (soldPercent >= 80) return { bg: '#14332D', text: 'text-white', subtext: 'text-white/80', border: '#0F2420' };
  if (soldPercent >= 60) return { bg: '#1B6B4F', text: 'text-white', subtext: 'text-white/80', border: '#14523C' };
  if (soldPercent >= 40) return { bg: '#C87D32', text: 'text-white', subtext: 'text-white/85', border: '#AE6A26' };
  if (soldPercent >= 20) return { bg: '#FEF4E6', text: 'text-[#9E5810]', subtext: 'text-[#9E5810]', border: '#F3D4A8' };
  return { bg: '#E8F5EE', text: 'text-[#1B6B4F]', subtext: 'text-[#1B6B4F]', border: '#B8DFCA' };
}

const LEGEND_STEPS = [0, 20, 40, 60, 80];

export default function BlokHeatmap({ data, onBlokClick }: BlokHeatmapProps) {
  const { t } = useTranslation('dashboard');

  if (data.length === 0) {
    return (
      <div className="bg-white rounded-[14px] border border-[#E2DDD3] p-6">
        <EmptyState
          icon={MapPin}
          title={t('charts.blokHeatmapEmpty')}
        />
      </div>
    );
  }

  return (
    <div className="bg-white rounded-[14px] border border-[#E2DDD3] overflow-hidden">
      <div className="px-5 py-4 bg-[#F6F4EF]/60 border-b border-[#E2DDD3]">
        <h3 className="font-bold text-[#16221F] text-sm tracking-tight">
          {t('charts.blokHeatmapTitle')}
        </h3>
        <p className="text-xs text-[#52605C] mt-0.5 font-medium">
          {t('charts.blokHeatmapSubtitle')}
        </p>
        <p className="text-xs text-[#1B6B4F] font-semibold mt-1.5">
          {t('charts.blokHeatmapHint')}
        </p>
      </div>

      <div className="p-5">
        <div className="grid grid-cols-2 sm:grid-cols-4 md:grid-cols-6 lg:grid-cols-8 gap-2.5">
          {data.map((blok) => {
            const heat = getHeatColor(blok.soldPercent);
            return (
              <button
                key={blok.blok}
                type="button"
                onClick={() => onBlokClick?.(blok.blok)}
                className="group rounded-[12px] p-3 text-left transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md cursor-pointer border"
                style={{
                  backgroundColor: heat.bg,
                  borderColor: heat.border,
                }}
                title={t('charts.blokTooltip', {
                  blok: blok.blok,
                  terjual: blok.terjual,
                  total: blok.total,
                  pct: blok.soldPercent,
                })}
              >
                <p className={`text-sm font-extrabold leading-none ${heat.text}`}>
                  {blok.blok}
                </p>
                <p className={`text-xs font-bold tabular-nums mt-1.5 ${heat.subtext}`}>
                  {blok.terjual}/{blok.total}
                </p>
                <p className={`text-[11px] font-semibold tabular-nums mt-0.5 ${heat.subtext}`}>
                  {blok.soldPercent}%
                </p>
              </button>
            );
          })}
        </div>
      </div>

      <div className="px-5 py-3 border-t border-[#E2DDD3] flex flex-wrap items-center gap-4 bg-[#F6F4EF]/40">
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-[11px] text-[#52605C] font-bold uppercase tracking-wider">
            {t('charts.soldPctLabel')}
          </span>
          <div className="flex items-center gap-1.5">
            {LEGEND_STEPS.map((pct) => {
              const heat = getHeatColor(pct + 10);
              return (
                <div key={pct} className="flex items-center gap-1">
                  <div
                    className="w-4 h-4 rounded border"
                    style={{ backgroundColor: heat.bg, borderColor: heat.border }}
                  />
                  <span className="text-[11px] text-[#52605C] font-semibold tabular-nums">{pct}%</span>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}
