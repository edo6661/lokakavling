import { useQuery } from "@tanstack/react-query";
import {
  dashboardService,
  type DashboardDrilldownCategory,
  type DashboardQueryParams,
} from "../../services/dashboard.service";
import { useDefaultPerumahanId } from "../useDefaultPerumahanId";

export const DASHBOARD_KEYS = {
  summary: (params: DashboardQueryParams, perumahanId?: number) =>
    ["dashboard-summary", perumahanId ?? null, params] as const,
  drilldown: (
    category: DashboardDrilldownCategory,
    filter?: string,
    blok?: string,
    perumahanId?: number,
  ) => ["dashboard-drilldown", perumahanId ?? null, category, filter, blok] as const,
  penjualanPeriode: (dateFrom: string, dateTo: string, perumahanId?: number) =>
    ["dashboard-penjualan-periode", perumahanId ?? null, dateFrom, dateTo] as const,
};

export const useGetDashboardSummary = (params: DashboardQueryParams = {}) => {
  const { perumahanId } = useDefaultPerumahanId();
  return useQuery({
    queryKey: DASHBOARD_KEYS.summary(params, perumahanId),
    queryFn: () => dashboardService.getSummary(params),
  });
};

export const useGetDashboardDrilldown = (
  category: DashboardDrilldownCategory | null,
  filter?: string,
  blok?: string,
  enabled = true,
) => {
  const { perumahanId } = useDefaultPerumahanId();
  return useQuery({
    queryKey: DASHBOARD_KEYS.drilldown(category!, filter, blok, perumahanId),
    queryFn: () => dashboardService.getDrilldown(category!, filter, blok),
    enabled: enabled && category !== null,
  });
};

export const useGetPenjualanPeriodeSummary = (
  dateFrom: string,
  dateTo: string,
  enabled = true,
) => {
  const { perumahanId } = useDefaultPerumahanId();
  return useQuery({
    queryKey: DASHBOARD_KEYS.penjualanPeriode(dateFrom, dateTo, perumahanId),
    queryFn: () => dashboardService.getPenjualanPeriodeSummary(dateFrom, dateTo),
    enabled: enabled && Boolean(dateFrom && dateTo && dateFrom <= dateTo),
  });
};
