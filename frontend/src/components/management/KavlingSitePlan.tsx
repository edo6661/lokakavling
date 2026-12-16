import { useMemo } from 'react';
import { CheckCircle2, Clock, FileText, Home, Map as MapIcon, PauseCircle, ScrollText } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import type { KavlingData } from '../../services/kavling.service';
import { formatCurrencyIdr } from '../../utils/i18nFormatters';
import EmptyState from '../shared/EmptyState';

interface KavlingSitePlanProps {
  kavlings: KavlingData[];
  isLoading?: boolean;
  onSelectKavling: (kavling: KavlingData) => void;
}

const STATUS_TILE_STYLES: Record<
  string,
  { bg: string; border: string; ink: string; badge: string; dot: string }
> = {
  AVAILABLE: {
    bg: 'bg-[#E8F5EE] hover:bg-[#d9efe3]',
    border: 'border-[#B8DFCA]',
    ink: 'text-[#1B6B4F]',
    badge: 'bg-white/90 text-[#1B6B4F] border-[#B8DFCA]',
    dot: 'bg-[#1B6B4F]',
  },
  BOOKING: {
    bg: 'bg-[#FEF4E6] hover:bg-[#fce8cc]',
    border: 'border-[#F3D4A8]',
    ink: 'text-[#9E5810]',
    badge: 'bg-white/90 text-[#9E5810] border-[#F3D4A8]',
    dot: 'bg-[#9E5810]',
  },
  TERJUAL: {
    bg: 'bg-[#EAF2F8] hover:bg-[#dce9f3]',
    border: 'border-[#BDD6EA]',
    ink: 'text-[#23537D]',
    badge: 'bg-white/90 text-[#23537D] border-[#BDD6EA]',
    dot: 'bg-[#23537D]',
  },
  HOLD: {
    bg: 'bg-[#EFECE5] hover:bg-[#e5e1d7]',
    border: 'border-[#D7D2C7]',
    ink: 'text-[#4E5753]',
    badge: 'bg-white/90 text-[#4E5753] border-[#D7D2C7]',
    dot: 'bg-[#4E5753]',
  },
};

