import { useTranslation } from 'react-i18next';
import type { BlokHeatmapItem } from '../../services/dashboard.service';

interface BlokHeatmapTableProps {
  data: BlokHeatmapItem[];
}

export default function BlokHeatmapTable({ data }: BlokHeatmapTableProps) {
  const { t } = useTranslation('laporan');

  if (data.length === 0) {
    return (
      <p className="text-sm text-[#6E7B77] text-center py-8">{t('penjualan.emptyBlok')}</p>
    );
  }

  const sorted = [...data].sort((a, b) => b.soldPercent - a.soldPercent);

  return (
    <div className="overflow-x-auto">
      <table className="w-full text-[13px]">
        <thead>
          <tr className="border-b border-[#E2DDD3]">
            <th className="text-left py-3 px-4 font-bold text-[#52605C] text-[11px] uppercase tracking-wider">
              {t('common.block')}
            </th>
            <th className="text-right py-3 px-4 font-bold text-[#52605C] text-[11px] uppercase tracking-wider">
              {t('common.total')}
            </th>
            <th className="text-right py-3 px-4 font-bold text-[#52605C] text-[11px] uppercase tracking-wider">
              {t('penjualan.sold')}
            </th>
            <th className="text-right py-3 px-4 font-bold text-[#52605C] text-[11px] uppercase tracking-wider">
              {t('penjualan.booking')}
            </th>
            <th className="text-right py-3 px-4 font-bold text-[#52605C] text-[11px] uppercase tracking-wider">
              {t('penjualan.available')}
            </th>
            <th className="text-right py-3 px-4 font-bold text-[#52605C] text-[11px] uppercase tracking-wider">
              {t('penjualan.soldPercent')}
            </th>
          </tr>
        </thead>
        <tbody>
          {sorted.map((row) => (
            <tr key={row.blok} className="border-b border-[#EFECE5] hover:bg-[#EFECE5]/40 transition-colors">
              <td className="py-3 px-4 font-bold text-[#16221F]">{row.blok}</td>
              <td className="py-3 px-4 text-right text-[#52605C] tabular-nums">{row.total}</td>
              <td className="py-3 px-4 text-right text-[#1B6B4F] font-semibold tabular-nums">{row.terjual}</td>
              <td className="py-3 px-4 text-right text-[#9E5810] font-semibold tabular-nums">{row.booking}</td>
              <td className="py-3 px-4 text-right text-[#23537D] font-semibold tabular-nums">{row.available}</td>
              <td className="py-3 px-4 text-right tabular-nums">
                <div className="flex items-center justify-end gap-2">
                  <div className="w-16 h-1.5 bg-[#EFECE5] rounded-full overflow-hidden">
                    <div
                      className="h-full bg-[#14332D] rounded-full"
                      style={{ width: `${Math.min(row.soldPercent, 100)}%` }}
                    />
                  </div>
                  <span className="font-bold text-[#16221F] w-10 text-right">
                    {row.soldPercent.toFixed(0)}%
                  </span>
                </div>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
