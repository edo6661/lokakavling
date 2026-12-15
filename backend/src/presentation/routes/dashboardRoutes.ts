import { Router } from "express";
import {
  authenticate,
  requirePermission,
} from "../../middlewares/authMiddleware.js";
import { validate } from "../../middlewares/validate.js";
import {
  getDashboardDrilldownSchema,
  getDashboardSummarySchema,
  getPenjualanPeriodeSchema,
} from "../../validations/dashboardSchema.js";
import type { DashboardController } from "../controllers/dashboardController.js";

export const createDashboardRoutes = (
  controller: DashboardController,
): Router => {
  const router = Router();

  router.use(authenticate);
  router.get(
    "/summary",
    requirePermission(["DASHBOARD", "LAPORAN"], "read"),
    validate(getDashboardSummarySchema),
    controller.getSummary,
  );
  router.get(
    "/drilldown",
    requirePermission(["DASHBOARD", "LAPORAN"], "read"),
    validate(getDashboardDrilldownSchema),
    controller.getDrilldown,
  );
  router.get(
    "/penjualan-periode",
    requirePermission(["DASHBOARD", "LAPORAN"], "read"),
    validate(getPenjualanPeriodeSchema),
    controller.getPenjualanPeriodeSummary,
  );

  return router;
};
