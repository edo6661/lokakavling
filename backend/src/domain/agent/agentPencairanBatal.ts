import { calcPotonganPph } from "./agentPencairanCalc.js";

/**
 * Reversal fee agent saat pengajuan batal disetujui.
 *
 * Aturan bisnis (sama dengan `agentPencairanCalc`):
 * - Transaksi BATAL: komisi marketing selalu hangus (0).
 * - Closing fee tetap menjadi hak agent HANYA jika booking fee sudah lunas
 *   (`bookingFeeLunasBatal`); kalau booking fee belum lunas, seluruh fee hangus.
 * - Baris yang sudah dibayar (`SUDAH_DIBAYAR`) tidak diubah (uang sudah keluar,
 *   tetap tercatat untuk audit). Hanya baris `MENUNGGU_PEMBAYARAN` yang disesuaikan.
 * - Baris yang nilainya menjadi 0 dihapus agar tidak muncul sebagai tagihan kosong.
 */
export interface PencairanBatalRow {
  id: number;
  status: string;
  closingNominal: number;
  marketingNominal: number;
  potonganPph: number;
  totalNominal: number;
}

export interface PencairanBatalUpdate {
  id: number;
  closingNominal: number;
  marketingNominal: number;
  potonganPph: number;
  totalNominal: number;
}

export interface PencairanBatalPlan {
  update: PencairanBatalUpdate[];
  deleteIds: number[];
}

export function planAgentPencairanBatalReversal(params: {
  rows: PencairanBatalRow[];
  bookingFeeLunasBatal: boolean;
  potonganPphPct: number;
}): PencairanBatalPlan {
  const { rows, bookingFeeLunasBatal, potonganPphPct } = params;
  const plan: PencairanBatalPlan = { update: [], deleteIds: [] };

  for (const row of rows) {
    if (row.status !== "MENUNGGU_PEMBAYARAN") continue;

    const closingNominal = bookingFeeLunasBatal
      ? Math.max(0, row.closingNominal)
      : 0;
    const marketingNominal = 0;

    if (closingNominal <= 0) {
      plan.deleteIds.push(row.id);
      continue;
    }

    // PPN closing (jika PKP) adalah pass-through: nilai turunan dari baris lama.
    const ppn = Math.max(
      0,
      row.totalNominal - row.closingNominal - row.marketingNominal + row.potonganPph,
    );
    const potonganPph = calcPotonganPph(closingNominal, potonganPphPct);
    const totalNominal = Math.round(closingNominal + ppn - potonganPph);

    if (totalNominal <= 0) {
      plan.deleteIds.push(row.id);
      continue;
    }

    if (
      totalNominal === row.totalNominal &&
      marketingNominal === row.marketingNominal &&
      closingNominal === row.closingNominal &&
      potonganPph === row.potonganPph
    ) {
      continue;
    }

    plan.update.push({
      id: row.id,
      closingNominal,
      marketingNominal,
      potonganPph,
      totalNominal,
    });
  }

  return plan;
}
