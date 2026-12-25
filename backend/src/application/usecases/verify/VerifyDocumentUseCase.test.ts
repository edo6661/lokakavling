import { describe, expect, it, vi } from "vitest";
import type { PrismaClient } from "@prisma/client";
import { VerifyDocumentUseCase } from "./VerifyDocumentUseCase.js";

const bill = (status: string) => ({
  penjualanId: 1,
  status,
  nominal: 5_000_000,
  customer: { nama: "Budi", noHp: "081234567890" },
  penjualan: {
    hargaJual: 100_000_000,
    kavling: { perumahan: { nama: "Griya", logo: null }, blok: "A", nomorUnit: "1" },
  },
});

const useCaseFor = (status: string) =>
  new VerifyDocumentUseCase({
    tagihan: {
      findUnique: vi.fn().mockResolvedValue(bill(status)),
      aggregate: vi.fn().mockResolvedValue({ _sum: { nominal: 0 } }),
    },
  } as unknown as PrismaClient);

describe("VerifyDocumentUseCase", () => {
  it("menolak kwitansi untuk tagihan yang belum lunas", async () => {
    await expect(useCaseFor("BELUM_BAYAR").execute("KWT-2026-001")).rejects.toMatchObject({
      statusCode: 404,
    });
  });

  it("memverifikasi kwitansi lunas dan invoice yang belum dibayar", async () => {
    expect((await useCaseFor("LUNAS").execute("KWT-2026-001")).type).toBe("KWITANSI");
    expect((await useCaseFor("BELUM_BAYAR").execute("INV-2026-001")).type).toBe("INVOICE");
  });
});
