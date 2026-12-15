import type { IRolePermissionRepository } from "../../../domain/repositories/IRolePermissionRepo.js";
import type {
  UpsertRolePermissionDTO,
  RolePermissionFilterDTO,
  RolePermissionResponseDTO,
} from "../../../domain/dtos/RolePermissionDTO.js";
import { ActionType } from "@prisma/client";
import type { AuditLogService } from "../../services/AuditLogService.js";

export class UpsertRolePermissionUseCase {
  constructor(
    private readonly repo: IRolePermissionRepository,
    private readonly auditLogService?: AuditLogService,
  ) {}

  async execute(
    data: UpsertRolePermissionDTO,
    actorUserId?: number,
  ): Promise<RolePermissionResponseDTO> {
    const existingList = await this.repo.findAll({
      role: data.role,
      resource: data.resource,
    });
    const before = existingList[0] ?? null;

    const result = await this.repo.upsert(data);

    await this.auditLogService?.record({
      entityName: "RolePermission",
      entityId: result.id,
      action: ActionType.UPDATE,
      before,
      after: result,
      userId: actorUserId,
    });

    return result;
  }
}

export class GetRolePermissionsUseCase {
  constructor(private readonly repo: IRolePermissionRepository) {}
  async execute(
    filters?: RolePermissionFilterDTO,
  ): Promise<RolePermissionResponseDTO[]> {
    return await this.repo.findAll(filters);
  }
}

export class DeleteRolePermissionUseCase {
  constructor(private readonly repo: IRolePermissionRepository) {}
  async execute(id: number): Promise<void> {
    await this.repo.delete(id);
  }
}
