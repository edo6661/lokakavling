import type { Prisma } from "@prisma/client";
import type { TagihanResponseDTO } from "../../domain/dtos/TagihanDTO.js";
import { normalizeTagihanFileBuktiList } from "../../utils/tagihanBukti.js";

type TagihanWithRelations = Prisma.TagihanGetPayload<{
  include: {
    customer: { select: { nama: true } };
    penjualan: {
      include: {
        agent: { select: { nama: true } };
        kavling: {
          include: {
            perumahan: { select: { nama: true } };
            rekeningTujuan: true;
          };
        };
        rekeningTujuan: true;
      };
    };
  };
}>;

export class TagihanMapper {
  static toDomain(prismaTagihan: TagihanWithRelations): TagihanResponseDTO {
    const fileBuktiList = normalizeTagihanFileBuktiList(
      prismaTagihan.fileBuktiList,
      prismaTagihan.fileBukti,
    );
    return {
      id: prismaTagihan.id,
      noTagihan: prismaTagihan.noTagihan,
      customerId: prismaTagihan.customerId,
      namaCustomer: prismaTagihan.customer.nama,
      namaAgent: prismaTagihan.penjualan.agent?.nama ?? "",
      penjualanId: prismaTagihan.penjualanId,
      perumahan: prismaTagihan.penjualan.kavling.perumahan.nama,
      blok: prismaTagihan.penjualan.kavling.blok,
      nomorUnit: prismaTagihan.penjualan.kavling.nomorUnit,
      tujuan: prismaTagihan.tujuan,
      pembayaran: prismaTagihan.pembayaran,
      nominal: Number(prismaTagihan.nominal),
      jatuhTempo: prismaTagihan.jatuhTempo,
      status: prismaTagihan.status,
      fileBukti: fileBuktiList[0] ?? prismaTagihan.fileBukti,
      fileBuktiList,
      reminderBerikutnya: prismaTagihan.reminderBerikutnya,
      isRefunded: prismaTagihan.isRefunded ?? false,
      fileBuktiRefund: prismaTagihan.fileBuktiRefund ?? null,
      ttdData: prismaTagihan.ttdData ?? null,
      tanggalBayar: prismaTagihan.tanggalBayar ?? null,
      rekeningTujuan: prismaTagihan.penjualan.kavling.rekeningTujuan
        ? {
            namaBank: prismaTagihan.penjualan.kavling.rekeningTujuan.namaBank,
            noRekening:
              prismaTagihan.penjualan.kavling.rekeningTujuan.noRekening,
            atasNama: prismaTagihan.penjualan.kavling.rekeningTujuan.atasNama,
          }
        : null,
      createdAt: prismaTagihan.createdAt,
      updatedAt: prismaTagihan.updatedAt,
    };
  }
}
