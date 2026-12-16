import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Building2,
  Clock,
  FileSignature,
  Home,
  Landmark,
  Layers,
  ShoppingCart,
} from 'lucide-react';
import { useTranslation } from 'react-i18next';
import {
  useGetDashboardSummary,
  useGetDashboardDrilldown,
  useGetPenjualanPeriodeSummary,
} from '../hooks/queries/useDashboard';
import {
  buildPendapatanDrilldownFilter,
  buildAkadDrilldownFilter,
  buildPenjualanPeriodeDrilldownFilter,
  isPendapatanDrilldownFilter,
  isPenjualanPeriodDrilldownFilter,
  parsePenjualanBulanDrilldownFilter,
  parsePenjualanPeriodeDrilldownFilter,
  type DashboardDrilldownCategory,
  type DrilldownItem,
  type PenjualanBulanCaraPembayaran,
} from '../services/dashboard.service';
import { buildManajemenTransaksiSearchPath, MANAJEMEN_TRANSAKSI_PATH } from '../utils/customerNavigation';
import {
  formatPenjualanPeriodeTitle,
  getCurrentMonthDateRange,
  monthRangeFromYearMonth,
} from '../utils/penjualanPeriode';
import { formatDateLocale } from '../utils/i18nFormatters';
import { WIB_TIME_ZONE, getTodayWibString } from '../utils/wibDate';
import { useAuth } from '../context/AuthContext';
import { DashboardSkeleton } from '../components/shared/Skeleton';
import QueryErrorState from '../components/shared/QueryErrorState';
import KpiCard from '../components/dashboard/KpiCard';
import DashboardMonthlyReportCard from '../components/dashboard/DashboardMonthlyReportCard';
import DashboardTodayUnits from '../components/dashboard/DashboardTodayUnits';
import DashboardDrilldownModal from '../components/dashboard/DashboardDrilldownModal';
import DashboardKavlingOverview, {
  type KavlingOverviewAction,
} from '../components/dashboard/DashboardKavlingOverview';
import DashboardMonthlySalesSection from '../components/dashboard/DashboardMonthlySalesSection';
import { RevenueTrendChart, SalesTrendChart } from '../components/dashboard/DashboardCharts';
import BlokHeatmap from '../components/dashboard/BlokHeatmap';
import { DASHBOARD_COLORS } from '../components/dashboard/dashboardTheme';

function parsePenjualanSalesDrilldownFilter(filter?: string): {
  dateFrom: string;
  dateTo: string;
  caraPembayaran: PenjualanBulanCaraPembayaran;
} | null {
  const periode = parsePenjualanPeriodeDrilldownFilter(filter);
  if (periode) return periode;

  const bulan = parsePenjualanBulanDrilldownFilter(filter);
  if (!bulan) return null;

  const range = monthRangeFromYearMonth(bulan.year, bulan.month);
  return {
    dateFrom: range.from,
    dateTo: range.to,
    caraPembayaran: bulan.caraPembayaran,
  };
}

const SectionLabel = ({ children }: { children: React.ReactNode }) => (
  <div className="flex items-center gap-3 mb-4">
    <h2 className="text-xs font-bold text-[#52605C] uppercase tracking-[0.14em] shrink-0">
      {children}
    </h2>
    <div className="flex-1 h-px bg-[#E2DDD3]" />
  </div>
);

type DrilldownState = {
  category: DashboardDrilldownCategory;
  filter?: string;
  blok?: string;
  title: string;
  navigateByCustomer?: boolean;
};

