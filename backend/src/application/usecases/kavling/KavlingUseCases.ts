import type { IKavlingRepository } from "../../../domain/repositories/IKavlingRepo.js";
import type {
  CreateKavlingDTO,
  UpdateKavlingDTO,
  KavlingFilterDTO,
  KavlingResponseDTO,
} from "../../../domain/dtos/KavlingDTO.js";
import type { OffsetPaginatedData } from "../../../types/response.js";
import { NotFoundError } from "../../../domain/errors/NotFoundError.js";
import type { CloudinaryService } from "../../../infrastructure/external/CloudinaryService.js";
import { ActionType } from "@prisma/client";
import type { AuditLogService } from "../../services/AuditLogService.js";

export class CreateKavlingUseCase {
  constructor(
    private readonly repo: IKavlingRepository,
    private readonly auditLogService?: AuditLogService,
  ) {}
  async execute(
    data: CreateKavlingDTO,
    actorUserId?: number,
  ): Promise<KavlingResponseDTO> {
    const result = await this.repo.create(data);
    await this.auditLogService?.record({
      entityName: "Kavling",
      entityId: result.id,
      action: ActionType.CREATE,
      before: null,
      after: result,
      userId: actorUserId,
    });
    return result;
  }
}

export class UpdateKavlingUseCase {
  constructor(
    private readonly repo: IKavlingRepository,
    private readonly auditLogService?: AuditLogService,
  ) {}
  async execute(
    id: number,
    data: UpdateKavlingDTO,
    actorUserId?: number,
  ): Promise<KavlingResponseDTO> {
    const before = await this.repo.findById(id);
    const result = await this.repo.update(id, data);
    await this.auditLogService?.record({
      entityName: "Kavling",
      entityId: result.id,
      action: ActionType.UPDATE,
      before,
      after: result,
      userId: actorUserId,
    });
    return result;
  }
}

export class GetKavlingByIdUseCase {
  constructor(private readonly repo: IKavlingRepository) {}
  async execute(id: number): Promise<KavlingResponseDTO> {
    const result = await this.repo.findById(id);
    if (!result) throw new NotFoundError("Kavling tidak ditemukan");
    return result;
  }
}

export class GetKavlingsPaginatedUseCase {
  constructor(private readonly repo: IKavlingRepository) {}
  async execute(
    page: number,
    limit: number,
    filters?: KavlingFilterDTO,
  ): Promise<OffsetPaginatedData<KavlingResponseDTO>> {
    return await this.repo.findWithCursorPagination(page, limit, filters);
  }
}
export class DeleteKavlingUseCase {
  constructor(
    private readonly repo: IKavlingRepository,
    private readonly cloudinaryService: CloudinaryService,
    private readonly auditLogService?: AuditLogService,
  ) {}

  async execute(id: number, actorUserId?: number): Promise<void> {
    const kavling = await this.repo.findById(id);
    if (!kavling) throw new NotFoundError("Kavling tidak ditemukan");

    const filesToDelete = [
      kavling.filePbg,
      kavling.fileSertifikatTanah,
      kavling.fileNopPbb,
    ].filter(Boolean) as string[];

    for (const url of filesToDelete) {
      await this.cloudinaryService
        .deleteImageByUrl(url)
        .catch((err) =>
          console.error(`Gagal hapus file saat delete kavling: ${url}`, err),
        );
    }

    await this.repo.delete(id);

    await this.auditLogService?.record({
      entityName: "Kavling",
      entityId: id,
      action: ActionType.DELETE,
      before: kavling,
      after: null,
      userId: actorUserId,
    });
  }
}
