import type { Prisma, PrismaClient } from "@prisma/client";
import { ActionType } from "@prisma/client";
import { NotFoundError } from "../../../domain/errors/NotFoundError.js";
import { ConflictError } from "../../../domain/errors/ConflictError.js";
import { effectiveTagihanTujuan } from "../../../domain/tagihan/tagihanTujuan.js";
import {
  planAgentPencairanBatalReversal,
  type PencairanBatalPlan,
} from "../../../domain/agent/agentPencairanBatal.js";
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
    let feeReversal: PencairanBatalPlan | null = null;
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
      await this.closePendingSwaps(tx, pengajuan.penjualanId, approvedById);
      await tx.tagihan.deleteMany({
        where: {
          penjualanId: pengajuan.penjualanId,
          status: "BELUM_BAYAR",
        },
      });

      feeReversal = await this.reverseFeeAgent(
        tx,
        pengajuan.penjualanId,
        bookingFeeLunas,
      );

      return updatedPengajuan;
    });

    await this.auditLogService?.record({
      entityName: "BatalTransaksi",
      entityId: pengajuanId,
      action: ActionType.UPDATE,
      before,
      after: {
        pengajuan: result,
        feeAgentReversal: feeReversal,
      },
      userId: approvedById,
    });

    return result;
  }

  // a swap still waiting for approval would keep its new unit on hold forever
  private async closePendingSwaps(
    tx: Prisma.TransactionClient,
    penjualanId: number,
    approvedById: number,
  ): Promise<void> {
    const swaps = await tx.riwayatGantiKavling.findMany({
      where: { penjualanId, status: "PENDING" },
      select: { id: true, kavlingBaruId: true },
    });
    if (swaps.length === 0) return;

    await tx.kavling.updateMany({
      where: {
        id: { in: swaps.map((swap) => swap.kavlingBaruId) },
        status: "HOLD",
      },
      data: { status: "AVAILABLE" },
    });
    await tx.riwayatGantiKavling.updateMany({
      where: { id: { in: swaps.map((swap) => swap.id) } },
      data: { status: "REJECTED", approvedById },
    });
  }

  /**
   * Pembatalan transaksi membatalkan fee agent yang belum dibayar.
   * Baris `SUDAH_DIBAYAR` tidak diubah karena uang sudah keluar.
   */
  private async reverseFeeAgent(
    tx: Prisma.TransactionClient,
    penjualanId: number,
    bookingFeeLunas: boolean,
  ): Promise<PencairanBatalPlan | null> {
    const feeAgent = await tx.feeAgent.findUnique({
      where: { penjualanId },
      select: {
        agent: { select: { potonganPph: true } },
        pencairanList: {
          select: {
            id: true,
            status: true,
            closingNominal: true,
            marketingNominal: true,
            potonganPph: true,
            totalNominal: true,
          },
        },
      },
    });

    if (!feeAgent || feeAgent.pencairanList.length === 0) return null;

    const plan = planAgentPencairanBatalReversal({
      rows: feeAgent.pencairanList.map((row) => ({
        id: row.id,
        status: row.status,
        closingNominal: Number(row.closingNominal),
        marketingNominal: Number(row.marketingNominal),
        potonganPph: Number(row.potonganPph),
        totalNominal: Number(row.totalNominal),
      })),
      bookingFeeLunasBatal: bookingFeeLunas,
      potonganPphPct: Number(feeAgent.agent.potonganPph ?? 0),
    });

    for (const row of plan.update) {
      await tx.agentPencairan.update({
        where: { id: row.id },
        data: {
          closingNominal: row.closingNominal,
          marketingNominal: row.marketingNominal,
          potonganPph: row.potonganPph,
          totalNominal: row.totalNominal,
        },
      });
    }

    if (plan.deleteIds.length > 0) {
      await tx.agentPencairan.deleteMany({
        where: { id: { in: plan.deleteIds } },
      });
    }

    return plan;
  }
}