const Dashboard = () => {
  const { t, i18n } = useTranslation('dashboard');
  const lang = i18n.language?.startsWith('en') ? 'en' : 'id';
  const navigate = useNavigate();
  const { user, selectedPerumahan } = useAuth();
  const [drilldown, setDrilldown] = useState<DrilldownState | null>(null);
  const initialSalesRange = getCurrentMonthDateRange();
  const [salesDateFrom, setSalesDateFrom] = useState(initialSalesRange.from);
  const [salesDateTo, setSalesDateTo] = useState(initialSalesRange.to);

  const { data: dashboardData, isLoading, isError, refetch } = useGetDashboardSummary();

  const { data: penjualanPeriodeSummary, isLoading: penjualanPeriodeLoading } =
    useGetPenjualanPeriodeSummary(salesDateFrom, salesDateTo, !isLoading && !isError);

  const { data: drilldownItems = [], isLoading: drilldownLoading } =
    useGetDashboardDrilldown(
      drilldown?.category ?? null,
      drilldown?.filter,
      drilldown?.blok,
      drilldown !== null,
    );

  const openDrilldown = (
    category: DashboardDrilldownCategory,
    filter: string | undefined,
    title: string,
    options?: { blok?: string; navigateByCustomer?: boolean },
  ) => {
    setDrilldown({
      category,
      filter,
      title,
      blok: options?.blok,
      navigateByCustomer: options?.navigateByCustomer,
    });
  };

  const closeDrilldown = () => setDrilldown(null);

  const navigateToPenjualan = (search?: string) => {
    closeDrilldown();
    navigate(
      search
        ? `/management/penjualan?search=${encodeURIComponent(search)}`
        : '/management/penjualan',
    );
  };

  const navigateToKavling = (status?: string, view?: string) => {
    closeDrilldown();
    const params = new URLSearchParams();
    if (status) params.set('status', status);
    if (view) params.set('view', view);
    const qs = params.toString();
    navigate(qs ? `/management/kavling?${qs}` : '/management/kavling');
  };

  const handleKavlingAction = (action: KavlingOverviewAction) => {
    if (action.type === 'navigate-all') {
      navigate('/management/kavling');
      return;
    }
    if (action.type === 'navigate-siteplan') {
      navigateToKavling(undefined, 'siteplan');
      return;
    }
    openDrilldown('kavling', action.status, t('drilldown.kavlingPrefix', { label: action.label }));
  };

  if (isError) {
    return (
      <div className="max-w-[1600px] mx-auto py-8">
        <QueryErrorState onRetry={() => refetch()} />
      </div>
    );
  }

  if (isLoading || !dashboardData?.executive) {
    return (
      <div className="max-w-[1600px] mx-auto py-2">
        <DashboardSkeleton />
      </div>
    );
  }

  const {
    executive,
    stats,
    kavlingByStatus,
    revenueTrend,
    salesTrend,
    blokHeatmap,
    filters,
  } = dashboardData;
  const { kpi, year } = executive;

  const handleMonthlySalesCaraClick = (
    cara: PenjualanBulanCaraPembayaran,
    title: string,
  ) => {
    openDrilldown(
      'penjualan',
      buildPenjualanPeriodeDrilldownFilter(salesDateFrom, salesDateTo, cara),
      title,
      { navigateByCustomer: true },
    );
  };

  const penjualanSalesDrilldown = parsePenjualanSalesDrilldownFilter(drilldown?.filter);

  const handlePenjualanPeriodeCaraChange = (cara: PenjualanBulanCaraPembayaran) => {
    if (!penjualanSalesDrilldown || !drilldown) return;
    setDrilldown({
      ...drilldown,
      filter: buildPenjualanPeriodeDrilldownFilter(
        penjualanSalesDrilldown.dateFrom,
        penjualanSalesDrilldown.dateTo,
        cara,
      ),
      title: formatPenjualanPeriodeTitle(
        penjualanSalesDrilldown.dateFrom,
        penjualanSalesDrilldown.dateTo,
      ),
    });
  };

  const handleSalesDateFromChange = (value: string) => {
    setSalesDateFrom(value);
    if (value && salesDateTo && value > salesDateTo) {
      setSalesDateTo(value);
    }
  };

  const handleSalesDateToChange = (value: string) => {
    setSalesDateTo(value);
    if (value && salesDateFrom && value < salesDateFrom) {
      setSalesDateFrom(value);
    }
  };

  const getKavlingCount = (status: string) =>
    kavlingByStatus.find((item) => item.status === status)?.count ?? 0;

  const kavlingOverview = {
    total: stats.totalKavling,
    tersedia: getKavlingCount('AVAILABLE'),
    terProses: getKavlingCount('BOOKING'),
    terjual: getKavlingCount('TERJUAL'),
    hold: getKavlingCount('HOLD'),
  };

  const getGreeting = () => {
    const hour = Number(
      new Intl.DateTimeFormat('en-US', {
        timeZone: WIB_TIME_ZONE,
        hour: 'numeric',
        hour12: false,
      }).format(new Date()),
    );
    if (hour < 12) return t('greeting.morning');
    if (hour < 17) return t('greeting.afternoon');
    return t('greeting.evening');
  };

  const activeTodayDate = executive.todayDate ?? getTodayWibString();
  const formattedTodayDate = formatDateLocale(
    activeTodayDate,
    { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' },
    lang,
  );
  const unitSuffix = t('unitSuffix');

  return (
    <div className="max-w-[1600px] mx-auto space-y-8">
      {/* Header */}
      <header className="bg-white rounded-[14px] border border-[#E2DDD3] px-6 py-5 flex flex-col lg:flex-row justify-between items-start lg:items-center gap-4">
        <div>
          <p className="text-xs font-bold text-[#C87D32] uppercase tracking-[0.14em] mb-1">
            {getGreeting()}
            {selectedPerumahan?.nama ? ` · ${selectedPerumahan.nama}` : ''}
          </p>
          <h1 className="font-heading text-2xl sm:text-3xl font-bold text-[#16221F] tracking-tight leading-tight">
            {user?.username ?? t('defaultUser')}
          </h1>
          <p className="text-sm text-[#52605C] mt-1 font-medium">
            {t('subtitle', { year })}
          </p>
        </div>

        <div className="inline-flex items-center gap-2 px-4 py-2 bg-[#F6F4EF] rounded-[10px] text-xs text-[#52605C] border border-[#E2DDD3] shrink-0">
          <Clock size={14} className="text-[#14332D]" aria-hidden="true" />
          <span className="font-semibold tabular-nums">{formattedTodayDate}</span>
        </div>
      </header>

      {/* KPI Cards */}
      <section>
        <SectionLabel>{t('sections.summary')}</SectionLabel>
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-4">
          <KpiCard
            title={t('cards.availableUnits')}
            value={`${kpi.unitTersedia} ${unitSuffix}`}
            icon={Home}
            onClick={() => openDrilldown('kavling', 'AVAILABLE', t('kavlingOverview.available'))}
          />
          <KpiCard
            title={t('cards.akadThisMonth')}
            value={`${kpi.akadBulanIni} ${unitSuffix}`}
            subtitle={t('cards.akadSubtitle')}
            icon={FileSignature}
            onClick={() =>
              openDrilldown('penjualan', 'AKAD_BULAN_INI', t('cards.akadThisMonth'))
            }
          />
          <KpiCard
            title={t('cards.bookedToday')}
            value={`${kpi.unitBookingHariIni} ${unitSuffix}`}
            icon={ShoppingCart}
            onClick={() =>
              openDrilldown('penjualan', 'BOOKED_TODAY', t('drilldown.bookedTodayTitle'))
            }
          />
          <KpiCard
            title={t('cards.prosesToday')}
            value={`${kpi.unitProsesHariIni} ${unitSuffix}`}
            subtitle={t('cards.prosesTodaySubtitle')}
            icon={Layers}
            onClick={() =>
              openDrilldown('penjualan', 'PROSES_TODAY', t('drilldown.prosesTodayTitle'))
            }
          />
          <KpiCard
            title={t('cards.totalKpr')}
            value={`${kpi.totalUnitKpr} ${unitSuffix}`}
            icon={Landmark}
            onClick={() => openDrilldown('penjualan', 'KPR', t('drilldown.kprTitle'))}
          />
          <KpiCard
            title={t('cards.totalCashBertahap')}
            value={`${kpi.totalUnitCashBertahap} ${unitSuffix}`}
            icon={Building2}
            onClick={() =>
              openDrilldown('penjualan', 'CASH_BERTAHAP', t('drilldown.cashBertahapTitle'))
            }
          />
        </div>
      </section>

      {/* Penjualan Bulanan */}
      <section>
        <SectionLabel>{t('sections.monthlySales')}</SectionLabel>
        <DashboardMonthlySalesSection
          dateFrom={salesDateFrom}
          dateTo={salesDateTo}
          onDateFromChange={handleSalesDateFromChange}
          onDateToChange={handleSalesDateToChange}
          summary={penjualanPeriodeSummary}
          isLoadingCounts={penjualanPeriodeLoading}
          onCaraClick={handleMonthlySalesCaraClick}
        />
      </section>

      {/* Kavling */}
      <section>
        <SectionLabel>{t('sections.kavling')}</SectionLabel>
        <DashboardKavlingOverview
          total={kavlingOverview.total}
          tersedia={kavlingOverview.tersedia}
          terProses={kavlingOverview.terProses}
          terjual={kavlingOverview.terjual}
          hold={kavlingOverview.hold}
          kavlingByStatus={kavlingByStatus}
          onAction={handleKavlingAction}
        />
      </section>

      {/* Tren & Kepadatan Blok */}
      <section>
        <SectionLabel>{t('sections.trendsAndBlocks')}</SectionLabel>
        <div className="space-y-4">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            <RevenueTrendChart
              data={revenueTrend ?? []}
              trendMonths={filters?.trendMonths ?? 6}
            />
            <SalesTrendChart
              data={salesTrend ?? []}
              trendMonths={filters?.trendMonths ?? 6}
            />
          </div>
          <BlokHeatmap
            data={blokHeatmap ?? []}
            onBlokClick={(blok) =>
              openDrilldown('kavling', undefined, `${t('drilldown.colKavling')} ${blok}`, { blok })
            }
          />
        </div>
      </section>

      {/* Unit Hari Ini */}
      <section>
        <SectionLabel>{t('sections.today')}</SectionLabel>
        <DashboardTodayUnits
          todayDate={activeTodayDate}
          bookingHariIni={executive.bookingHariIni ?? []}
          prosesHariIni={executive.prosesHariIni ?? []}
          onItemClick={(item) => navigateToPenjualan(item.id)}
          onViewAllBooking={() =>
            openDrilldown('penjualan', 'BOOKED_TODAY', t('drilldown.bookedTodayTitle'))
          }
          onViewAllProses={() =>
            openDrilldown('penjualan', 'PROSES_TODAY', t('drilldown.prosesTodayTitle'))
          }
        />
      </section>

      {/* Pendapatan All Time */}
      <section>
        <SectionLabel>{t('sections.revenue')}</SectionLabel>
        <DashboardMonthlyReportCard
          title={t('reports.allTimeRevenueTitle')}
          subtitle={t('reports.allTimeRevenueSubtitle')}
          totalPeriodLabel={t('reports.allTimePeriodLabel')}
          periodColumnLabel={t('reports.periodColumn')}
          rows={executive.pendapatanAllTime ?? []}
          totalLabel={t('reports.totalRevenueLabel')}
          chartColor={DASHBOARD_COLORS.success}
          onRowClick={(row) =>
            openDrilldown(
              'tagihan',
              buildPendapatanDrilldownFilter(row.year ?? year, row.month),
              t('drilldown.revenuePeriodTitle', { period: row.monthLabel }),
            )
          }
        />
      </section>

      {/* Laporan Tahunan */}
      <section>
        <SectionLabel>{t('sections.annualReport', { year })}</SectionLabel>
        <DashboardMonthlyReportCard
          title={t('reports.annualAkadTitle', { year })}
          subtitle={t('reports.annualAkadSubtitle')}
          year={year}
          rows={executive.akadTahunIni}
          showCount
          totalLabel={t('reports.totalAkadLabel')}
          chartColor={DASHBOARD_COLORS.primary}
          onRowClick={(row) =>
            openDrilldown(
              'penjualan',
              buildAkadDrilldownFilter(year, row.month),
              t('drilldown.akadPeriodTitle', { period: row.monthLabel }),
            )
          }
        />
      </section>

      <DashboardDrilldownModal
        isOpen={drilldown !== null}
        onClose={closeDrilldown}
        title={drilldown?.title ?? t('drilldown.defaultTitle')}
        items={drilldownItems}
        isLoading={drilldownLoading}
        mode={isPendapatanDrilldownFilter(drilldown?.filter) ? 'pendapatan' : 'default'}
        entityLabel={
          isPendapatanDrilldownFilter(drilldown?.filter)
            ? t('drilldown.entityPayment')
            : drilldown?.navigateByCustomer
              ? t('drilldown.entityCustomer')
              : drilldown?.category === 'kavling'
                ? t('drilldown.entityUnit')
                : t('drilldown.entityItem')
        }
        emptyMessage={
          isPendapatanDrilldownFilter(drilldown?.filter)
            ? t('drilldown.emptyPayment')
            : isPenjualanPeriodDrilldownFilter(drilldown?.filter)
              ? t('drilldown.emptySalesPeriod')
              : drilldown?.category === 'kavling'
                ? t('drilldown.emptyKavling')
                : t('drilldown.emptyDefault')
        }
        onViewAll={
          drilldown?.category === 'kavling'
            ? () => navigateToKavling(drilldown.filter)
            : drilldown?.category === 'penjualan' && !drilldown.navigateByCustomer
              ? () => navigateToPenjualan()
              : drilldown?.navigateByCustomer
                ? () => {
                    closeDrilldown();
                    navigate(MANAJEMEN_TRANSAKSI_PATH);
                  }
                : undefined
        }
        viewAllLabel={
          drilldown?.category === 'kavling'
            ? t('drilldown.viewAllKavling')
            : drilldown?.navigateByCustomer
              ? t('drilldown.viewAllTransaksi')
              : drilldown?.category === 'penjualan'
                ? t('drilldown.viewAllPenjualan')
                : t('drilldown.viewAllDefault')
        }
        onItemClick={
          isPendapatanDrilldownFilter(drilldown?.filter)
            ? undefined
            : (item: DrilldownItem) => {
                if (drilldown?.navigateByCustomer) {
                  closeDrilldown();
                  navigate(buildManajemenTransaksiSearchPath(item.label));
                  return;
                }
                if (drilldown?.category === 'kavling') {
                  navigateToKavling(drilldown.filter);
                } else {
                  navigateToPenjualan(item.id);
                }
              }
        }
        penjualanBulanCara={penjualanSalesDrilldown?.caraPembayaran}
        onPenjualanBulanCaraChange={
          penjualanSalesDrilldown ? handlePenjualanPeriodeCaraChange : undefined
        }
      />
    </div>
  );
};

export default Dashboard;
