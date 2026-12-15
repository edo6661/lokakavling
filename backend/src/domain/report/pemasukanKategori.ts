import { parseDpSequenceFromPembayaran } from "../tagihan/noTagihan.js";
import { effectiveTagihanTujuan } from "../tagihan/tagihanTujuan.js";

/**
 * Klasifikasi tagihan lunas ke bucket pemasukan yang saling lepas (disjoint),
 * sehingga `jumlah semua bucket === total pemasukan` tanpa double counting.
 */
export type PemasukanBucketKey =
  | "bookingFee"
  | "dp"
  | "dpKpr"
  | "cicilanDp"
  | "cicilanCashBertahap"
  | "cicilanCashKeras"
  | "cicilanKpr"
  | "lainnya";

export const PEMASUKAN_BUCKET_KEYS: readonly PemasukanBucketKey[] = [
  "bookingFee",
  "dp",
  "dpKpr",
  "cicilanDp",
  "cicilanCashBertahap",
  "cicilanCashKeras",
  "cicilanKpr",
  "lainnya",
];

export const PEMASUKAN_BUCKET_LABEL: Record<PemasukanBucketKey, string> = {
  bookingFee: "Booking Fee",
  dp: "DP",
  dpKpr: "DP KPR",
  cicilanDp: "Cicilan DP",
  cicilanCashBertahap: "Cicilan Cash Bertahap",
  cicilanCashKeras: "Cash Keras",
  cicilanKpr: "Pencairan KPR",
  lainnya: "Biaya / Lainnya",
};

export interface PemasukanTagihanInput {
  tujuan?: string | null;
  pembayaran: string;
  nominal?: number | string | { toString(): string } | null;
  caraPembayaran?: string | null;
}

export function isCicilanDpPembayaran(pembayaran: string): boolean {
  const sequence = parseDpSequenceFromPembayaran(pembayaran);
  if (sequence == null) return false;
  return /cicilan/i.test(pembayaran);
}

/**
 * Satu tagihan -> tepat satu bucket.
 * Urutan prioritas mengikuti tujuan tagihan, lalu skema pembayaran penjualan.
 */
export function classifyTagihanPemasukan(
  tagihan: PemasukanTagihanInput,
): PemasukanBucketKey {
  const tujuan = effectiveTagihanTujuan({
    tujuan: (tagihan.tujuan ?? null) as never,
    pembayaran: tagihan.pembayaran,
  });
  const cara = (tagihan.caraPembayaran ?? "").toUpperCase();

  if (tujuan === "BOOKING_FEE") return "bookingFee";

  if (tujuan === "DP") {
    if (cara === "KPR") return "dpKpr";
    if (cara === "CASH_BERTAHAP" && isCicilanDpPembayaran(tagihan.pembayaran)) {
      return "cicilanDp";
    }
    return "dp";
  }

  if (tujuan === "HARGA_JUAL") {
    if (cara === "KPR") return "cicilanKpr";
    if (cara === "CASH_BERTAHAP") return "cicilanCashBertahap";
    if (cara === "CASH_KERAS") return "cicilanCashKeras";
  }

  return "lainnya";
}

export type PemasukanTotals = Record<PemasukanBucketKey, number>;

export function emptyPemasukanTotals(): PemasukanTotals {
  return {
    bookingFee: 0,
    dp: 0,
    dpKpr: 0,
    cicilanDp: 0,
    cicilanCashBertahap: 0,
    cicilanCashKeras: 0,
    cicilanKpr: 0,
    lainnya: 0,
  };
}

export function nominalTagihan(tagihan: PemasukanTagihanInput): number {
  const nominal = Number(tagihan.nominal ?? 0);
  return Number.isFinite(nominal) && nominal > 0 ? nominal : 0;
}

export function accumulatePemasukan(
  totals: PemasukanTotals,
  tagihan: PemasukanTagihanInput,
): PemasukanBucketKey | null {
  const nominal = nominalTagihan(tagihan);
  if (nominal <= 0) return null;
  const bucket = classifyTagihanPemasukan(tagihan);
  totals[bucket] += nominal;
  return bucket;
}

export function sumPemasukanTotals(totals: PemasukanTotals): number {
  return PEMASUKAN_BUCKET_KEYS.reduce((sum, key) => sum + totals[key], 0);
}

export function aggregatePemasukan(
  rows: PemasukanTagihanInput[],
): PemasukanTotals {
  const totals = emptyPemasukanTotals();
  for (const row of rows) accumulatePemasukan(totals, row);
  return totals;
}

/** Sisa harga jual yang masih harus dibayar (booking fee + DP mengurangi). */
export function resolveSisaPembayaran(params: {
  hargaJual: number;
  dp?: number | null;
  bookingFee?: number | null;
}): number {
  const hargaJual = Number(params.hargaJual) || 0;
  const dp = Number(params.dp ?? 0) || 0;
  const bookingFee = Number(params.bookingFee ?? 0) || 0;
  return Math.max(0, hargaJual - dp - bookingFee);
}
