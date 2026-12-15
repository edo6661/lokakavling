import type { IUserRepository } from "../../../domain/repositories/IUserRepo.js";
import type {
  RegisterUserDTO,
  UserResponseDTO,
} from "../../../domain/dtos/UserDTO.js";
import { hashPassword } from "../../../utils/hashing.js";
import { ConflictError } from "../../../domain/errors/ConflictError.js";
import { Role } from "@prisma/client";
import { AppError } from "../../../domain/errors/AppError.js";
import { StatusCodes } from "http-status-codes";
import { ActionType } from "@prisma/client";
import type { AuditLogService } from "../../services/AuditLogService.js";

export class CreateUserUseCase {
  constructor(
    private readonly userRepo: IUserRepository,
    private readonly auditLogService?: AuditLogService,
  ) {}

  async execute(
    data: RegisterUserDTO,
    actorUserId?: number,
  ): Promise<UserResponseDTO> {
    const existingUser = await this.userRepo.findByEmail(data.email);
    if (existingUser) {
      throw new ConflictError("Email sudah terdaftar");
    }
    if (data.role === Role.MANDOR && !data.mandor) {
      throw new AppError(
        StatusCodes.BAD_REQUEST,
        "Data mandor wajib diisi untuk user role MANDOR.",
      );
    }

    const hashedPassword = await hashPassword(data.password ?? "password123");

    const newUser = await this.userRepo.create({
      ...data,
      password: hashedPassword,
    });

    const result: UserResponseDTO = {
      id: newUser.id,
      username: newUser.username,
      email: newUser.email,
      role: newUser.role,
      mandor: newUser.mandor ?? null,
      createdAt: newUser.createdAt,
    };

    await this.auditLogService?.record({
      entityName: "User",
      entityId: newUser.id,
      action: ActionType.CREATE,
      before: null,
      after: result,
      userId: actorUserId,
    });

    return result;
  }
}
