import { Router } from "express";
import {
  authenticate,
  requirePermission,
  requireRole,
} from "../../middlewares/authMiddleware.js";
import { validate } from "../../middlewares/validate.js";
import { upload } from "../../middlewares/upload.js";
import {
  deleteTukangSchema,
  getTukangListSchema,
  uploadTukangKtpSchema,
  upsertTukangSchema,
} from "../../validations/tukangSchema.js";
import type { TukangController } from "../controllers/tukangController.js";

export const createTukangRoutes = (controller: TukangController): Router => {
  const router = Router();

  router.use(authenticate);

  router.get(
    "/",
    requirePermission(["SPK", "PROGRESS_PROYEK"], "read"),
    validate(getTukangListSchema),
    controller.getList,
  );

  router.get(
    "/export/excel",
    requirePermission(["SPK", "PROGRESS_PROYEK"], "read"),
    validate(getTukangListSchema),
    controller.exportExcel,
  );

  router.post(
    "/",
    requireRole(["SUPERADMIN", "ADMIN", "MANDOR"]),
    requirePermission(["SPK", "PROGRESS_PROYEK"], "create"),
    validate(upsertTukangSchema),
    controller.upsert,
  );

  router.post(
    "/:nik/upload-ktp",
    requireRole(["SUPERADMIN", "ADMIN", "MANDOR"]),
    requirePermission(["SPK", "PROGRESS_PROYEK"], "update"),
    upload.single("file"),
    validate(uploadTukangKtpSchema),
    controller.uploadKtp,
  );

  router.delete(
    "/:id",
    requireRole(["SUPERADMIN", "ADMIN", "MANDOR"]),
    requirePermission(["SPK", "PROGRESS_PROYEK"], "delete"),
    validate(deleteTukangSchema),
    controller.delete,
  );

  return router;
};
