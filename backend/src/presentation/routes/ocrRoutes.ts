import { Router } from "express";
import {
  authenticate,
  requirePermission,
  requireRole,
} from "../../middlewares/authMiddleware.js";
import { upload } from "../../middlewares/upload.js";
import { validate } from "../../middlewares/validate.js";
import {
  ocrExtractSchema,
  ocrKasbonBonExtractSchema,
} from "../../validations/ocrSchema.js";
import type { OcrController } from "../controllers/ocrController.js";

export const createOcrRoutes = (controller: OcrController): Router => {
  const router = Router();

  router.use(authenticate);

  router.post(
    "/extract-ktp",
    requireRole(["SUPERADMIN", "ADMIN", "MARKETING", "AGENT", "FINANCE", "MANDOR"]),
    requirePermission(["CUSTOMER", "AGENT", "PENJUALAN", "SPK"], "read"),
    upload.single("foto_ktp"),
    validate(ocrExtractSchema),
    controller.extractKtpData,
  );

  router.post(
    "/extract-kasbon-bon",
    requireRole(["SUPERADMIN", "ADMIN", "MANDOR", "PENGAWAS", "FINANCE"]),
    requirePermission(["SPK", "PROGRESS_PROYEK"], "read"),
    upload.single("foto_bon"),
    validate(ocrKasbonBonExtractSchema),
    controller.extractKasbonBon,
  );

  return router;
};
