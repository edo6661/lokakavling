import type { ActionType } from "@prisma/client";
import type { CursorPaginatedData } from "../../types/response.js";
import type {
  AuditLogResponseDTO,
  AuditLogFilterDTO,
} from "../dtos/AuditLogDTO.js";

export interface CreateAuditLogInput {
  entityName: string;
  entityId: string;
  action: ActionType;
  changes: { before: unknown; after: unknown };
  userId?: number | null;
}

export interface IAuditLogRepository {
  findWithCursorPagination(
    limit: number,
    cursor?: number,
    filters?: AuditLogFilterDTO,
  ): Promise<CursorPaginatedData<AuditLogResponseDTO>>;
  create(data: CreateAuditLogInput): Promise<void>;
}
