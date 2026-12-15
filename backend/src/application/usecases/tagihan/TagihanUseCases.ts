import type { PrismaClient } from "@prisma/client";
import { ActionType } from "@prisma/client";
import type { AuditLogService } from "../../services/AuditLogService.js";
import type { ITagihanRepository } from "../../../domain/repositories/ITagihanRepo.js";
import type {
  CreateTagihanDTO,
  UpdateTagihanDTO,
  TagihanFilterDTO,
  TagihanResponseDTO,
} from "../../../domain/dtos/TagihanDTO.js";
import type { OffsetPaginatedData } from "../../../types/response.js";
import { NotFoundError } from "../../../domain/errors/NotFoundError.js";
import { ConflictError } from "../../../domain/errors/ConflictError.js";
import type { CloudinaryService } from "../../../infrastructure/external/CloudinaryService.js";
import { inferTagihanTujuanFromPembayaran } from "../../../domain/tagihan/tagihanTujuan.js";
import { effectiveTagihanTujuan } from "../../../domain/tagihan/tagihanTujuan.js";
import { syncCicilanTagihanForPenjualan } from "../../../domain/tagihan/syncPenjualanTagihan.js";
import {
  buildNoTagihanForCreate,
  duplicateNoTagihanMessage,
  isLegacyCanonicalDpNoTagihan,
  resolveDpNoTagihanForCreate,
} from "../../../domain/tagihan/noTagihan.js";

type ITtdData = Record<
  string,
  {
    nama: string;
    tanggal: string;
    url: string;
  }
>;

export class CreateTagihanUseCase {
  constructor(
    private readonly repo: ITagihanRepository,
    private readonly db: PrismaClient,
  ) {}

  async execute(data: CreateTagihanDTO): Promise<TagihanResponseDTO> {
    const penjualan = await this.db.penjualan.findUnique({
      where: { id: data.penjualanId },
      select: { noTransaksi: true, customerId: true },
    });
    if (!penjualan) {
      throw new NotFoundError("Data penjualan tidak ditemukan");
    }
    if (penjualan.customerId !== data.customerId) {
      throw new ConflictError(
        "Penjualan yang dipilih tidak sesuai dengan customer.",
      );
    }

    const tujuan =
      data.tujuan ?? inferTagihanTujuanFromPembayaran(data.pembayaran);

    let noTagihan: string;
    if (tujuan === "DP") {
      const dpRows = await this.db.tagihan.findMany({
        where: { penjualanId: data.penjualanId },
        select: { noTagihan: true, pembayaran: true, tujuan: true },
      });
      const existingDpNoTagihans = dpRows
        .filter((t) => effectiveTagihanTujuan(t) === "DP")
        .map((t) => t.noTagihan);
      noTagihan = resolveDpNoTagihanForCreate({
        noTransaksi: penjualan.noTransaksi,
        pembayaran: data.pembayaran,
        existingDpNoTagihans,
      });
    } else {
      noTagihan = buildNoTagihanForCreate({
        noTransaksi: penjualan.noTransaksi,
        tujuan,
        pembayaran: data.pembayaran,
      });
    }

    const existing = await this.repo.findByNoTagihan(noTagihan);
    if (existing) {
      throw new ConflictError(duplicateNoTagihanMessage(noTagihan, tujuan));
    }

    return await this.repo.create({ ...data, tujuan }, noTagihan);
  }
}

export class UpdateTagihanUseCase {
  constructor(
    private readonly repo: ITagihanRepository,
    private readonly db: PrismaClient,
    private readonly auditLogService?: AuditLogService,
  ) {}

  async execute(
    id: number,
    data: UpdateTagihanDTO,
    actorUserId?: number,
  ): Promise<TagihanResponseDTO> {
    const before = await this.repo.findById(id);
    if (!before) throw new NotFoundError("Tagihan tidak ditemukan");

    const patch: UpdateTagihanDTO = { ...data };
    const pembayaranAfter = data.pembayaran ?? before.pembayaran;
    const tujuanBeforeEffective = effectiveTagihanTujuan(before);
    const tujuanAfterEffective = effectiveTagihanTujuan({
      tujuan: data.tujuan ?? before.tujuan,
      pembayaran: pembayaranAfter,
    });

    if (
      data.tujuan !== undefined &&
      tujuanAfterEffective !== tujuanBeforeEffective
    ) {
      const penjualan = await this.db.penjualan.findUnique({
        where: { id: before.penjualanId },
        select: { noTransaksi: true },
      });
      if (!penjualan) {
        throw new NotFoundError("Data penjualan tidak ditemukan");
      }

      const pembayaran = pembayaranAfter;
      const newTujuan = tujuanAfterEffective;
      let newNoTagihan: string;

      if (newTujuan === "DP") {
        const dpRows = await this.db.tagihan.findMany({
          where: { penjualanId: before.penjualanId, id: { not: id } },
          select: { noTagihan: true, pembayaran: true, tujuan: true },
        });
        const existingDpNoTagihans = dpRows
          .filter((t) => effectiveTagihanTujuan(t) === "DP")
          .map((t) => t.noTagihan);
        newNoTagihan = resolveDpNoTagihanForCreate({
          noTransaksi: penjualan.noTransaksi,
          pembayaran,
          existingDpNoTagihans,
        });
      } else {
        newNoTagihan = buildNoTagihanForCreate({
          noTransaksi: penjualan.noTransaksi,
          tujuan: newTujuan,
          pembayaran,
        });
      }

      if (newNoTagihan !== before.noTagihan) {
        const duplicate = await this.repo.findByNoTagihan(newNoTagihan);
        if (duplicate && duplicate.id !== id) {
          throw new ConflictError(
            duplicateNoTagihanMessage(newNoTagihan, newTujuan),
          );
        }
        patch.noTagihan = newNoTagihan;
      }
    }

    const updated = await this.repo.update(id, patch);

    await this.auditLogService?.record({
      entityName: "Tagihan",
      entityId: updated.noTagihan,
      action: ActionType.UPDATE,
      before,
      after: updated,
      userId: actorUserId,
    });

    const newNominal =
      data.nominal !== undefined ? Number(data.nominal) : before.nominal;
    const nominalChanged =
      data.nominal !== undefined && newNominal !== before.nominal;

    const penjualanRow = await this.db.penjualan.findUnique({
      where: { id: before.penjualanId },
      select: { noTransaksi: true },
    });
    const noTagihanAfter = patch.noTagihan ?? before.noTagihan;
    const isCanonicalDpInvoice =
      !!penjualanRow &&
      tujuanAfterEffective === "DP" &&
      isLegacyCanonicalDpNoTagihan(
        noTagihanAfter,
        penjualanRow.noTransaksi,
      );

    if (
      nominalChanged &&
      isCanonicalDpInvoice &&
      before.penjualanId &&
      newNominal > 0
    ) {
      await this.syncPenjualanDpFromDpTagihanNominal(
        before.penjualanId,
        newNominal,
      );
    }

    return updated;
  }

