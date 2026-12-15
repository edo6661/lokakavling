import { ActionType, Role, type PrismaClient } from "@prisma/client";
import type { IAgentPencairanRepository } from "../../../domain/repositories/IAgentPencairanRepo.js";
import type {
  AgentPencairanFilterDTO,
  BayarAgentPencairanDTO,
  CreateAgentPencairanDTO,
  SetAgentBsiCmsDilaporkanDTO,
} from "../../../domain/dtos/AgentPencairanDTO.js";
import type { AgentPencairanEntity } from "../../../domain/entities/AgentPencairan.js";
import type { OffsetPaginatedData } from "../../../types/response.js";
import {
  calcPencairanSubmit,
  hasAjbComplete,
  hasAkadKreditComplete,
  hasPpjbComplete,
  hasSp3kComplete,
  resolveNilaiAjbTotal,
  sumSudahDiajukan,
  type PencairanKomponen,
} from "../../../domain/agent/agentPencairanCalc.js";
import { resolveAgentCommercialProfile } from "../../../domain/agent/agentCommercialProfile.js";
import { NotFoundError } from "../../../domain/errors/NotFoundError.js";
import { AppError } from "../../../domain/errors/AppError.js";
import { ConflictError } from "../../../domain/errors/ConflictError.js";
import { StatusCodes } from "http-status-codes";
import type { CloudinaryService } from "../../../infrastructure/external/CloudinaryService.js";
import type { NotificationService } from "../../../infrastructure/notifications/NotificationService.js";
import { buildAgentPencairanBaruNotification } from "../../notifications/agentPencairanNotificationHelpers.js";
import {
  collectAgentPencairanInvoiceUrls,
  MAX_AGENT_PENCAIRAN_INVOICE_FILES,
} from "../../../utils/agentPencairanInvoice.js";
import type { AuditLogService } from "../../services/AuditLogService.js";

export class GetAgentPencairanPaginatedUseCase {
  constructor(private readonly repo: IAgentPencairanRepository) {}

  async execute(
    page: number,
    limit: number,
    filters?: AgentPencairanFilterDTO,
  ): Promise<OffsetPaginatedData<AgentPencairanEntity>> {
    return await this.repo.findPaginated(page, limit, filters);
  }
}

export class AjukanAgentPencairanUseCase {
  constructor(
    private readonly repo: IAgentPencairanRepository,
    private readonly db: PrismaClient,
    private readonly cloudinary: CloudinaryService,
    private readonly notificationService?: NotificationService,
  ) {}

