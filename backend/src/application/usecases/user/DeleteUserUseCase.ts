import { ActionType } from "@prisma/client";
import type { IUserRepository } from "../../../domain/repositories/IUserRepo.js";
import type { AuditLogService } from "../../services/AuditLogService.js";

export class DeleteUserUseCase {
  constructor(
    private readonly userRepo: IUserRepository,
    private readonly auditLogService?: AuditLogService,
  ) {}

  async execute(id: number, actorUserId?: number): Promise<void> {
    const existing = await this.userRepo.findById(id);
    await this.userRepo.delete(id);

    await this.auditLogService?.record({
      entityName: "User",
      entityId: id,
      action: ActionType.DELETE,
      before: existing,
      after: null,
      userId: actorUserId,
    });
  }
}
