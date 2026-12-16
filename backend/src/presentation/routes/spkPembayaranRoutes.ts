import { Router, type RequestHandler } from "express";
import {
  authenticate,
  requirePermission,
  requireRole,
} from "../../middlewares/authMiddleware.js";
import { validate } from "../../middlewares/validate.js";
import { upload } from "../../middlewares/upload.js";
import {
  addBuktiSpkPembayaranSchema,
  bayarSpkPembayaranSchema,
  createSpkPembayaranSchema,
  getSpkKasbonDraftSchema,
  getSpkPembayaranBySpkSchema,
  getSpkPembayaranPaginatedSchema,
  removeBuktiSpkPembayaranSchema,
  saveSpkKasbonDraftSchema,
  setBsiCmsDilaporkanSchema,
  submitSpkKasbonDraftSchema,
  approveSpkPembayaranSchema,
  rejectSpkPembayaranSchema,
  updateSpkKasbonSchema,
  updateSpkUpahSchema,
} from "../../validations/spkPembayaranSchema.js";
import type { SpkPembayaranController } from "../controllers/spkPembayaranController.js";

export const createSpkPembayaranRoutes = (
  controller: SpkPembayaranController,
): Router => {
  const router = Router();

  router.use(authenticate);

  router.get(
    "/",
    requirePermission(["TAGIHAN", "SPK"], "read"),
    validate(getSpkPembayaranPaginatedSchema),
    controller.getPaginated,
  );

  router.get(
    "/spk/:spkId",
    requirePermission("SPK", "read"),
    validate(getSpkPembayaranBySpkSchema),
    controller.getBySpk,
  );

  router.get(
    "/spk/:spkId/kasbon-draft",
    requirePermission("SPK", "read"),
    validate(getSpkKasbonDraftSchema),
    controller.getKasbonDraft as unknown as RequestHandler,
  );

  router.put(
    "/spk/:spkId/kasbon-draft",
    requireRole(["SUPERADMIN", "ADMIN", "MANDOR", "PENGAWAS"]),
    requirePermission("SPK", "update"),
    validate(saveSpkKasbonDraftSchema),
    controller.saveKasbonDraft as unknown as RequestHandler,
  );

  router.post(
    "/spk/:spkId/kasbon-draft/submit",
    requireRole(["SUPERADMIN", "ADMIN", "MANDOR", "PENGAWAS"]),
    requirePermission("SPK", "update"),
    validate(submitSpkKasbonDraftSchema),
    controller.submitKasbonDraft as unknown as RequestHandler,
  );

  router.post(
    "/upload-foto-bon",
    requireRole(["SUPERADMIN", "ADMIN", "MANDOR", "PENGAWAS"]),
    requirePermission("SPK", "update"),
    upload.single("foto_bon"),
    controller.uploadFotoBon,
  );

  router.post(
    "/upload-dokumen-pengajuan",
    requireRole(["SUPERADMIN", "ADMIN", "MANDOR", "PENGAWAS"]),
    requirePermission("SPK", "update"),
    upload.single("dokumen_pengajuan"),
    controller.uploadDokumenPengajuan,
  );

  router.post(
    "/spk/:spkId",
    requireRole(["SUPERADMIN", "ADMIN", "MANDOR", "PENGAWAS"]),
    requirePermission("SPK", "update"),
    validate(createSpkPembayaranSchema),
    controller.createRequest as unknown as RequestHandler,
  );

  router.patch(
    "/:id/kasbon",
    requireRole(["SUPERADMIN", "ADMIN", "MANDOR", "PENGAWAS"]),
    requirePermission("SPK", "update"),
    validate(updateSpkKasbonSchema),
    controller.updateKasbon as unknown as RequestHandler,
  );

  router.patch(
    "/:id/upah",
    requireRole(["SUPERADMIN", "ADMIN", "MANDOR", "PENGAWAS"]),
    requirePermission("SPK", "update"),
    validate(updateSpkUpahSchema),
    controller.updateUpah as unknown as RequestHandler,
  );

  router.delete(
    "/:id",
    requireRole(["SUPERADMIN", "ADMIN"]),
    requirePermission("SPK", "delete"),
    controller.deletePengurangan,
  );

  router.patch(
    "/:id/approve",
    requireRole(["SUPERADMIN", "ADMIN", "PENGAWAS"]),
    requirePermission("SPK", "update"),
    validate(approveSpkPembayaranSchema),
    controller.approve as unknown as RequestHandler,
  );

  router.patch(
    "/:id/reject",
    requireRole(["SUPERADMIN", "ADMIN", "PENGAWAS"]),
    requirePermission("SPK", "update"),
    validate(rejectSpkPembayaranSchema),
    controller.reject as unknown as RequestHandler,
  );

  router.patch(
    "/:id/bayar",
    requireRole(["SUPERADMIN", "FINANCE"]),
    requirePermission("TAGIHAN", "update"),
    upload.array("buktiPembayaran", 10),
    validate(bayarSpkPembayaranSchema),
    controller.bayar,
  );

  router.patch(
    "/:id/bukti",
    requireRole(["SUPERADMIN", "FINANCE"]),
    requirePermission("TAGIHAN", "update"),
    upload.array("buktiPembayaran", 10),
    validate(addBuktiSpkPembayaranSchema),
    controller.addBukti as unknown as RequestHandler,
  );

  router.delete(
    "/:id/bukti",
    requireRole(["SUPERADMIN", "FINANCE"]),
    requirePermission("TAGIHAN", "update"),
    validate(removeBuktiSpkPembayaranSchema),
    controller.removeBukti as unknown as RequestHandler,
  );

  router.patch(
    "/bsi-cms-dilaporkan",
    requireRole(["SUPERADMIN", "FINANCE"]),
    requirePermission("TAGIHAN", "update"),
    validate(setBsiCmsDilaporkanSchema),
    controller.setBsiCmsDilaporkan,
  );

  return router;
};