  async execute(
    data: CreateAgentPencairanDTO,
  ): Promise<AgentPencairanEntity> {
    if (!data.includeClosing && !data.includeMarketing) {
      throw new AppError(
        StatusCodes.BAD_REQUEST,
        "Pilih minimal satu komponen pencairan (closing fee atau komisi marketing).",
      );
    }

    const existingList = await this.repo.findByFeeAgentId(data.feeAgentId);
    const sudah = sumSudahDiajukan(existingList);

    const feeAgent = await this.db.feeAgent.findUnique({
      where: { id: data.feeAgentId },
      include: {
        agent: {
          include: {
            perusahaanAgent: true,
          },
        },
        penjualan: {
          include: {
            tagihan: {
              select: { tujuan: true, pembayaran: true, status: true },
            },
            kavling: {
              select: { jumlahSertifikatTanah: true },
            },
            progressPenjualan: {
              select: {
                nilaiAjb: true,
                filePpjb: true,
                fileAjb: true,
                fileSp3k: true,
                fileSuratPernyataanAkadKredit: true,
                sertifikatTambahan: {
                  select: {
                    urutan: true,
                    nilaiAjb: true,
                    filePpjb: true,
                    fileAjb: true,
                  },
                },
              },
            },
          },
        },
      },
    });

    if (!feeAgent) {
      throw new NotFoundError("Data fee agent tidak ditemukan");
    }

    const rawProgress = feeAgent.penjualan.progressPenjualan;
    const progress = rawProgress
      ? {
          ...rawProgress,
          nilaiAjb:
            rawProgress.nilaiAjb !== null
              ? Number(rawProgress.nilaiAjb)
              : null,
          sertifikatTambahan: rawProgress.sertifikatTambahan.map((s) => ({
            ...s,
            nilaiAjb: s.nilaiAjb !== null ? Number(s.nilaiAjb) : null,
          })),
        }
      : null;
    const jumlahSertifikatTanah =
      feeAgent.penjualan.kavling?.jumlahSertifikatTanah ?? 1;
    const nilaiAjb = resolveNilaiAjbTotal(progress);

    const commercial = resolveAgentCommercialProfile(feeAgent.agent);

    const calcCtx = {
      penjualanStatus: feeAgent.penjualan.status,
      bookingFeeLunasBatal: feeAgent.penjualan.bookingFeeLunasBatal,
      caraPembayaran: feeAgent.penjualan.caraPembayaran,
      hargaJual: feeAgent.penjualan.hargaJual
        ? Number(feeAgent.penjualan.hargaJual)
        : 0,
      agent: {
        feeMarketingPct: commercial.feeMarketingPct,
        feeClosingNominal: commercial.feeClosingNominal,
        potonganPph: commercial.potonganPph,
        isPkp: commercial.isPkp,
        isInHouse: feeAgent.agent.isInHouse ?? false,
      },
      feeAgent: {
        closingNominal: feeAgent.closingNominal
          ? Number(feeAgent.closingNominal)
          : null,
      },
      nilaiAjb,
      tagihanList: feeAgent.penjualan.tagihan,
      hasPpjb: hasPpjbComplete(progress, jumlahSertifikatTanah),
      hasSp3k: hasSp3kComplete(progress),
      hasAjb: hasAjbComplete(progress, jumlahSertifikatTanah),
      hasAkadKredit: hasAkadKreditComplete(progress, jumlahSertifikatTanah),
    };

    const selected: PencairanKomponen[] = [];
    if (data.includeClosing) selected.push("closing");
    if (data.includeMarketing) selected.push("marketing");

    const existingRecords = existingList.map((r) => ({
      id: r.id,
      tahap: r.tahap,
      status: r.status,
      closingNominal: Number(r.closingNominal),
      marketingNominal: Number(r.marketingNominal),
      potonganPph: Number(r.potonganPph),
    }));

    let amounts;
    try {
      amounts = calcPencairanSubmit(calcCtx, sudah, selected, existingRecords);
    } catch (err) {
      const code = err instanceof Error ? err.message : "";
      if (code === "AJB_ALREADY_SUBMITTED" || code === "PPJB_ALREADY_SUBMITTED") {
        throw new ConflictError("Komponen pencairan ini sudah pernah diajukan.");
      }
      if (code === "CLOSING_NOT_ELIGIBLE") {
        throw new AppError(
          StatusCodes.BAD_REQUEST,
          "Closing fee belum memenuhi syarat pencairan.",
        );
      }
      if (code === "MARKETING_NOT_ELIGIBLE") {
        throw new AppError(
          StatusCodes.BAD_REQUEST,
          "Komisi marketing belum memenuhi syarat pencairan.",
        );
      }
      if (code === "TOTAL_NOT_POSITIVE") {
        throw new AppError(
          StatusCodes.BAD_REQUEST,
          "Nominal pencairan setelah PPh tidak valid.",
        );
      }
      throw err;
    }

    if (amounts.mergeIntoExistingId) {
      const pending = existingList.find((r) => r.id === amounts.mergeIntoExistingId);
      if (pending?.status !== "MENUNGGU_PEMBAYARAN") {
        throw new ConflictError(
          "Pengajuan PPJB sudah diproses — tidak bisa menambah komponen.",
        );
      }
      const fileInvoiceList = await this.resolveFileInvoiceList(
        feeAgent.agent.type,
        collectAgentPencairanInvoiceUrls(
          pending.fileInvoice,
          pending.fileInvoiceList,
        ),
        data.invoiceFileBuffers,
      );
      return await this.repo.updatePendingAjukan(amounts.mergeIntoExistingId, {
        closingNominal: amounts.closingNominal,
        marketingNominal: amounts.marketingNominal,
        potonganPph: amounts.potonganPph,
        totalNominal: amounts.totalNominal,
        ...(fileInvoiceList ? { fileInvoiceList } : {}),
      });
    }

    const fileInvoiceList = await this.resolveFileInvoiceList(
      feeAgent.agent.type,
      [],
      data.invoiceFileBuffers,
    );

    const created = await this.repo.create({
      feeAgentId: data.feeAgentId,
      penjualanId: feeAgent.penjualanId,
      agentId: feeAgent.agentId,
      tahap: amounts.tahap,
      diajukanOlehId: data.diajukanOlehId,
      closingNominal: amounts.closingNominal,
      marketingNominal: amounts.marketingNominal,
      potonganPph: amounts.potonganPph,
      totalNominal: amounts.totalNominal,
      fileInvoiceList,
      fileInvoice: fileInvoiceList?.[0] ?? null,
    });

    if (this.notificationService) {
      try {
        await this.notificationService.notifyRoles(
          [Role.ADMIN, Role.SUPERADMIN, Role.FINANCE],
          buildAgentPencairanBaruNotification(created),
        );
      } catch (error) {
        console.error("Gagal mengirim notifikasi pencairan agent:", error);
      }
    }

    return created;
  }

