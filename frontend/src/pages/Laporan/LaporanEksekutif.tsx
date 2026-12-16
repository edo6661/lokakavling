import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import {
  BarChart3,
  Building2,
  FileSignature,
  Home,
  Landmark,
  Layers,
  ShoppingCart,
} from 'lucide-react';
import { useGetDashboardSummary, useGetDashboardDrilldown } from '../../hooks/queries/useDashboard';
import {
  buildPendapatanDrilldownFilter,
  isPendapatanDrilldownFilter,
  type DashboardDrilldownCategory,
} from '../../services/dashboard.service';
import KpiCard from '../../components/dashboard/KpiCard';
import DashboardMonthlyReportCard from '../../components/dashboard/DashboardMonthlyReportCard';
import BookingRateChart from '../../components/dashboard/BookingRateChart';
import DashboardDrilldownModal from '../../components/dashboard/DashboardDrilldownModal';
import { DASHBOARD_COLORS } from '../../components/dashboard/dashboardTheme';
import ReportPageLayout, { ReportSectionLabel } from '../../components/laporan/ReportPageLayout';
import { DashboardSkeleton } from '../../components/shared/Skeleton';
import QueryErrorState from '../../components/shared/QueryErrorState';

type DrilldownState = {
  category: DashboardDrilldownCategory;
  filter?: string;
  title: string;
};

const LaporanEksekutif = () => {
  const { t } = useTranslation('laporan');
  const navigate = useNavigate();
  const [drilldown, setDrilldown] = useState<DrilldownState | null>(null);

  const {
    data: dashboardData,
    isLoading,
    isError,
    error,
    refetch,
  } = useGetDashboardSummary();

  const { data: drilldownItems = [], isLoading: drilldownLoading } =
    useGetDashboardDrilldown(
      drilldown?.category ?? null,
      drilldown?.filter,
      undefined,
      drilldown !== null,
    );

  const openDrilldown = (
    category: DashboardDrilldownCategory,
    filter: string | undefined,
    title: string,
  ) => {
    setDrilldown({ category, filter, title });
  };

  if (isLoading) {
    return (
      <div className="max-w-[1600px] mx-auto">
        <DashboardSkeleton />
      </div>
    );
  }

  if (isError || !dashboardData?.executive) {
    return <QueryErrorState error={error} onRetry={() => refetch()} />;
  }

  const { executive } = dashboardData;
  const { kpi, year } = executive;

  return (
    <ReportPageLayout
      title={t('eksekutif.title')}
      subtitle={t('eksekutif.subtitle', { year })}
      icon={BarChart3}
    >
      <section>
        <ReportSectionLabel>{t('eksekutif.kpiSection')}</ReportSectionLabel>
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-4">
          <KpiCard
            title={t('eksekutif.kpiAvailableTitle')}
            value={t('eksekutif.unitCount', { count: kpi.unitTersedia })}
            subtitle={t('eksekutif.kpiAvailableSub')}
            icon={Home}
            onClick={() => openDrilldown('kavling', 'AVAILABLE', t('eksekutif.kpiAvailableModal'))}
          />
          <KpiCard
            title={t('eksekutif.kpiAkadTitle')}
            value={t('eksekutif.unitCount', { count: kpi.akadBulanIni })}
            subtitle={t('eksekutif.kpiAkadSub')}
            icon={FileSignature}
            onClick={() => openDrilldown('penjualan', 'AKAD_BULAN_INI', t('eksekutif.kpiAkadTitle'))}
          />
          <KpiCard
            title={t('eksekutif.kpiBookedTodayTitle')}
            value={t('eksekutif.unitCount', { count: kpi.unitBookingHariIni })}
            subtitle={t('eksekutif.kpiBookedTodaySub')}
            icon={ShoppingCart}
            onClick={() => openDrilldown('penjualan', 'BOOKED_TODAY', t('eksekutif.kpiBookedTodayTitle'))}
          />
          <KpiCard
            title={t('eksekutif.kpiProsesTodayTitle')}
            value={t('eksekutif.unitCount', { count: kpi.unitProsesHariIni })}
            subtitle={t('eksekutif.kpiProsesTodaySub')}
            icon={Layers}
            onClick={() => openDrilldown('penjualan', 'PROSES_TODAY', t('eksekutif.kpiProsesTodayTitle'))}
          />
          <KpiCard
            title={t('eksekutif.kpiKprTitle')}
            value={t('eksekutif.unitCount', { count: kpi.totalUnitKpr })}
            subtitle={t('eksekutif.kpiAllTimeNonCancel')}
            icon={Landmark}
            onClick={() => openDrilldown('penjualan', 'KPR', t('eksekutif.kpiKprModal'))}
          />
          <KpiCard
            title={t('eksekutif.kpiCashBertahapTitle')}
            value={t('eksekutif.unitCount', { count: kpi.totalUnitCashBertahap })}
            subtitle={t('eksekutif.kpiAllTimeNonCancel')}
            icon={Building2}
            onClick={() => openDrilldown('penjualan', 'CASH_BERTAHAP', t('eksekutif.kpiCashBertahapModal'))}
          />
        </div>
      </section>

      <section>
        <ReportSectionLabel>{t('eksekutif.yearReportSection', { year })}</ReportSectionLabel>
        <div className="space-y-4">
          <DashboardMonthlyReportCard
            title={t('eksekutif.incomeYearTitle', { year })}
            subtitle={t('eksekutif.incomeYearSub')}
            year={year}
            rows={executive.pendapatanTahunIni}
            totalLabel={t('eksekutif.incomeTotalLabel')}
            chartColor={DASHBOARD_COLORS.success}
            onRowClick={(row) =>
              openDrilldown(
                'tagihan',
                buildPendapatanDrilldownFilter(year, row.month),
                `${t('eksekutif.incomeRowTitle')} ${row.monthLabel} ${year}`,
              )
            }
          />
          <DashboardMonthlyReportCard
            title={t('eksekutif.akadYearTitle', { year })}
            subtitle={t('eksekutif.akadYearSub')}
            year={year}
            rows={executive.akadTahunIni}
            showCount
            totalLabel={t('eksekutif.akadTotalLabel')}
            chartColor={DASHBOARD_COLORS.primary}
          />
          <DashboardMonthlyReportCard
            title={t('eksekutif.cashYearTitle', { year })}
            subtitle={t('eksekutif.cashYearSub')}
            year={year}
            rows={executive.penjualanCashTahunIni}
            showCount
            totalLabel={t('eksekutif.cashTotalLabel')}
            chartColor={DASHBOARD_COLORS.warning}
          />
        </div>
      </section>

      <section>
        <ReportSectionLabel>{t('eksekutif.bookingRateSection')}</ReportSectionLabel>
        <BookingRateChart year={year} data={executive.tingkatPemesanan} />
      </section>

      <DashboardDrilldownModal
        isOpen={drilldown !== null}
        onClose={() => setDrilldown(null)}
        title={drilldown?.title ?? t('common.detail')}
        items={drilldownItems}
        isLoading={drilldownLoading}
        mode={isPendapatanDrilldownFilter(drilldown?.filter) ? 'pendapatan' : 'default'}
        onItemClick={() => {
          if (drilldown?.category === 'kavling') {
            navigate('/management/kavling');
          } else {
            navigate('/management/penjualan');
          }
          setDrilldown(null);
        }}
      />
    </ReportPageLayout>
  );
};

export default LaporanEksekutif;
