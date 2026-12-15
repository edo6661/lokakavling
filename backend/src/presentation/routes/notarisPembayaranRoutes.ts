import { Router } from "express";
import {
  authenticate,
  requirePermission,
  requireRole,
} from "../../middlewares/authMiddleware.js";
import { validate } from "../../middlewares/validate.js";
import { upload } from "../../middlewares/upload.js";
import {
  bayarNotarisPembayaranSchema,
  getNotarisPembayaranPaginatedSchema,
  setNotarisBsiCmsDilaporkanSchema,
} from "../../validations/notarisPembayaranSchema.js";
import type { NotarisPembayaranController } from "../controllers/notarisPembayaranController.js";

export const createNotarisPembayaranRoutes = (
  controller: NotarisPembayaranController,
): Router => {
  const router = Router();

  router.use(authenticate);

  router.get(
    "/",
    requirePermission(["TAGIHAN", "NOTARIS"], "read"),
    validate(getNotarisPembayaranPaginatedSchema),
    controller.getPaginated,
  );

  router.post(
    "/sync",
    requireRole(["SUPERADMIN", "FINANCE"]),
    requirePermission("TAGIHAN", "update"),
    controller.syncAll,
  );

  router.patch(
    "/:id/bayar",
    requireRole(["SUPERADMIN", "FINANCE"]),
    requirePermission("TAGIHAN", "update"),
    upload.single("buktiPembayaran"),
    validate(bayarNotarisPembayaranSchema),
    controller.bayar,
  );

  router.patch(
    "/bsi-cms-dilaporkan",
    requireRole(["SUPERADMIN", "FINANCE"]),
    requirePermission("TAGIHAN", "update"),
    validate(setNotarisBsiCmsDilaporkanSchema),
    controller.setBsiCmsDilaporkan,
  );

  return router;
};