  /**
   * Saat nominal tagihan "Down Payment (DP)" diubah, samakan kolom DP di
   * `penjualan` dengan aturan yang sama seperti generate SPR / update penjualan:
   * - CASH_BERTAHAP → `dp`
   * - KPR → `dp_dibayar` + `dp` jika dp_dibayar > 0, selain itu `dp_tidak_dibayar` + `dp`
   * Untuk cash bertahap dengan termin, nominal cicilan ikut dihitung ulang.
   */
  private async syncPenjualanDpFromDpTagihanNominal(
    penjualanId: number,
    newNominal: number,
  ): Promise<void> {
    await this.db.$transaction(async (tx) => {
      const pjj = await tx.penjualan.findUnique({
        where: { id: penjualanId },
      });
      if (!pjj) return;

      const cara = pjj.caraPembayaran;

      if (cara === "CASH_BERTAHAP") {
        await tx.penjualan.update({
          where: { id: penjualanId },
          data: { dp: newNominal },
        });
        await syncCicilanTagihanForPenjualan(tx, {
          penjualanId,
          noTransaksi: pjj.noTransaksi,
          tanggal: pjj.tanggal,
          customerId: pjj.customerId,
          hargaJual: Number(pjj.hargaJual ?? 0),
          bookingFee: Number(pjj.bookingFee ?? 0),
          termin: pjj.termin ?? 0,
          dp: newNominal,
        });
      } else if (cara === "KPR") {
        const dpDibayarNum = Number(pjj.dpDibayar ?? 0);
        if (dpDibayarNum > 0) {
          await tx.penjualan.update({
            where: { id: penjualanId },
            data: {
              dpDibayar: newNominal,
              dp: newNominal,
            },
          });
        } else {
          await tx.penjualan.update({
            where: { id: penjualanId },
            data: {
              dpTidakDibayar: newNominal,
              dp: newNominal,
            },
          });
        }
      }
    });
  }
}

export class GetTagihanByIdUseCase {
  constructor(private readonly repo: ITagihanRepository) {}
  async execute(id: number): Promise<TagihanResponseDTO> {
    const result = await this.repo.findById(id);
    if (!result) throw new NotFoundError("Tagihan tidak ditemukan");
    return result;
  }
}

export class GetTagihansPaginatedUseCase {
  constructor(private readonly repo: ITagihanRepository) {}
  async execute(
    page: number, // <-- Ubah cursor jadi page
    limit: number,
    filters?: TagihanFilterDTO,
  ): Promise<OffsetPaginatedData<TagihanResponseDTO>> {
    // <-- Ubah return type
    return await this.repo.findWithOffsetPagination(page, limit, filters);
  }
}
export class DeleteTagihanUseCase {
  constructor(
    private readonly repo: ITagihanRepository,
    private readonly cloudinaryService: CloudinaryService,
    private readonly auditLogService?: AuditLogService,
  ) {}

  async execute(id: number, actorUserId?: number): Promise<void> {
    const tagihan = await this.repo.findById(id);
    if (!tagihan) throw new NotFoundError("Tagihan tidak ditemukan");

    const filesToDelete = [
      ...tagihan.fileBuktiList,
      tagihan.fileBukti,
      tagihan.fileBuktiRefund,
    ].filter(Boolean) as string[];

    if (tagihan.ttdData) {
      const ttdObj = tagihan.ttdData as unknown as ITtdData;
      Object.values(ttdObj).forEach((ttd) => {
        if (ttd?.url) filesToDelete.push(ttd.url);
      });
    }

    const uniqueFilesToDelete = [...new Set(filesToDelete)];

    for (const url of uniqueFilesToDelete) {
      await this.cloudinaryService
        .deleteImageByUrl(url)
        .catch((err) =>
          console.error(`Gagal hapus file saat delete tagihan: ${url}`, err),
        );
    }

    await this.repo.delete(id);

    await this.auditLogService?.record({
      entityName: "Tagihan",
      entityId: tagihan.noTagihan,
      action: ActionType.DELETE,
      before: tagihan,
      after: null,
      userId: actorUserId,
    });
  }
}
