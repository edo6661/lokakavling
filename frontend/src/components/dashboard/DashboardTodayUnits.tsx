import type { LucideIcon } from 'lucide-react';
import { ArrowUpRight, Layers, ShoppingCart } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import type { TodayUnitItem } from '../../services/dashboard.service';
import { formatCurrencyIdr, formatDateLocale } from '../../utils/i18nFormatters';

interface TodayUnitsListProps {
  title: string;
  subtitle: string;
  items: TodayUnitItem[];
  emptyMessage: string;
  badgeClass: string;
  icon: LucideIcon;
  onItemClick?: (item: TodayUnitItem) => void;
  onViewAll?: () => void;
}

function TodayUnitsList({
  title,
  subtitle,
  items,
  emptyMessage,
  badgeClass,
  icon: Icon,
  onItemClick,
  onViewAll,
}: TodayUnitsListProps) {
  const { t } = useTranslation('dashboard');

  return (
    <div className="bg-white rounded-[14px] border border-[#E2DDD3] overflow-hidden flex flex-col h-full">
      <div className="px-5 py-4 border-b border-[#E2DDD3] bg-[#F6F4EF]/60 flex items-start justify-between gap-3">
        <div className="flex items-start gap-3 min-w-0">
          <div className={`w-9 h-9 rounded-[10px] flex items-center justify-center shrink-0 ${badgeClass}`}>
            <Icon size={17} strokeWidth={2.2} aria-hidden="true" />
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <h3 className="font-bold text-[#16221F] text-sm tracking-tight">{title}</h3>
              <span
                className={`inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-bold tabular-nums ${badgeClass}`}
              >
                {items.length} {t('unitLower')}
              </span>
            </div>
            <p className="text-xs text-[#52605C] mt-0.5 font-medium">{subtitle}</p>
          </div>
        </div>
        {onViewAll && items.length > 0 && (
          <button
            type="button"
            onClick={onViewAll}
            className="shrink-0 flex items-center gap-1 text-xs font-semibold text-[#14332D] px-2.5 py-1.5 bg-[#E6EFEA] rounded-[10px] hover:bg-[#d7e6de] transition-colors cursor-pointer"
          >
            {t('todayUnits.viewAll')} <ArrowUpRight size={13} aria-hidden="true" />
          </button>
        )}
      </div>

      <div className="flex-1 p-3 sm:p-4">
        {items.length > 0 ? (
          <div className="space-y-2 max-h-[320px] overflow-y-auto pr-1">
            {items.map((item, idx) => (
              <button
                key={item.id}
                type="button"
                onClick={() => onItemClick?.(item)}
                className="w-full text-left flex items-center gap-3 px-3 py-2.5 rounded-[10px] border border-[#E2DDD3] hover:border-[#14332D]/40 hover:bg-[#F6F4EF]/70 transition-all cursor-pointer group"
              >
                <span className="text-xs font-bold text-[#6E7B77] tabular-nums w-5 text-center shrink-0">
                  {idx + 1}
                </span>
                <div className="flex-1 min-w-0">
                  <p className="font-semibold text-[#16221F] text-sm truncate">{item.customer}</p>
                  <p className="text-xs text-[#52605C] truncate mt-0.5">
                    {item.kavling}
                    {item.caraPembayaran ? ` · ${item.caraPembayaran}` : ''}
                  </p>
                </div>
                <div className="text-right shrink-0">
                  <p className="text-xs font-bold text-[#16221F] tabular-nums whitespace-nowrap">
                    {formatCurrencyIdr(item.amount)}
                  </p>
                  <p className="text-[11px] text-[#6E7B77] font-medium mt-0.5 tabular-nums">{item.waktu}</p>
                </div>
              </button>
            ))}
          </div>
        ) : (
          <div className="py-10 flex flex-col items-center justify-center text-center">
            <div className={`w-11 h-11 rounded-[12px] flex items-center justify-center mb-3 ${badgeClass}`}>
              <Icon size={20} strokeWidth={2} aria-hidden="true" />
            </div>
            <p className="text-[#52605C] text-sm font-medium">{emptyMessage}</p>
          </div>
        )}
      </div>
    </div>
  );
}

interface DashboardTodayUnitsProps {
  todayDate: string;
  bookingHariIni: TodayUnitItem[];
  prosesHariIni: TodayUnitItem[];
  onItemClick?: (item: TodayUnitItem) => void;
  onViewAllBooking?: () => void;
  onViewAllProses?: () => void;
}

export default function DashboardTodayUnits({
  todayDate,
  bookingHariIni,
  prosesHariIni,
  onItemClick,
  onViewAllBooking,
  onViewAllProses,
}: DashboardTodayUnitsProps) {
  const { t, i18n } = useTranslation('dashboard');
  const lang = i18n.language?.startsWith('en') ? 'en' : 'id';
  const todayLabel = formatDateLocale(
    todayDate,
    { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' },
    lang,
  );

  return (
    <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
      <TodayUnitsList
        title={t('todayUnits.bookedTitle')}
        subtitle={t('todayUnits.asOf', { date: todayLabel })}
        items={bookingHariIni}
        emptyMessage={t('todayUnits.bookedEmpty')}
        badgeClass="bg-[#FEF4E6] text-[#9E5810]"
        icon={ShoppingCart}
        onItemClick={onItemClick}
        onViewAll={onViewAllBooking}
      />
      <TodayUnitsList
        title={t('todayUnits.prosesTitle')}
        subtitle={t('todayUnits.asOf', { date: todayLabel })}
        items={prosesHariIni}
        emptyMessage={t('todayUnits.prosesEmpty')}
        badgeClass="bg-[#EAF2F8] text-[#23537D]"
        icon={Layers}
        onItemClick={onItemClick}
        onViewAll={onViewAllProses}
      />
    </div>
  );
}
