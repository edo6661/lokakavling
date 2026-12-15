import type { ITagihanRepository } from "../../../domain/repositories/ITagihanRepo.js";
import type { IPenjualanRepository } from "../../../domain/repositories/IPenjualanRepo.js";
import type { CloudinaryService } from "../../../infrastructure/external/CloudinaryService.js";
import type { GenerateSprPdfUseCase } from "../penjualan/GenerateSprPdfUseCase.js";
import { NotFoundError } from "../../../domain/errors/NotFoundError.js";
import { collectTagihanFileBuktiUrls } from "../../../utils/tagihanBukti.js";
import { getTodayWibDateOnly } from "../../../utils/wibDate.js";
import { ActionType } from "@prisma/client";
import type { AuditLogService } from "../../services/AuditLogService.js";

export class ApproveBuktiTagihanUseCase {
  constructor(
    private readonly repo: ITagihanRepository,
    private readonly cloudinaryService: CloudinaryService,
    private readonly penjualanRepo: IPenjualanRepository,
    private readonly generateSprPdfUseCase: GenerateSprPdfUseCase,
    private readonly auditLogService?: AuditLogService,
  ) {}

  async execute(id: number, isApproved: boolean, actorUserId?: number) {
    const existing = await this.repo.findById(id);
    if (!existing) throw new NotFoundError("Tagihan tidak ditemukan");

    const isBookingFee = existing.pembayaran.toLowerCase().includes("booking");

    if (!isApproved) {
      const urlsToDelete = collectTagihanFileBuktiUrls(
        existing.fileBukti,
        existing.fileBuktiList,
      );
      for (const url of urlsToDelete) {
        await this.cloudinaryService.deleteImageByUrl(url).catch(console.error);
      }

      const updatedTagihan = await this.repo.update(id, {
        status: "BELUM_BAYAR",
        fileBukti: null,
        fileBuktiList: null,
        tanggalBayar: null,
      });

      if (isBookingFee) {
        await this.penjualanRepo.update(existing.penjualanId, {
          fileBuktiBooking: null,
          status: "BOOKED",
        });
      }

      await this.auditLogService?.record({
        entityName: "Tagihan",
        entityId: existing.noTagihan,
        action: ActionType.UPDATE,
        before: existing,
        after: updatedTagihan,
        userId: actorUserId,
      });

      return updatedTagihan;
    }

    const updatedTagihan = await this.repo.update(id, {
      status: "LUNAS",
      tanggalBayar: getTodayWibDateOnly(),
    });

    if (isBookingFee) {
      await this.penjualanRepo.update(existing.penjualanId, {
        status: "PROSES",
      });

      try {
        const pdfBuffer = await this.generateSprPdfUseCase.execute(
          existing.penjualanId,
        );
        const pdfUrl = await this.cloudinaryService.uploadFile(
          pdfBuffer,
          "lokakavling/spr",
        );
        await this.penjualanRepo.update(existing.penjualanId, {
          fileSpr: pdfUrl,
        });
      } catch (error) {
        console.error("Gagal auto-generate SPR setelah approve:", error);
      }
    }

    await this.auditLogService?.record({
      entityName: "Tagihan",
      entityId: existing.noTagihan,
      action: ActionType.UPDATE,
      before: existing,
      after: updatedTagihan,
      userId: actorUserId,
    });

    return updatedTagihan;
  }
}
