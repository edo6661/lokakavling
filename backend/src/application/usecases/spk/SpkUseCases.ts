import type { ISpkRepository } from "../../../domain/repositories/ISpkRepo.js";
import type { SpkPembayaranRepository } from "../../../domain/repositories/spkPembayaranRepo.js";
import type {
  CreateSpkDTO,
  SpkFilterDTO,
  UpdateSpkDTO,
} from "../../../domain/dtos/SpkDTO.js";
import type { SpkEntity } from "../../../domain/entities/Spk.js";
import type { OffsetPaginatedData } from "../../../types/response.js";
import { NotFoundError } from "../../../domain/errors/NotFoundError.js";
import type { CloudinaryService } from "../../../infrastructure/external/CloudinaryService.js";
import { AppError } from "../../../domain/errors/AppError.js";
import { StatusCodes } from "http-status-codes";
import { ActionType, Role } from "@prisma/client";
import type { NotificationService } from "../../../infrastructure/notifications/NotificationService.js";
import {
  buildSpkApprovalSelesaiNotification,
  buildSpkMenungguApprovalNotification,
} from "../../notifications/spkNotificationHelpers.js";
import type { AuditLogService } from "../../services/AuditLogService.js";

export class CreateSpkUseCase {
  constructor(
    private readonly repo: ISpkRepository,
    private readonly cloudinary: CloudinaryService,
    private readonly notificationService?: NotificationService,
    private readonly auditLogService?: AuditLogService,
  ) {}

  async execute(
    data: CreateSpkDTO,
    fileSpkBuffer?: Buffer,
    fileRabBuffer?: Buffer,
    userId?: number,
  ): Promise<SpkEntity> {
    let fileSpk = data.fileSpk ?? null;
    if (fileSpkBuffer) {
      fileSpk = await this.cloudinary.uploadFile(
        fileSpkBuffer,
        "lokakavling/spk",
      );
    }

    let fileRab = data.fileRab ?? null;
    if (fileRabBuffer) {
      fileRab = await this.cloudinary.uploadFile(
        fileRabBuffer,
        "lokakavling/spk/rab",
      );
    }

    const created = await this.repo.create({
      ...data,
      fileSpk,
      fileRab,
      diajukanOlehId: userId ?? data.diajukanOlehId,
    });

    await this.auditLogService?.record({
      entityName: "Spk",
      entityId: created.noSpk,
      action: ActionType.CREATE,
      before: null,
      after: created,
      userId: userId ?? null,
    });

    if (this.notificationService) {
      try {
        await this.notificationService.notifyRoles(
          [Role.ADMIN, Role.SUPERADMIN],
          buildSpkMenungguApprovalNotification(created),
        );
      } catch (error) {
        console.error("Gagal mengirim notifikasi SPK menunggu approval:", error);
      }
    }

    return created;
  }
}

export class UpdateSpkUseCase {
  constructor(
    private readonly repo: ISpkRepository,
    private readonly cloudinary: CloudinaryService,
    private readonly pembayaranRepo: SpkPembayaranRepository,
  ) {}

  async execute(
    id: number,
    data: UpdateSpkDTO,
    fileSpkBuffer?: Buffer,
    fileRabBuffer?: Buffer,
  ): Promise<SpkEntity> {
    const existing = await this.repo.findById(id);
    if (!existing) throw new NotFoundError("SPK tidak ditemukan");

    let fileSpk = data.fileSpk;
    if (fileSpkBuffer) {
      fileSpk = await this.cloudinary.uploadFile(
        fileSpkBuffer,
        "lokakavling/spk",
      );
    }

    let fileRab = data.fileRab;
    if (fileRabBuffer) {
      fileRab = await this.cloudinary.uploadFile(
        fileRabBuffer,
        "lokakavling/spk/rab",
      );
    }

    const shouldSyncNominals = data.nilaiKontrak !== undefined;

    const updated = await this.repo.update(id, {
      ...data,
      ...(fileSpk !== undefined ? { fileSpk } : {}),
      ...(fileRab !== undefined ? { fileRab } : {}),
    });

    // Recalc sisa + nominal termin pending dari pembayaran aktual.
    if (shouldSyncNominals) {
      await this.pembayaranRepo.syncSpkNominalsForSpk(id);
      const refreshed = await this.repo.findById(id);
      return refreshed ?? updated;
    }

    return updated;
  }
}

