import { Router } from "express";
import {
  authenticate,
  requirePermission,
  requireRole,
} from "../../middlewares/authMiddleware.js";
import { validate } from "../../middlewares/validate.js";
import {
  getBiayaProyekReportSchema,
  getKeuanganReportSchema,
  getMarketingReportSchema,
  getPenjualanReportSchema,
  getProgressProyekReportSchema,
  getPemasukanPenjualanReportSchema,
  getRekapPemasukanReportSchema,
  getRekapPembayaranReportSchema,
} from "../../validations/reportSchema.js";
import type { ReportController } from "../controllers/reportController.js";

export const createReportRoutes = (controller: ReportController): Router => {
  const router = Router();

  router.use(authenticate);

  router.get(
    "/biaya-proyek",
    requirePermission(["LAPORAN", "SPK"], "read"),
    validate(getBiayaProyekReportSchema),
    controller.getBiayaProyek,
  );

  router.get(
    "/progress-proyek",
    requirePermission(["LAPORAN", "PROGRESS_PROYEK"], "read"),
    validate(getProgressProyekReportSchema),
    controller.getProgressProyek,
  );

  router.get(
    "/penjualan",
    requirePermission(["LAPORAN", "PENJUALAN"], "read"),
    validate(getPenjualanReportSchema),
    controller.getPenjualan,
  );

  router.get(
    "/rekap-pembayaran",
    requirePermission(["LAPORAN", "PENJUALAN"], "read"),
    validate(getRekapPembayaranReportSchema),
    controller.getRekapPembayaran,
  );

  router.get(
    "/pemasukan-penjualan",
    requirePermission(["LAPORAN", "PENJUALAN", "TAGIHAN"], "read"),
    validate(getPemasukanPenjualanReportSchema),
    controller.getPemasukanPenjualan,
  );

  router.get(
    "/rekap-pemasukan",
    requirePermission(["LAPORAN", "PENJUALAN", "TAGIHAN"], "read"),
    validate(getRekapPemasukanReportSchema),
    controller.getRekapPemasukan,
  );

  router.get(
    "/keuangan",
    requireRole(["SUPERADMIN", "ADMIN", "FINANCE"]),
    requirePermission(["LAPORAN", "TAGIHAN"], "read"),
    validate(getKeuanganReportSchema),
    controller.getKeuangan,
  );

  router.get(
    "/marketing",
    requirePermission(["LAPORAN", "FEE_AGENT", "PENJUALAN"], "read"),
    validate(getMarketingReportSchema),
    controller.getMarketing,
  );

  router.get(
    "/marketing/export/excel",
    requirePermission(["LAPORAN", "FEE_AGENT", "PENJUALAN"], "read"),
    validate(getMarketingReportSchema),
    controller.exportMarketingExcel,
  );

  router.get(
    "/penjualan/export/excel",
    requirePermission(["LAPORAN", "PENJUALAN"], "read"),
    validate(getPenjualanReportSchema),
    controller.exportPenjualanExcel,
  );

  router.get(
    "/rekap-pembayaran/export/excel",
    requirePermission(["LAPORAN", "PENJUALAN"], "read"),
    validate(getRekapPembayaranReportSchema),
    controller.exportRekapPembayaranExcel,
  );

  router.get(
    "/pemasukan-penjualan/export/excel",
    requirePermission(["LAPORAN", "PENJUALAN", "TAGIHAN"], "read"),
    validate(getPemasukanPenjualanReportSchema),
    controller.exportPemasukanPenjualanExcel,
  );

  router.get(
    "/rekap-pemasukan/export/excel",
    requirePermission(["LAPORAN", "PENJUALAN", "TAGIHAN"], "read"),
    validate(getRekapPemasukanReportSchema),
    controller.exportRekapPemasukanExcel,
  );

  router.get(
    "/keuangan/export/excel",
    requireRole(["SUPERADMIN", "ADMIN", "FINANCE"]),
    requirePermission(["LAPORAN", "TAGIHAN"], "read"),
    validate(getKeuanganReportSchema),
    controller.exportKeuanganExcel,
  );

  router.get(
    "/progress-proyek/export/excel",
    requirePermission(["LAPORAN", "PROGRESS_PROYEK"], "read"),
    validate(getProgressProyekReportSchema),
    controller.exportProgressProyekExcel,
  );

  return router;
};
