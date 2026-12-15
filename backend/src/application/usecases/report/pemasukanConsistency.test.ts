import { describe, expect, it, vi } from "vitest";
import type { PrismaClient } from "@prisma/client";
import { GetKeuanganReportUseCase } from "./GetKeuanganReportUseCase.js";
import { GetRekapPemasukanReportUseCase } from "./GetRekapPemasukanReportUseCase.js";
import { GetPemasukanPenjualanReportUseCase } from "./GetPemasukanPenjualanReportUseCase.js";
import { tagihanMasukWhere } from "../../../domain/report/pemasukanScope.js";

/**
 * Verifikasi konsistensi pemasukan 4 arah (P-019):
 * 1. Dashboard (`tagihanMasukWhere` aggregate)
 * 2. Laporan Keuangan (`GetKeuanganReportUseCase`)
 * 3. Rekap Pemasukan (`GetRekapPemasukanReportUseCase`)
 * 4. Pemasukan Penjualan (`GetPemasukanPenjualanReportUseCase`)
 *
 * Mencakup CASH_KERAS (Rp 590jt), KPR, CASH_BERTAHAP, pengurangan bookingFee
 * pada sisaPembayaran, serta eksklusi transaksi BATAL dan tagihan refunded.
 */
describe("Konsistensi Pemasukan 4 Arah (P-019)", () => {
  const fixedDate = new Date("2026-12-10T00:00:00.000Z");

  const penjualanAktifRows = [
    {
      id: 1,
      noTransaksi: "TRX-2026-001",
      hargaJual: 500_000_000,
      dp: 50_000_000,
      bookingFee: 5_000_000,
      caraPembayaran: "KPR",
      bank: "BSI",
      customer: { nama: "Budi Hartono" },
      kavling: {
        blok: "A",
        nomorUnit: "01",
        perumahan: { nama: "LokaKavling Residence" },
      },
      detailKavlingPajak: { pembiayaan: "BSI" },
      tagihan: [
        {
          id: 101,
          noTagihan: "INV-001-BF",
          nominal: 5_000_000,
          tujuan: "BOOKING_FEE",
          pembayaran: "Booking Fee",
          jatuhTempo: fixedDate,
          tanggalBayar: fixedDate,
          status: "LUNAS",
          fileBukti: null,
          fileBuktiList: null,
          updatedAt: fixedDate,
        },
        {
          id: 102,
          noTagihan: "INV-001-DP",
          nominal: 50_000_000,
          tujuan: "DP",
          pembayaran: "DP KPR",
          jatuhTempo: fixedDate,
          tanggalBayar: fixedDate,
          status: "LUNAS",
          fileBukti: null,
          fileBuktiList: null,
          updatedAt: fixedDate,
        },
        {
          id: 103,
          noTagihan: "INV-001-KPR",
          nominal: 427_000_000,
          tujuan: "HARGA_JUAL",
          pembayaran: "Pencairan KPR",
          jatuhTempo: fixedDate,
          tanggalBayar: fixedDate,
          status: "LUNAS",
          fileBukti: null,
          fileBuktiList: null,
          updatedAt: fixedDate,
        },
      ],
    },
    {
      id: 2,
      noTransaksi: "TRX-2026-002",
      hargaJual: 650_000_000,
      dp: 55_000_000,
      bookingFee: 5_000_000,
      caraPembayaran: "CASH_KERAS",
      bank: null,
      customer: { nama: "Siti Rahma" },
      kavling: {
        blok: "A",
        nomorUnit: "02",
        perumahan: { nama: "LokaKavling Residence" },
      },
      detailKavlingPajak: null,
      tagihan: [
        {
          id: 201,
          noTagihan: "INV-002-BF",
          nominal: 5_000_000,
          tujuan: "BOOKING_FEE",
          pembayaran: "Booking Fee",
          jatuhTempo: fixedDate,
          tanggalBayar: fixedDate,
          status: "LUNAS",
          fileBukti: null,
          fileBuktiList: null,
          updatedAt: fixedDate,
        },
        {
          id: 202,
          noTagihan: "INV-002-DP",
          nominal: 55_000_000,
          tujuan: "DP",
          pembayaran: "DP",
          jatuhTempo: fixedDate,
          tanggalBayar: fixedDate,
          status: "LUNAS",
          fileBukti: null,
          fileBuktiList: null,
          updatedAt: fixedDate,
        },
        {
          id: 203,
          noTagihan: "INV-002-CK",
          nominal: 590_000_000,
          tujuan: "HARGA_JUAL",
          pembayaran: "Pelunasan Cash Keras",
          jatuhTempo: fixedDate,
          tanggalBayar: fixedDate,
          status: "LUNAS",
          fileBukti: null,
          fileBuktiList: null,
          updatedAt: fixedDate,
        },
      ],
    },
    {
      id: 3,
      noTransaksi: "TRX-2026-003",
      hargaJual: 400_000_000,
      dp: 40_000_000,
      bookingFee: 5_000_000,
      caraPembayaran: "CASH_BERTAHAP",
      bank: null,
      customer: { nama: "Andi Wijaya" },
      kavling: {
        blok: "A",
        nomorUnit: "03",
        perumahan: { nama: "LokaKavling Residence" },
      },
      detailKavlingPajak: null,
      tagihan: [
        {
          id: 301,
          noTagihan: "INV-003-C1",
          nominal: 98_333_333,
          tujuan: "HARGA_JUAL",
          pembayaran: "Cicilan Ke-1",
          jatuhTempo: fixedDate,
          tanggalBayar: fixedDate,
          status: "LUNAS",
          fileBukti: null,
          fileBuktiList: null,
          updatedAt: fixedDate,
        },
      ],
    },
  ];

  const expectedTotalPemasukan =
    5_000_000 +
    50_000_000 +
    427_000_000 +
    5_000_000 +
    55_000_000 +
    590_000_000 +
    98_333_333; // 1.230.333.333

  it("menghasilkan total pemasukan yang identik di Keuangan, Rekap Pemasukan, Pemasukan Penjualan, dan scope Dashboard", async () => {
    const flatTagihanMasuk = penjualanAktifRows.flatMap((p) =>
      p.tagihan.map((t) => ({
        ...t,
        customer: p.customer,
        penjualan: { kavling: { blok: p.kavling.blok, nomorUnit: p.kavling.nomorUnit } },
      })),
    );

    const mockDb = {
      tagihan: {
        findMany: vi.fn().mockResolvedValue(flatTagihanMasuk),
      },
      spkPembayaran: { findMany: vi.fn().mockResolvedValue([]) },
      notarisPembayaran: { findMany: vi.fn().mockResolvedValue([]) },
      bankKprPembayaran: { findMany: vi.fn().mockResolvedValue([]) },
      agentPencairan: { findMany: vi.fn().mockResolvedValue([]) },
      penjualan: {
        count: vi.fn().mockResolvedValue(penjualanAktifRows.length),
        findMany: vi.fn().mockResolvedValue(penjualanAktifRows),
      },
    } as unknown as PrismaClient;

    // 1. Scope Dashboard (tagihanMasukWhere harus mengecualikan BATAL & isRefunded: false)
    const dashboardWhere = tagihanMasukWhere({ perumahanId: 1 });
    expect(dashboardWhere.status).toBe("LUNAS");
    expect(dashboardWhere.isRefunded).toBe(false);
    expect(dashboardWhere.penjualan).toEqual({
      status: { not: "BATAL" },
      kavling: { perumahanId: 1 },
    });

    // 2. Laporan Keuangan
    const keuangan = await new GetKeuanganReportUseCase(mockDb).execute({
      perumahanId: 1,
    });
    expect(keuangan.summary.totalMasuk).toBe(expectedTotalPemasukan);

    // 3. Laporan Rekap Pemasukan
    const rekap = await new GetRekapPemasukanReportUseCase(mockDb).execute({
      perumahanId: 1,
    });
    expect(rekap.totalTerima).toBe(expectedTotalPemasukan);
    const cashKerasBucket = rekap.ringkasan.find((r) => r.key === "cashKeras");
    expect(cashKerasBucket?.terbayar).toBe(590_000_000);

    // 4. Laporan Pemasukan Penjualan
    const pemasukanPenjualan = await new GetPemasukanPenjualanReportUseCase(
      mockDb,
    ).execute({ perumahanId: 1 });
    const totalPemasukanPenjualan =
      pemasukanPenjualan.summary.totalBookingTerbayar +
      pemasukanPenjualan.summary.totalDpTerbayar +
      pemasukanPenjualan.summary.totalCicilanTerbayar;
    expect(totalPemasukanPenjualan).toBe(expectedTotalPemasukan);

    // Verifikasi sisaPembayaran CASH_KERAS sudah mengurangi bookingFee + DP (650jt - 55jt - 5jt = 590jt -> sisa 0)
    const cashKerasItem = pemasukanPenjualan.items.find(
      (i) => i.caraPembayaran === "CASH_KERAS",
    );
    expect(cashKerasItem?.cicilan.skemaPembayaran).toBe("Cash Keras");
    expect(cashKerasItem?.cicilan.nominal).toBe(590_000_000);
    expect(cashKerasItem?.cicilan.totalTerbayar).toBe(590_000_000);
    expect(cashKerasItem?.cicilan.sisa).toBe(0);
  });
});