export default function KavlingSitePlan({
  kavlings,
  isLoading = false,
  onSelectKavling,
}: KavlingSitePlanProps) {
  const { t } = useTranslation(['management', 'enums']);

  const groupedByBlok = useMemo(() => {
    const groups = new Map<string, KavlingData[]>();
    for (const k of kavlings) {
      const blokKey = (k.blok || '-').toUpperCase();
      const list = groups.get(blokKey) ?? [];
      list.push(k);
      groups.set(blokKey, list);
    }
    return Array.from(groups.entries())
      .sort(([a], [b]) => a.localeCompare(b, undefined, { numeric: true }))
      .map(([blok, items]) => ({
        blok,
        items: [...items].sort((a, b) =>
          String(a.nomorUnit).localeCompare(String(b.nomorUnit), undefined, { numeric: true }),
        ),
      }));
  }, [kavlings]);

  if (isLoading && kavlings.length === 0) {
    return (
      <div className="grid grid-cols-2 sm:grid-cols-4 md:grid-cols-6 gap-3 p-5 bg-white rounded-[14px] border border-[#E2DDD3]">
        {Array.from({ length: 12 }).map((_, i) => (
          <div key={i} className="h-24 rounded-[12px] bg-[#EFECE5] animate-pulse" />
        ))}
      </div>
    );
  }

  if (kavlings.length === 0) {
    return (
      <div className="bg-white rounded-[14px] border border-[#E2DDD3] p-8">
        <EmptyState
          icon={MapIcon}
          title={t('management:kavling.sitePlan.emptyTitle')}
          description={t('management:kavling.sitePlan.emptyDesc')}
        />
      </div>
    );
  }

  return (
    <div className="bg-white rounded-[14px] border border-[#E2DDD3] overflow-hidden">
      {/* Header & Legend */}
      <div className="px-5 py-4 border-b border-[#E2DDD3] bg-[#F6F4EF]/70 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3">
        <div>
          <h3 className="font-bold text-[#16221F] text-sm tracking-tight">
            {t('management:kavling.sitePlan.title')}
          </h3>
          <p className="text-xs text-[#52605C] mt-0.5 font-medium">
            {t('management:kavling.sitePlan.subtitle')}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          {(
            [
              { key: 'AVAILABLE', icon: Home },
              { key: 'BOOKING', icon: Clock },
              { key: 'TERJUAL', icon: CheckCircle2 },
              { key: 'HOLD', icon: PauseCircle },
            ] as const
          ).map(({ key }) => {
            const style = STATUS_TILE_STYLES[key];
            return (
              <span
                key={key}
                className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#16221F] px-2.5 py-1 rounded-full bg-white border border-[#E2DDD3]"
              >
                <span className={`w-2.5 h-2.5 rounded-full ${style.dot}`} aria-hidden="true" />
                {t(`enums:kavlingStatus.${key}`)}
              </span>
            );
          })}
        </div>
      </div>

      {/* Blueprint Grid per Blok */}
      <div className="p-5 space-y-6 bg-[#F6F4EF]/30">
        {groupedByBlok.map(({ blok, items }) => {
          const availableCount = items.filter((i) => i.status === 'AVAILABLE').length;
          return (
            <section
              key={blok}
              className="bg-white rounded-[14px] border border-[#E2DDD3] p-4 sm:p-5"
            >
              <div className="flex flex-wrap items-center justify-between gap-2 pb-3 mb-4 border-b border-[#EFECE5]">
                <div className="flex items-center gap-2.5">
                  <span className="inline-flex items-center justify-center px-2.5 py-1 rounded-lg bg-[#14332D] text-white font-mono text-xs font-bold">
                    {t('management:kavling.sitePlan.blockPrefix', { blok })}
                  </span>
                  <span className="text-xs font-semibold text-[#52605C] tabular-nums">
                    {t('management:kavling.sitePlan.unitCount', { count: items.length })}
                  </span>
                </div>
                <span className="text-xs font-semibold text-[#1B6B4F] tabular-nums">
                  {t('management:kavling.sitePlan.availableCount', { count: availableCount })}
                </span>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-3">
                {items.map((item) => {
                  const statusKey = item.status?.toUpperCase() || 'AVAILABLE';
                  const style = STATUS_TILE_STYLES[statusKey] ?? STATUS_TILE_STYLES.HOLD;
                  const activeSale = item.penjualan?.[0];
                  const hasPbg = Boolean(item.filePbg);
                  const hasShm = Boolean(item.fileSertifikatTanah);
                  const hasPbb = Boolean(item.fileNopPbb);

                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => onSelectKavling(item)}
                      title={`${item.blok}-${item.nomorUnit} · ${item.namaTipe} · ${t(`enums:kavlingStatus.${statusKey}`, { defaultValue: item.status })}`}
                      className={`group text-left rounded-[12px] border p-3 transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md cursor-pointer flex flex-col justify-between min-h-[112px] ${style.bg} ${style.border}`}
                    >
                      <div className="flex items-start justify-between gap-1.5">
                        <span className={`font-mono text-sm font-extrabold tracking-tight ${style.ink}`}>
                          {item.blok}-{item.nomorUnit}
                        </span>
                        <span className={`px-1.5 py-0.5 rounded-full text-[10px] font-bold border ${style.badge}`}>
                          {t(`enums:kavlingStatus.${statusKey}`, { defaultValue: item.status })}
                        </span>
                      </div>

                      <div className="mt-2 space-y-0.5">
                        <p className="text-xs font-semibold text-[#16221F] truncate">
                          {item.namaTipe}
                        </p>
                        <p className="text-[11px] text-[#52605C] tabular-nums">
                          {item.luasBangunan}/{item.luasTanah} m²
                        </p>
                        <p className="text-xs font-bold text-[#16221F] tabular-nums">
                          {formatCurrencyIdr(item.hargaDasar)}
                        </p>
                      </div>

                      <div className="mt-2 pt-1.5 border-t border-black/5 flex items-center justify-between gap-1">
                        <span className="text-[10px] font-medium text-[#52605C] truncate">
                          {activeSale?.customer?.nama || '—'}
                        </span>
                        <span className="flex items-center gap-0.5 shrink-0 text-[#52605C]">
                          <FileText size={11} className={hasPbg ? 'text-[#1B6B4F]' : 'opacity-30'} aria-hidden="true" />
                          <ScrollText size={11} className={hasShm ? 'text-[#1B6B4F]' : 'opacity-30'} aria-hidden="true" />
                          <MapIcon size={11} className={hasPbb ? 'text-[#1B6B4F]' : 'opacity-30'} aria-hidden="true" />
                        </span>
                      </div>
                    </button>
                  );
                })}
              </div>
            </section>
          );
        })}
      </div>
    </div>
  );
}
