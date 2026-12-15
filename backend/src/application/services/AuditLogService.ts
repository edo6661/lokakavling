import type { ActionType } from "@prisma/client";
import type { IAuditLogRepository } from "../../domain/repositories/IAuditLogRepo.js";

export interface AuditLogRecordInput {
  entityName: string;
  entityId: string | number;
  action: ActionType;
  before?: unknown;
  after?: unknown;
  userId?: number | null;
}

const toJsonSafe = (value: unknown): unknown => {
  if (value === undefined || value === null) return null;
  return JSON.parse(JSON.stringify(value));
};

export class AuditLogService {
  constructor(private readonly auditLogRepo: IAuditLogRepository) {}

  async record(input: AuditLogRecordInput): Promise<void> {
    const before = toJsonSafe(input.before);
    const after = toJsonSafe(input.after);

    await this.auditLogRepo.create({
      entityName: input.entityName,
      entityId: String(input.entityId),
      action: input.action,
      changes: { before, after },
      userId: input.userId ?? null,
    });
  }
}
