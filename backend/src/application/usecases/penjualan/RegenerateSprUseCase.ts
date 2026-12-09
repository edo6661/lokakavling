import type { PrismaClient } from "@prisma/client";
import type { CloudinaryService } from "../../../infrastructure/external/CloudinaryService.js";
import type { GenerateSprPdfUseCase } from "./GenerateSprPdfUseCase.js";
import { NotFoundError } from "../../../domain/errors/NotFoundError.js";
export class RegenerateSprUseCase {
  constructor(
    private readonly db: PrismaClient,
    private readonly cloudinaryService: CloudinaryService,
    private readonly generateSprPdfUseCase: GenerateSprPdfUseCase,
  ) {}
  async execute(noTransaksi: string) {
    const penjualanId = await this.db.$transaction(async (tx) => {
      const penjualan = await tx.penjualan.findUnique({
        where: { noTransaksi },
        include: { tagihan: true },
      });
      if (!penjualan) {
        throw new NotFoundError("Data Penjualan tidak ditemukan");
      }
      const bfTagihan = penjualan.tagihan.find(
        (t) =>
          t.noTagihan === `INV-BF-${penjualan.noTransaksi}` ||
          t.pembayaran.toLowerCase().includes("booking"),
      );
      if (
        !bfTagihan &&
        penjualan.bookingFee &&
        Number(penjualan.bookingFee) > 0
      ) {
        await tx.tagihan.create({
          data: {
            noTagihan: `INV-BF-${penjualan.noTransaksi}`,
            customerId: penjualan.customerId,
            penjualanId: penjualan.id,
            pembayaran: "Booking Fee",
            tujuan: "BOOKING_FEE",
            nominal: penjualan.bookingFee,
            jatuhTempo: penjualan.tanggal,
            status: "BELUM_BAYAR",
          },
        });
      }
      return penjualan.id;
    });
    const penjualanToUpdate = await this.db.penjualan.findUnique({
      where: { id: penjualanId },
    });

    if (penjualanToUpdate?.fileSpr) {
      await this.cloudinaryService
        .deleteImageByUrl(penjualanToUpdate.fileSpr)
        .catch((err) => console.error("Gagal menghapus SPR PDF lama:", err));
    }
    const pdfBuffer = await this.generateSprPdfUseCase.execute(penjualanId);
    const sprUrl = await this.cloudinaryService.uploadFile(
      pdfBuffer,
      "lokakavling/spr",
    );
    return await this.db.penjualan.update({
      where: { id: penjualanId },
      data: { fileSpr: sprUrl },
    });
  }
}
