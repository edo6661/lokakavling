import type { Prisma } from "@prisma/client";
import { formatWibDate, parseWibDateOnly } from "../../utils/wibDate.js";

/**
 * Sumber tunggal filter pemasukan (uang yang benar-benar diterima).
 *
 * Semua agregasi laporan & dashboard WAJIB memakai helper ini supaya angka
 * "pendapatan"/"pemasukan" antar halaman selalu identik:
 * - tagihan harus LUNAS dan tidak di-refund,
 * - penjualan tidak boleh BATAL,
 * - tanggal acuan = `tagihan.tanggal_bayar` (fallback `updated_at` untuk data lama).
 */

export interface PemasukanPeriode {
  start?: Date | undefined;
  end?: Date | undefined;
}

export function isPenjualanAktif(status: string | null | undefined): boolean {
  return (status ?? "").toUpperCase() !== "BATAL";
}

function buildDateTimeFilter(
  periode: PemasukanPeriode,
): Prisma.DateTimeFilter | undefined {
  const { start, end } = periode;
  if (!start && !end) return undefined;
  return {
    ...(start ? { gte: start } : {}),
    ...(end ? { lte: end } : {}),
  };
}

/**
 * `tagihan.tanggal_bayar` bertipe `@db.Date`, sehingga batas harus dikirim
 * sebagai UTC-midnight tanggal kalender WIB. Mengirim instant WIB (`+07:00`)
 * akan bergeser satu hari di MySQL DATE.
 */
function buildDateOnlyFilter(
  periode: PemasukanPeriode,
): Prisma.DateTimeFilter | undefined {
  const { start, end } = periode;
  if (!start && !end) return undefined;
  return {
    ...(start ? { gte: parseWibDateOnly(formatWibDate(start)) } : {}),
    ...(end ? { lte: parseWibDateOnly(formatWibDate(end)) } : {}),
  };
}

/** Penjualan yang masih dihitung sebagai penjualan aktif (bukan BATAL). */
export function penjualanAktifWhere(
  perumahanId?: number,
): Prisma.PenjualanWhereInput {
  return {
    status: { not: "BATAL" },
    ...(perumahanId ? { kavling: { perumahanId } } : {}),
  };
}

/**
 * Filter tagihan yang dihitung sebagai pemasukan.
 * `penjualan` sengaja selalu diikutkan agar tagihan milik transaksi BATAL
 * (mis. booking fee yang belum direfund) tidak menambah pendapatan.
 */
export function tagihanMasukWhere(
  params: { perumahanId?: number | undefined } & PemasukanPeriode = {},
): Prisma.TagihanWhereInput {
  const { perumahanId } = params;
  const range = buildDateTimeFilter(params);
  const dateRange = buildDateOnlyFilter(params);

  return {
    status: "LUNAS",
    isRefunded: false,
    penjualan: {
      status: { not: "BATAL" },
      ...(perumahanId ? { kavling: { perumahanId } } : {}),
    },
    ...(dateRange && range
      ? {
          OR: [
            { tanggalBayar: dateRange },
            { tanggalBayar: null, updatedAt: range },
          ],
        }
      : {}),
  };
}

export interface TagihanTanggalBayarRef {
  tanggalBayar?: Date | null;
  updatedAt: Date;
}

/** Tanggal bayar efektif — satu-satunya acuan tanggal pemasukan. */
export function tanggalBayarEfektif(tagihan: TagihanTanggalBayarRef): Date {
  return tagihan.tanggalBayar ?? tagihan.updatedAt;
}

export function withinPeriode(
  date: Date,
  periode: PemasukanPeriode,
): boolean {
  if (periode.start && date < periode.start) return false;
  if (periode.end && date > periode.end) return false;
  return true;
}