  private async resolveFileInvoiceList(
    agentType: string,
    existingInvoices: string[],
    invoiceFileBuffers?: Buffer[],
  ): Promise<string[] | null> {
    if (agentType !== "PERUSAHAAN") {
      return null;
    }

    const buffers =
      invoiceFileBuffers?.filter((buffer) => buffer?.length) ?? [];

    if (buffers.length > MAX_AGENT_PENCAIRAN_INVOICE_FILES) {
      throw new AppError(
        StatusCodes.BAD_REQUEST,
        `Maksimal ${MAX_AGENT_PENCAIRAN_INVOICE_FILES} file invoice per pengajuan.`,
      );
    }

    if (existingInvoices.length + buffers.length > MAX_AGENT_PENCAIRAN_INVOICE_FILES) {
      throw new AppError(
        StatusCodes.BAD_REQUEST,
        `Total invoice tidak boleh lebih dari ${MAX_AGENT_PENCAIRAN_INVOICE_FILES} file.`,
      );
    }

    const uploaded: string[] = [];
    for (const buffer of buffers) {
      uploaded.push(
        await this.cloudinary.uploadFile(
          buffer,
          "lokakavling/agent-pencairan-invoice",
        ),
      );
    }

    if (uploaded.length > 0) {
      return [...existingInvoices, ...uploaded];
    }

    if (existingInvoices.length > 0) {
      return null;
    }

    throw new AppError(
      StatusCodes.BAD_REQUEST,
      "Invoice wajib diunggah untuk agent perusahaan (PDF atau gambar).",
    );
  }
}

export class BayarAgentPencairanUseCase {
  constructor(
    private readonly repo: IAgentPencairanRepository,
    private readonly cloudinary: CloudinaryService,
    private readonly auditLogService?: AuditLogService,
  ) {}

  async execute(
    id: number,
    dibayarOlehId: number,
    fileBuffer: Buffer,
    tanggalPembayaran?: Date,
  ): Promise<AgentPencairanEntity> {
    if (!fileBuffer?.length) {
      throw new AppError(StatusCodes.BAD_REQUEST, "Bukti pembayaran wajib diunggah");
    }

    const existing = await this.repo.findById(id);
    if (!existing) {
      throw new NotFoundError("Pengajuan pencairan agent tidak ditemukan");
    }

    if (existing.status === "SUDAH_DIBAYAR") {
      throw new AppError(StatusCodes.BAD_REQUEST, "Pencairan ini sudah diproses.");
    }

    const buktiPembayaran = await this.cloudinary.uploadFile(
      fileBuffer,
      "lokakavling/agent-pencairan",
    );

    const payDto: BayarAgentPencairanDTO = {
      id,
      dibayarOlehId,
      buktiPembayaran,
    };
    if (tanggalPembayaran) payDto.tanggalPembayaran = tanggalPembayaran;

    const paid = await this.repo.markAsPaid(payDto);
    await this.auditLogService?.record({
      entityName: "AgentPencairan",
      entityId: paid.id,
      action: ActionType.UPDATE,
      before: existing,
      after: paid,
      userId: dibayarOlehId,
    });
    return paid;
  }
}

export class BatalAgentPencairanUseCase {
  constructor(
    private readonly repo: IAgentPencairanRepository,
    private readonly cloudinary?: CloudinaryService,
    private readonly auditLogService?: AuditLogService,
  ) {}

  async execute(
    id: number,
    actorRole?: string,
    actorUserId?: number,
  ): Promise<void> {
    const existing = await this.repo.findById(id);
    if (!existing) {
      throw new NotFoundError("Pengajuan pencairan agent tidak ditemukan");
    }

    const allowPaid = actorRole === Role.SUPERADMIN;
    if (existing.status === "SUDAH_DIBAYAR" && !allowPaid) {
      throw new AppError(
        StatusCodes.FORBIDDEN,
        "Hanya Superadmin yang dapat menghapus pencairan yang sudah dibayar.",
      );
    }

    const result = await this.repo.deleteAndRollback(id, { allowPaid });
    if (result === "not_found") {
      throw new NotFoundError("Pengajuan pencairan agent tidak ditemukan");
    }
    if (result === "paid_forbidden") {
      throw new AppError(
        StatusCodes.FORBIDDEN,
        "Hanya Superadmin yang dapat menghapus pencairan yang sudah dibayar.",
      );
    }

    await this.auditLogService?.record({
      entityName: "AgentPencairan",
      entityId: id,
      action: ActionType.DELETE,
      before: existing,
      after: null,
      userId: actorUserId,
    });

    // Best-effort cleanup bukti/invoice di storage (jangan gagalkan hapus DB).
    if (this.cloudinary) {
      const urls = [
        existing.buktiPembayaran,
        ...collectAgentPencairanInvoiceUrls(
          existing.fileInvoice,
          existing.fileInvoiceList,
        ),
      ].filter((url): url is string => !!url);

      await Promise.allSettled(
        urls.map((url) => this.cloudinary!.deleteImageByUrl(url)),
      );
    }
  }
}

export class SetAgentBsiCmsDilaporkanUseCase {
  constructor(private readonly repo: IAgentPencairanRepository) {}

  async execute(
    data: SetAgentBsiCmsDilaporkanDTO,
  ): Promise<AgentPencairanEntity[]> {
    if (data.ids.length === 0) {
      throw new AppError(StatusCodes.BAD_REQUEST, "Pilih minimal satu pencairan.");
    }

    const uniqueIds = [...new Set(data.ids)];
    const results = await this.repo.setBsiCmsDilaporkan({
      ids: uniqueIds,
      dilaporkan: data.dilaporkan,
    });

    if (results.length !== uniqueIds.length) {
      throw new NotFoundError("Sebagian pencairan agent tidak ditemukan.");
    }

    return results;
  }
}
