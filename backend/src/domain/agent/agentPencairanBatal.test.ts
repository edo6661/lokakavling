import { describe, expect, it } from "vitest";
import { planAgentPencairanBatalReversal } from "./agentPencairanBatal.js";

describe("planAgentPencairanBatalReversal (P-018)", () => {
  it("menghanguskan marketing fee dan mempertahankan closing fee jika booking fee lunas", () => {
    const plan = planAgentPencairanBatalReversal({
      rows: [
        {
          id: 1,
          status: "MENUNGGU_PEMBAYARAN",
          closingNominal: 2_500_000,
          marketingNominal: 6_000_000,
          potonganPph: 212_500, // 2.5% dari 8.500.000
          totalNominal: 8_287_500,
        },
      ],
      bookingFeeLunasBatal: true,
      potonganPphPct: 2.5,
    });

    expect(plan.deleteIds).toEqual([]);
    expect(plan.update).toEqual([
      {
        id: 1,
        closingNominal: 2_500_000,
        marketingNominal: 0,
        potonganPph: 62_500, // 2.5% dari 2.500.000
        totalNominal: 2_437_500,
      },
    ]);
  });

  it("menghapus baris MENUNGGU_PEMBAYARAN jika booking fee belum lunas", () => {
    const plan = planAgentPencairanBatalReversal({
      rows: [
        {
          id: 2,
          status: "MENUNGGU_PEMBAYARAN",
          closingNominal: 2_500_000,
          marketingNominal: 6_000_000,
          potonganPph: 212_500,
          totalNominal: 8_287_500,
        },
      ],
      bookingFeeLunasBatal: false,
      potonganPphPct: 2.5,
    });

    expect(plan.update).toEqual([]);
    expect(plan.deleteIds).toEqual([2]);
  });

  it("tidak mengubah baris yang sudah dibayar (SUDAH_DIBAYAR)", () => {
    const plan = planAgentPencairanBatalReversal({
      rows: [
        {
          id: 3,
          status: "SUDAH_DIBAYAR",
          closingNominal: 2_500_000,
          marketingNominal: 0,
          potonganPph: 62_500,
          totalNominal: 2_437_500,
        },
        {
          id: 4,
          status: "MENUNGGU_PEMBAYARAN",
          closingNominal: 0,
          marketingNominal: 6_000_000,
          potonganPph: 150_000,
          totalNominal: 5_850_000,
        },
      ],
      bookingFeeLunasBatal: true,
      potonganPphPct: 2.5,
    });

    expect(plan.update).toEqual([]);
    expect(plan.deleteIds).toEqual([4]);
  });
});
