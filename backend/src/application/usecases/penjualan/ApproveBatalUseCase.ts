import type { PrismaClient } from "@prisma/client";
import { ActionType } from "@prisma/client";
import { NotFoundError } from "../../../domain/errors/NotFoundError.js";
import { ConflictError } from "../../../domain/errors/ConflictError.js";
import { effectiveTagihanTujuan } from "../../../domain/tagihan/tagihanTujuan.js";
import type { AuditLogService } from "../../services/AuditLogService.js";

export class ApproveBatalUseCase {
  constructor(
    private readonly db: PrismaClient,
    private readonly auditLogService?: AuditLogService,
  ) {}
  async execute(
    pengajuanId: number,
    approvedById: number,
    isApproved: boolean,
  ) {
    let before: unknown = null;
    const result = await this.db.$transaction(async (tx) => {
      const pengajuan = await tx.pengajuanBatal.findUnique({
        where: { id: pengajuanId },
        include: {
          penjualan: {
            include: {
              tagihan: {
                select: { tujuan: true, pembayaran: true, status: true },
              },
            },
          },
        },
      });
      if (!pengajuan)
        throw new NotFoundError("Pengajuan batal tidak ditemukan");
      if (pengajuan.status !== "PENDING")
        throw new ConflictError("Pengajuan ini sudah diproses");
      before = pengajuan;
      if (!isApproved) {
        return await tx.pengajuanBatal.update({
          where: { id: pengajuanId },
          data: { status: "REJECTED", approvedById },
        });
      }
      const updatedPengajuan = await tx.pengajuanBatal.update({
        where: { id: pengajuanId },
        data: { status: "APPROVED", approvedById },
      });
      const bookingFeeLunas = pengajuan.penjualan.tagihan.some(
        (t) =>
          effectiveTagihanTujuan(t) === "BOOKING_FEE" && t.status === "LUNAS",
      );

      await tx.penjualan.update({
        where: { id: pengajuan.penjualanId },
        data: {
          status: "BATAL",
          alasanBatal: pengajuan.alasan,
          bookingFeeLunasBatal: bookingFeeLunas,
        },
      });
      await tx.kavling.update({
        where: { id: pengajuan.penjualan.kavlingId },
        data: { status: "AVAILABLE" },
      });
      await tx.tagihan.deleteMany({
        where: {
          penjualanId: pengajuan.penjualanId,
          status: "BELUM_BAYAR",
        },
      });
      return updatedPengajuan;
    });

    await this.auditLogService?.record({
      entityName: "BatalTransaksi",
      entityId: pengajuanId,
      action: ActionType.UPDATE,
      before,
      after: result,
      userId: approvedById,
    });

    return result;
  }
}
