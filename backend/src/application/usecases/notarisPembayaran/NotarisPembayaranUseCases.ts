import type { NotarisPembayaranRepository } from "../../../domain/repositories/notarisPembayaranRepo.js";
import type {
  BayarNotarisPembayaranDTO,
  NotarisPembayaranFilterDTO,
  SetNotarisBsiCmsDilaporkanDTO,
} from "../../../domain/dtos/NotarisPembayaranDTO.js";
import type { NotarisPembayaranEntity } from "../../../domain/entities/NotarisPembayaran.js";
import type { OffsetPaginatedData } from "../../../types/response.js";
import { NotFoundError } from "../../../domain/errors/NotFoundError.js";
import { AppError } from "../../../domain/errors/AppError.js";
import { StatusCodes } from "http-status-codes";
import type { CloudinaryService } from "../../../infrastructure/external/CloudinaryService.js";
import { ActionType } from "@prisma/client";
import type { AuditLogService } from "../../services/AuditLogService.js";

export class GetNotarisPembayaranPaginatedUseCase {
  constructor(private readonly pembayaranRepo: NotarisPembayaranRepository) {}

  async execute(
    page: number,
    limit: number,
    filters?: NotarisPembayaranFilterDTO,
  ): Promise<OffsetPaginatedData<NotarisPembayaranEntity>> {
    return await this.pembayaranRepo.findPaginated(page, limit, filters);
  }
}

export class BayarNotarisPembayaranUseCase {
  constructor(
    private readonly pembayaranRepo: NotarisPembayaranRepository,
    private readonly cloudinary: CloudinaryService,
    private readonly auditLogService?: AuditLogService,
  ) {}

  async execute(
    id: number,
    dibayarOlehId: number,
    fileBuffer: Buffer,
    tanggalPembayaran?: Date,
  ): Promise<NotarisPembayaranEntity> {
    if (!fileBuffer?.length) {
      throw new AppError(StatusCodes.BAD_REQUEST, "Bukti pembayaran wajib diunggah");
    }

    const existing = await this.pembayaranRepo.findById(id);
    if (!existing) {
      throw new NotFoundError("Pembayaran notaris tidak ditemukan");
    }

    if (existing.status === "SUDAH_DIBAYAR") {
      throw new AppError(StatusCodes.BAD_REQUEST, "Pembayaran ini sudah diproses.");
    }

    const buktiPembayaran = await this.cloudinary.uploadFile(
      fileBuffer,
      "lokakavling/notaris-pembayaran",
    );

    const payDto: BayarNotarisPembayaranDTO = {
      id,
      dibayarOlehId,
      buktiPembayaran,
    };
    if (tanggalPembayaran) payDto.tanggalPembayaran = tanggalPembayaran;

    const paid = await this.pembayaranRepo.markAsPaid(payDto);
    await this.auditLogService?.record({
      entityName: "NotarisPembayaran",
      entityId: paid.id,
      action: ActionType.UPDATE,
      before: existing,
      after: paid,
      userId: dibayarOlehId,
    });
    return paid;
  }
}

export class SetNotarisBsiCmsDilaporkanUseCase {
  constructor(
    private readonly pembayaranRepo: NotarisPembayaranRepository,
    private readonly auditLogService?: AuditLogService,
  ) {}

  async execute(
    data: SetNotarisBsiCmsDilaporkanDTO,
    actorUserId?: number,
  ): Promise<NotarisPembayaranEntity[]> {
    if (data.ids.length === 0) {
      throw new AppError(StatusCodes.BAD_REQUEST, "Pilih minimal satu pembayaran.");
    }

    const uniqueIds = [...new Set(data.ids)];
    const beforeList = await Promise.all(
      uniqueIds.map((id) => this.pembayaranRepo.findById(id)),
    );
    const results = await this.pembayaranRepo.setBsiCmsDilaporkan({
      ids: uniqueIds,
      dilaporkan: data.dilaporkan,
    });

    if (results.length !== uniqueIds.length) {
      throw new NotFoundError("Sebagian pembayaran notaris tidak ditemukan.");
    }

    for (const result of results) {
      const before = beforeList.find((item) => item?.id === result.id) ?? null;
      await this.auditLogService?.record({
        entityName: "NotarisPembayaran",
        entityId: result.id,
        action: ActionType.UPDATE,
        before,
        after: result,
        userId: actorUserId,
      });
    }

    return results;
  }
}

/** Sementara: backfill pembayaran dari penjualan yang sudah punya biaya notaris/BPHTB. */
export class SyncAllNotarisPembayaranUseCase {
  constructor(private readonly pembayaranRepo: NotarisPembayaranRepository) {}

  async execute(): Promise<void> {
    await this.pembayaranRepo.syncAllEligible();
  }
}
