import type { BankKprPembayaranRepository } from "../../../domain/repositories/bankKprPembayaranRepo.js";
import type {
  BayarBankKprPembayaranDTO,
  BankKprPembayaranFilterDTO,
  SetBankKprBsiCmsDilaporkanDTO,
} from "../../../domain/dtos/BankKprPembayaranDTO.js";
import type { BankKprPembayaranEntity } from "../../../domain/entities/BankKprPembayaran.js";
import type { OffsetPaginatedData } from "../../../types/response.js";
import { NotFoundError } from "../../../domain/errors/NotFoundError.js";
import { AppError } from "../../../domain/errors/AppError.js";
import { StatusCodes } from "http-status-codes";
import type { CloudinaryService } from "../../../infrastructure/external/CloudinaryService.js";
import { ActionType } from "@prisma/client";
import type { AuditLogService } from "../../services/AuditLogService.js";

export class GetBankKprPembayaranPaginatedUseCase {
  constructor(private readonly pembayaranRepo: BankKprPembayaranRepository) {}

  async execute(
    page: number,
    limit: number,
    filters?: BankKprPembayaranFilterDTO,
  ): Promise<OffsetPaginatedData<BankKprPembayaranEntity>> {
    return await this.pembayaranRepo.findPaginated(page, limit, filters);
  }
}

export class BayarBankKprPembayaranUseCase {
  constructor(
    private readonly pembayaranRepo: BankKprPembayaranRepository,
    private readonly cloudinary: CloudinaryService,
    private readonly auditLogService?: AuditLogService,
  ) {}

  async execute(
    id: number,
    dibayarOlehId: number,
    fileBuffer: Buffer,
    tanggalPembayaran?: Date,
  ): Promise<BankKprPembayaranEntity> {
    if (!fileBuffer?.length) {
      throw new AppError(StatusCodes.BAD_REQUEST, "Bukti pembayaran wajib diunggah");
    }

    const existing = await this.pembayaranRepo.findById(id);
    if (!existing) {
      throw new NotFoundError("Pembayaran bank KPR tidak ditemukan");
    }

    if (existing.status === "SUDAH_DIBAYAR") {
      throw new AppError(StatusCodes.BAD_REQUEST, "Pembayaran ini sudah diproses.");
    }

    const buktiPembayaran = await this.cloudinary.uploadFile(
      fileBuffer,
      "lokakavling/bank-kpr-pembayaran",
    );

    const payDto: BayarBankKprPembayaranDTO = {
      id,
      dibayarOlehId,
      buktiPembayaran,
    };
    if (tanggalPembayaran) payDto.tanggalPembayaran = tanggalPembayaran;

    const paid = await this.pembayaranRepo.markAsPaid(payDto);
    await this.auditLogService?.record({
      entityName: "BankKprPembayaran",
      entityId: paid.id,
      action: ActionType.UPDATE,
      before: existing,
      after: paid,
      userId: dibayarOlehId,
    });
    return paid;
  }
}

export class SetBankKprBsiCmsDilaporkanUseCase {
  constructor(
    private readonly pembayaranRepo: BankKprPembayaranRepository,
    private readonly auditLogService?: AuditLogService,
  ) {}

  async execute(
    data: SetBankKprBsiCmsDilaporkanDTO,
    actorUserId?: number,
  ): Promise<BankKprPembayaranEntity[]> {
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
      throw new NotFoundError("Sebagian pembayaran bank KPR tidak ditemukan.");
    }

    for (const result of results) {
      const before = beforeList.find((item) => item?.id === result.id) ?? null;
      await this.auditLogService?.record({
        entityName: "BankKprPembayaran",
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

/** Sementara: backfill pembayaran dari penjualan KPR yang sudah punya biaya. */
export class SyncAllBankKprPembayaranUseCase {
  constructor(private readonly pembayaranRepo: BankKprPembayaranRepository) {}

  async execute(): Promise<void> {
    await this.pembayaranRepo.syncAllEligible();
  }
}
