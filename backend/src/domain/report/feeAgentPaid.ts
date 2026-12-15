/**
 * Definisi tunggal "Fee Agent Dibayar".
 *
 * Fee agent dianggap dibayar hanya jika ada baris `AgentPencairan` dengan status
 * `SUDAH_DIBAYAR`. Sebelumnya laporan marketing memakai kolom bukti
 * (`*_bukti`) sedangkan rekap pembayaran memakai kolom tanggal (`*_tanggal`),
 * sehingga angkanya bisa berbeda. Semua laporan kini memakai helper ini.
 */

export interface FeeAgentPencairanPaidRow {
  penjualanId: number;
  agentId: number;
  closingNominal: unknown;
  marketingNominal: unknown;
  totalNominal: unknown;
}

export interface FeeAgentPaidKomponen {
  closingNominal: number;
  marketingNominal: number;
  totalNominal: number;
}

function toNumber(value: unknown): number {
  const n = Number(value ?? 0);
  return Number.isFinite(n) ? n : 0;
}

export interface FeeAgentPencairanNominalKomponen {
  closingNominal: number;
  marketingNominal: number;
  potonganPph: number;
}

/** Agregasi nominal baris `AgentPencairan` (tanpa butuh id). */
export function sumFeeAgentPencairanNominal(
  rows: {
    closingNominal: unknown;
    marketingNominal: unknown;
    potonganPph?: unknown;
  }[],
): FeeAgentPencairanNominalKomponen {
  return rows.reduce<FeeAgentPencairanNominalKomponen>(
    (acc, row) => ({
      closingNominal: acc.closingNominal + toNumber(row.closingNominal),
      marketingNominal: acc.marketingNominal + toNumber(row.marketingNominal),
      potonganPph: acc.potonganPph + toNumber(row.potonganPph),
    }),
    { closingNominal: 0, marketingNominal: 0, potonganPph: 0 },
  );
}

export function feeAgentPaidKomponen(
  rows: FeeAgentPencairanPaidRow[],
): FeeAgentPaidKomponen {
  return rows.reduce<FeeAgentPaidKomponen>(
    (acc, row) => ({
      closingNominal: acc.closingNominal + toNumber(row.closingNominal),
      marketingNominal: acc.marketingNominal + toNumber(row.marketingNominal),
      totalNominal: acc.totalNominal + toNumber(row.totalNominal),
    }),
    { closingNominal: 0, marketingNominal: 0, totalNominal: 0 },
  );
}

/** Total fee agent bruto (closing + marketing) yang sudah dibayar. */
export function sumFeeAgentPaidBruto(rows: FeeAgentPencairanPaidRow[]): number {
  const komponen = feeAgentPaidKomponen(rows);
  return komponen.closingNominal + komponen.marketingNominal;
}

/** Total uang yang benar-benar keluar ke agent (net setelah potongan PPh). */
export function sumFeeAgentPaidNet(rows: FeeAgentPencairanPaidRow[]): number {
  return feeAgentPaidKomponen(rows).totalNominal;
}

export function groupFeeAgentPaidByPenjualan(
  rows: FeeAgentPencairanPaidRow[],
): Map<number, FeeAgentPaidKomponen> {
  const map = new Map<number, FeeAgentPencairanPaidRow[]>();
  for (const row of rows) {
    const list = map.get(row.penjualanId) ?? [];
    list.push(row);
    map.set(row.penjualanId, list);
  }
  const result = new Map<number, FeeAgentPaidKomponen>();
  for (const [penjualanId, list] of map) {
    result.set(penjualanId, feeAgentPaidKomponen(list));
  }
  return result;
}

export function groupFeeAgentPaidByAgent(
  rows: FeeAgentPencairanPaidRow[],
): Map<number, FeeAgentPaidKomponen> {
  const map = new Map<number, FeeAgentPencairanPaidRow[]>();
  for (const row of rows) {
    const list = map.get(row.agentId) ?? [];
    list.push(row);
    map.set(row.agentId, list);
  }
  const result = new Map<number, FeeAgentPaidKomponen>();
  for (const [agentId, list] of map) {
    result.set(agentId, feeAgentPaidKomponen(list));
  }
  return result;
}
