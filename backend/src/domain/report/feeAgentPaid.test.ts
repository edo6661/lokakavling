import { describe, it, expect } from "vitest";
import {
  feeAgentPaidKomponen,
  groupFeeAgentPaidByAgent,
  groupFeeAgentPaidByPenjualan,
  sumFeeAgentPaidBruto,
  sumFeeAgentPaidNet,
  sumFeeAgentPencairanNominal,
} from "./feeAgentPaid.js";

const rows = [
  {
    penjualanId: 10,
    agentId: 5,
    closingNominal: 2_500_000,
    marketingNominal: 6_000_000,
    totalNominal: 8_287_500,
  },
  {
    penjualanId: 10,
    agentId: 5,
    closingNominal: 0,
    marketingNominal: 6_000_000,
    totalNominal: 5_850_000,
  },
  {
    penjualanId: 11,
    agentId: 6,
    closingNominal: 1_500_000,
    marketingNominal: 0,
    totalNominal: 1_462_500,
  },
];

describe("feeAgentPaid", () => {
  it("menjumlah komponen bruto dan net", () => {
    expect(feeAgentPaidKomponen(rows)).toEqual({
      closingNominal: 4_000_000,
      marketingNominal: 12_000_000,
      totalNominal: 15_600_000,
    });
    expect(sumFeeAgentPaidBruto(rows)).toBe(16_000_000);
    expect(sumFeeAgentPaidNet(rows)).toBe(15_600_000);
  });

  it("mengelompokkan per penjualan dan per agent", () => {
    const perPenjualan = groupFeeAgentPaidByPenjualan(rows);
    expect(perPenjualan.get(10)).toEqual({
      closingNominal: 2_500_000,
      marketingNominal: 12_000_000,
      totalNominal: 14_137_500,
    });

    const perAgent = groupFeeAgentPaidByAgent(rows);
    expect(perAgent.get(6)).toEqual({
      closingNominal: 1_500_000,
      marketingNominal: 0,
      totalNominal: 1_462_500,
    });
  });

  it("sumFeeAgentPencairanNominal mengabaikan nilai tidak valid", () => {
    expect(
      sumFeeAgentPencairanNominal([
        { closingNominal: "2500000", marketingNominal: null, potonganPph: 62500 },
        { closingNominal: 0, marketingNominal: 1_000_000 },
      ]),
    ).toEqual({
      closingNominal: 2_500_000,
      marketingNominal: 1_000_000,
      potonganPph: 62_500,
    });
  });
});
