import { describe, expect, it } from "vitest";
import { Prisma } from "@prisma/client";
import { hasPricingChange } from "./pricingChange.js";

const sale = {
  caraPembayaran: "KPR",
  hargaDasar: new Prisma.Decimal(800_000_000),
  hargaJual: new Prisma.Decimal(760_000_000),
  diskonPenjualan: null,
  dp: new Prisma.Decimal(76_000_000),
  tambahanKpr: [{ nama: "AJB", nominal: 5_000_000 }],
};

describe("hasPricingChange", () => {
  it.each([
    ["data bank saja", { bank: "BTN", bankKprNoRekening: "123" }],
    ["harga yang sama", { hargaJual: 760_000_000, diskonPenjualan: 0, dp: "76000000" }],
    ["biaya KPR yang sama", { biayaTambahanKpr: [{ nama: "AJB", nominal: "5000000" }] }],
    ["biaya tambahan kosong", { biayaTambahan: [], caraPembayaran: undefined }],
  ])("mengabaikan %s", (_, input) => {
    expect(hasPricingChange(sale, input)).toBe(false);
  });

  it.each([
    ["harga jual", { hargaJual: 750_000_000 }],
    ["diskon", { diskonPenjualan: 1_000_000 }],
    ["cara pembayaran", { caraPembayaran: "CASH_KERAS" }],
    ["biaya tambahan baru", { biayaTambahan: [{ nama: "Pagar", nominal: 2_000_000 }] }],
    ["biaya KPR dihapus", { biayaTambahanKpr: [] }],
  ])("mendeteksi perubahan %s", (_, input) => {
    expect(hasPricingChange(sale, input)).toBe(true);
  });
});