export class GetSpkByIdUseCase {
  constructor(private readonly repo: ISpkRepository) {}

  async execute(id: number): Promise<SpkEntity> {
    const result = await this.repo.findById(id);
    if (!result) throw new NotFoundError("SPK tidak ditemukan");
    return result;
  }
}

export class GetSpkPaginatedUseCase {
  constructor(private readonly repo: ISpkRepository) {}

  async execute(
    page: number,
    limit: number,
    filters?: SpkFilterDTO,
  ): Promise<OffsetPaginatedData<SpkEntity>> {
    return await this.repo.findWithOffsetPagination(page, limit, filters);
  }
}

export class DeleteSpkUseCase {
  constructor(
    private readonly repo: ISpkRepository,
    private readonly auditLogService?: AuditLogService,
  ) {}

  async execute(id: number, actorUserId?: number): Promise<void> {
    const existing = await this.repo.findById(id);
    await this.repo.delete(id);

    await this.auditLogService?.record({
      entityName: "Spk",
      entityId: existing?.noSpk ?? id,
      action: ActionType.DELETE,
      before: existing,
      after: null,
      userId: actorUserId,
    });
  }
}

export class UploadSpkDocumentUseCase {
  constructor(
    private readonly repo: ISpkRepository,
    private readonly cloudinary: CloudinaryService,
  ) {}

  async execute(id: number, fileBuffer: Buffer): Promise<SpkEntity> {
    if (!fileBuffer?.length) {
      throw new AppError(StatusCodes.BAD_REQUEST, "File SPK wajib diunggah");
    }

    const fileSpk = await this.cloudinary.uploadFile(
      fileBuffer,
      "lokakavling/spk",
    );

    return await this.repo.update(id, { fileSpk });
  }
}

export class ApproveSpkUseCase {
  constructor(
    private readonly repo: ISpkRepository,
    private readonly notificationService?: NotificationService,
    private readonly auditLogService?: AuditLogService,
  ) {}

  async execute(id: number, userId: number, userRole: string): Promise<SpkEntity> {
    if (userRole !== Role.SUPERADMIN && userRole !== Role.ADMIN) {
      throw new AppError(
        StatusCodes.FORBIDDEN,
        "Hanya admin yang dapat menyetujui SPK.",
      );
    }

    const before = await this.repo.findById(id);
    const approved = await this.repo.approve(id, userId);

    await this.auditLogService?.record({
      entityName: "Spk",
      entityId: approved.noSpk,
      action: ActionType.UPDATE,
      before,
      after: approved,
      userId,
    });

    if (this.notificationService) {
      try {
        const notifyIds = [
          approved.mandorId,
          approved.diajukanOlehId ?? undefined,
        ].filter((v): v is number => typeof v === "number" && v > 0);
        await this.notificationService.notifyUsers(
          notifyIds,
          buildSpkApprovalSelesaiNotification(approved, true),
        );
      } catch (error) {
        console.error("Gagal mengirim notifikasi persetujuan SPK:", error);
      }
    }

    return approved;
  }
}

export class RejectSpkUseCase {
  constructor(
    private readonly repo: ISpkRepository,
    private readonly notificationService?: NotificationService,
    private readonly auditLogService?: AuditLogService,
  ) {}

  async execute(
    id: number,
    userId: number,
    userRole: string,
    catatanPenolakan?: string,
  ): Promise<SpkEntity> {
    if (userRole !== Role.SUPERADMIN && userRole !== Role.ADMIN) {
      throw new AppError(
        StatusCodes.FORBIDDEN,
        "Hanya admin yang dapat menolak SPK.",
      );
    }

    const before = await this.repo.findById(id);
    const rejected = await this.repo.reject(id, userId, catatanPenolakan);

    await this.auditLogService?.record({
      entityName: "Spk",
      entityId: rejected.noSpk,
      action: ActionType.UPDATE,
      before,
      after: rejected,
      userId,
    });

    if (this.notificationService) {
      try {
        const notifyIds = [
          rejected.mandorId,
          rejected.diajukanOlehId ?? undefined,
        ].filter((v): v is number => typeof v === "number" && v > 0);
        await this.notificationService.notifyUsers(
          notifyIds,
          buildSpkApprovalSelesaiNotification(rejected, false),
        );
      } catch (error) {
        console.error("Gagal mengirim notifikasi penolakan SPK:", error);
      }
    }

    return rejected;
  }
}
