import type { PrismaClient } from "@prisma/client";
import { StatusCodes } from "http-status-codes";
import { AppError } from "../../../domain/errors/AppError.js";

// anyone can register as an agent, so the account only opens after approval
export async function assertAgentActive(
  db: PrismaClient,
  user: { id: number; role: string },
): Promise<void> {
  if (user.role !== "AGENT") return;

  const agent = await db.agent.findFirst({
    where: { userId: user.id },
    select: { status: true },
  });
  // accounts an admin created without a profile keep working
  if (!agent || agent.status === "AKTIF") return;

  throw new AppError(
    StatusCodes.FORBIDDEN,
    agent.status === "PENDING"
      ? "Pendaftaran agent Anda masih menunggu persetujuan admin."
      : "Akun agent Anda tidak aktif. Hubungi admin.",
  );
}
