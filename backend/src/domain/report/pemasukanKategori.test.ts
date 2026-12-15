import { describe, it, expect } from "vitest";
import {
  accumulatePemasukan,
  aggregatePemasukan,
  classifyTagihanPemasukan,
  emptyPemasukanTotals,
  resolveSisaPembayaran,
  sumPemasukanTotals,
} from "./pemasukanKategori.js";

describe("classifyTagihanPemasukan", () => {
  it("memetakan booking fee", () => {
    expect(
      classifyTagihanPemasukan({
        tujuan: "BOOKING_FEE",
        pembayaran: "Booking Fee",
      }),
    ).toBe("bookingFee");
  });

  it("memisahkan DP cash, DP KPR, dan cicilan DP", () => {
    expect(
      classifyTagihanPemasukan({
        tujuan: "DP",
        pembayaran: "DP",
        caraPembayaran: "CASH_KERAS",
      }),
    ).toBe("dp");

    expect(
      classifyTagihanPemasukan({
        tujuan: "DP",
        pembayaran: "DP",
        caraPembayaran: "KPR",
      }),
    ).toBe("dpKpr");

    expect(
      classifyTagihanPemasukan({
        tujuan: "DP",
        pembayaran: "Cicilan DP ke-2",
        caraPembayaran: "CASH_BERTAHAP",
      }),
    ).toBe("cicilanDp");
  });

  it("memetakan cicilan harga jual sesuai skema", () => {
    expect(
      classifyTagihanPemasukan({
        tujuan: "HARGA_JUAL",
        pembayaran: "Cicilan Ke-1",
        caraPembayaran: "CASH_BERTAHAP",
      }),
    ).toBe("cicilanCashBertahap");

    expect(
      classifyTagihanPemasukan({
        tujuan: "HARGA_JUAL",
        pembayaran: "Pelunasan Cash Keras",
        caraPembayaran: "CASH_KERAS",
      }),
    ).toBe("cicilanCashKeras");

    expect(
      classifyTagihanPemasukan({
        tujuan: "HARGA_JUAL",
        pembayaran: "Pencairan KPR",
        caraPembayaran: "KPR",
      }),
    ).toBe("cicilanKpr");
  });

  it("menaruh tujuan LAINNYA / tidak dikenal di bucket lainnya", () => {
    expect(
      classifyTagihanPemasukan({
        tujuan: "LAINNYA",
        pembayaran: "Biaya AJB",
        caraPembayaran: "CASH_KERAS",
      }),
    ).toBe("lainnya");
  });
});

describe("aggregatePemasukan", () => {
  it("menjumlah bucket secara disjoint (total == totalTerima)", () => {
    const totals = aggregatePemasukan([
      { tujuan: "BOOKING_FEE", pembayaran: "Booking Fee", nominal: 5_000_000 },
      { tujuan: "DP", pembayaran: "DP", nominal: 50_000_000, caraPembayaran: "CASH_KERAS" },
      { tujuan: "DP", pembayaran: "DP", nominal: 30_000_000, caraPembayaran: "KPR" },
      {
        tujuan: "HARGA_JUAL",
        pembayaran: "Cicilan Ke-1",
        nominal: 20_000_000,
        caraPembayaran: "CASH_BERTAHAP",
      },
      {
        tujuan: "HARGA_JUAL",
        pembayaran: "Pelunasan",
        nominal: 590_000_000,
        caraPembayaran: "CASH_KERAS",
      },
      {
        tujuan: "HARGA_JUAL",
        pembayaran: "Pencairan KPR",
        nominal: 427_000_000,
        caraPembayaran: "KPR",
      },
      { tujuan: "LAINNYA", pembayaran: "Biaya lain", nominal: 1_000_000 },
    ]);

    expect(totals.bookingFee).toBe(5_000_000);
    expect(totals.dp).toBe(50_000_000);
    expect(totals.dpKpr).toBe(30_000_000);
    expect(totals.cicilanCashBertahap).toBe(20_000_000);
    expect(totals.cicilanCashKeras).toBe(590_000_000);
    expect(totals.cicilanKpr).toBe(427_000_000);
    expect(totals.lainnya).toBe(1_000_000);
    expect(sumPemasukanTotals(totals)).toBe(
      5_000_000 +
        50_000_000 +
        30_000_000 +
        20_000_000 +
        590_000_000 +
        427_000_000 +
        1_000_000,
    );
  });

  it("mengabaikan nominal 0 / tidak valid", () => {
    const totals = emptyPemasukanTotals();
    expect(
      accumulatePemasukan(totals, {
        tujuan: "BOOKING_FEE",
        pembayaran: "Booking Fee",
        nominal: 0,
      }),
    ).toBeNull();
    expect(sumPemasukanTotals(totals)).toBe(0);
  });
});

describe("resolveSisaPembayaran", () => {
  it("mengurangi harga jual dengan DP dan booking fee", () => {
    expect(
      resolveSisaPembayaran({
        hargaJual: 500_000_000,
        dp: 50_000_000,
        bookingFee: 5_000_000,
      }),
    ).toBe(445_000_000);
  });

  it("tidak pernah negatif", () => {
    expect(
      resolveSisaPembayaran({ hargaJual: 10, dp: 1_000, bookingFee: 1_000 }),
    ).toBe(0);
  });
});
