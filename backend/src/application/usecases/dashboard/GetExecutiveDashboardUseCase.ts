import type { Prisma, PrismaClient } from "@prisma/client";
import type {
  BookingRateRowDTO,
  ExecutiveDashboardDTO,
  ExecutiveKpiDTO,
  MonthlyMetricRowDTO,
  TodayUnitItemDTO,
} from "../../../domain/dtos/DashboardDTO.js";
import { buildPenjualanByCaraTahunIni } from "../../../domain/dashboard/dashboardPenjualanBulan.js";
import {
  tagihanMasukWhere,
  tanggalBayarEfektif,
} from "../../../domain/report/pemasukanScope.js";
import { formatWibDate, getTodayWibRange } from "../../../utils/wibDate.js";

const PAYMENT_METHOD_LABELS: Record<string, string> = {
  CASH_KERAS: "Cash Keras",
  CASH_BERTAHAP: "Cash Bertahap",
  KPR: "KPR",
};

function formatTime(date: Date): string {
  return date.toLocaleTimeString("id-ID", {
    hour: "2-digit",
    minute: "2-digit",
  });
}

function mapTodayPenjualan(
  penjualan: {
    noTransaksi: string;
    hargaJual: unknown;
    caraPembayaran: string | null;
    createdAt: Date;
    updatedAt: Date;
    customer: { nama: string };
    kavling: { blok: string; nomorUnit: string };
  },
  waktuField: "createdAt" | "updatedAt",
): TodayUnitItemDTO {
  const item: TodayUnitItemDTO = {
    id: penjualan.noTransaksi,
    customer: penjualan.customer.nama,
    kavling: `Blok ${penjualan.kavling.blok} - ${penjualan.kavling.nomorUnit}`,
    amount: Number(penjualan.hargaJual ?? 0),
    waktu: formatTime(penjualan[waktuField]),
  };

  if (penjualan.caraPembayaran) {
    item.caraPembayaran =
      PAYMENT_METHOD_LABELS[penjualan.caraPembayaran] ?? penjualan.caraPembayaran;
  }

  return item;
}

const FULL_MONTH_LABELS = [
  "Januari",
  "Februari",
  "Maret",
  "April",
  "Mei",
  "Juni",
  "Juli",
  "Agustus",
  "September",
  "Oktober",
  "November",
  "Desember",
];

function monthRange(year: number, monthIndex: number): { start: Date; end: Date } {
  const start = new Date(year, monthIndex, 1);
  const end = new Date(year, monthIndex + 1, 0, 23, 59, 59, 999);
  return { start, end };
}

function buildMonthlyRows(
  year: number,
  getValues: (monthIndex: number) => { total: number; count: number },
): MonthlyMetricRowDTO[] {
  return FULL_MONTH_LABELS.map((monthLabel, monthIndex) => {
    const { total, count } = getValues(monthIndex);
    return { month: monthIndex + 1, monthLabel, total, count };
  });
}

function buildPendapatanAllTimeRows(
  tagihan: {
    nominal: unknown;
    tanggalBayar?: Date | null;
    updatedAt: Date;
  }[],
): MonthlyMetricRowDTO[] {
  const buckets = new Map<
    string,
    { year: number; month: number; total: number; count: number }
  >();

  for (const t of tagihan) {
    const d = tanggalBayarEfektif(t);
    const year = d.getFullYear();
    const month = d.getMonth() + 1;
    const key = `${year}-${month}`;
    const existing = buckets.get(key) ?? { year, month, total: 0, count: 0 };
    existing.total += Number(t.nominal);
    existing.count += 1;
    buckets.set(key, existing);
  }

  return Array.from(buckets.values())
    .sort((a, b) => a.year - b.year || a.month - b.month)
    .map((bucket) => ({
      year: bucket.year,
      month: bucket.month,
      monthLabel: `${FULL_MONTH_LABELS[bucket.month - 1]} ${bucket.year}`,
      total: bucket.total,
      count: bucket.count,
    }));
}

export class GetExecutiveDashboardUseCase {
  constructor(private readonly db: PrismaClient) {}

  async execute(
    now: Date = new Date(),
    perumahanId?: number,
  ): Promise<ExecutiveDashboardDTO> {
    const year = now.getFullYear();
    const yearStart = new Date(year, 0, 1);
    const yearEnd = new Date(year, 11, 31, 23, 59, 59, 999);
    const { start: todayStart, end: todayEnd } = getTodayWibRange(now);
    const monthStartDate = new Date(year, now.getMonth(), 1);
    const monthEndDate = new Date(year, now.getMonth() + 1, 0, 23, 59, 59, 999);

    const kavlingScope: Prisma.KavlingWhereInput = perumahanId
      ? { perumahanId }
      : {};
    const penjualanScope: Prisma.PenjualanWhereInput = {
      status: { not: "BATAL" },
      ...(perumahanId ? { kavling: { perumahanId } } : {}),
    };

    const [
      unitTersedia,
      akadBulanIni,
      unitBookingHariIni,
      unitProsesHariIni,
      totalUnitKpr,
      totalUnitCashBertahap,
      totalKavling,
      paidTagihanYear,
      paidTagihanAllTime,
      akadDetailsYear,
      penjualanCashYear,
      penjualanYear,
      bookingHariIniRows,
      prosesHariIniRows,
    ] = await Promise.all([
      this.db.kavling.count({
        where: { ...kavlingScope, status: "AVAILABLE" },
      }),
      this.db.detailKavlingPajak.count({
        where: {
          tanggalAkadPpjb: { gte: monthStartDate, lte: monthEndDate },
          penjualan: {
            status: { not: "BATAL" },
            ...(perumahanId ? { kavling: { perumahanId } } : {}),
          },
        },
      }),
      this.db.penjualan.count({
        where: {
          ...penjualanScope,
          tanggal: { gte: todayStart, lte: todayEnd },
        },
      }),
      this.db.penjualan.count({
        where: {
          status: "PROSES",
          updatedAt: { gte: todayStart, lte: todayEnd },
          ...(perumahanId ? { kavling: { perumahanId } } : {}),
        },
      }),
      this.db.penjualan.count({
        where: { ...penjualanScope, caraPembayaran: "KPR" },
      }),
      this.db.penjualan.count({
        where: { ...penjualanScope, caraPembayaran: "CASH_BERTAHAP" },
      }),
      this.db.kavling.count({ where: kavlingScope }),
      this.db.tagihan.findMany({
        where: tagihanMasukWhere({
          perumahanId,
          start: yearStart,
          end: yearEnd,
        }),
        select: { nominal: true, tanggalBayar: true, updatedAt: true },
      }),
      this.db.tagihan.findMany({
        where: tagihanMasukWhere({ perumahanId }),
        select: { nominal: true, tanggalBayar: true, updatedAt: true },
      }),
      this.db.detailKavlingPajak.findMany({
        where: {
          tanggalAkadPpjb: { gte: yearStart, lte: yearEnd },
          penjualan: {
            status: { not: "BATAL" },
            ...(perumahanId ? { kavling: { perumahanId } } : {}),
          },
        },
        select: {
          tanggalAkadPpjb: true,
          penjualan: { select: { hargaJual: true } },
        },
      }),
      this.db.penjualan.findMany({
        where: {
          ...penjualanScope,
          caraPembayaran: { in: ["CASH_KERAS", "CASH_BERTAHAP"] },
          tanggal: { gte: yearStart, lte: yearEnd },
        },
        select: { hargaJual: true, tanggal: true },
      }),
      this.db.penjualan.findMany({
        where: { ...penjualanScope, tanggal: { gte: yearStart, lte: yearEnd } },
        select: { tanggal: true, hargaJual: true, caraPembayaran: true },
      }),
      this.db.penjualan.findMany({
        where: {
          ...penjualanScope,
          tanggal: { gte: todayStart, lte: todayEnd },
        },
        orderBy: { tanggal: "desc" },
        include: {
          customer: { select: { nama: true } },
          kavling: { select: { blok: true, nomorUnit: true } },
        },
      }),
      this.db.penjualan.findMany({
        where: {
          status: "PROSES",
          updatedAt: { gte: todayStart, lte: todayEnd },
          ...(perumahanId ? { kavling: { perumahanId } } : {}),
        },
        orderBy: { updatedAt: "desc" },
        include: {
          customer: { select: { nama: true } },
          kavling: { select: { blok: true, nomorUnit: true } },
        },
      }),
    ]);

    const bookingHariIni = bookingHariIniRows.map((p) =>
      mapTodayPenjualan(p, "createdAt"),
    );
    const prosesHariIni = prosesHariIniRows.map((p) =>
      mapTodayPenjualan(p, "updatedAt"),
    );

    const kpi: ExecutiveKpiDTO = {
      unitTersedia,
      akadBulanIni,
      unitBookingHariIni,
      unitProsesHariIni,
      totalUnitKpr,
      totalUnitCashBertahap,
    };

    const pendapatanTahunIni = buildMonthlyRows(year, (monthIndex) => {
      const { start, end } = monthRange(year, monthIndex);
      const inMonth = paidTagihanYear.filter(
        (t) => {
          const paidAt = tanggalBayarEfektif(t);
          return paidAt >= start && paidAt <= end;
        },
      );
      return {
        total: inMonth.reduce((sum, t) => sum + Number(t.nominal), 0),
        count: inMonth.length,
      };
    });

    const pendapatanAllTime = buildPendapatanAllTimeRows(paidTagihanAllTime);

    const akadTahunIni = buildMonthlyRows(year, (monthIndex) => {
      const { start, end } = monthRange(year, monthIndex);
      const inMonth = akadDetailsYear.filter(
        (d) =>
          d.tanggalAkadPpjb &&
          d.tanggalAkadPpjb >= start &&
          d.tanggalAkadPpjb <= end,
      );
      return {
        total: inMonth.reduce(
          (sum, d) => sum + Number(d.penjualan.hargaJual ?? 0),
          0,
        ),
        count: inMonth.length,
      };
    });

    const penjualanCashTahunIni = buildMonthlyRows(year, (monthIndex) => {
      const { start, end } = monthRange(year, monthIndex);
      const inMonth = penjualanCashYear.filter(
        (p) => p.tanggal >= start && p.tanggal <= end,
      );
      return {
        total: inMonth.reduce((sum, p) => sum + Number(p.hargaJual ?? 0), 0),
        count: inMonth.length,
      };
    });

    const penjualanByCaraTahunIni = buildPenjualanByCaraTahunIni(year, penjualanYear);

    const tingkatPemesanan: BookingRateRowDTO[] = FULL_MONTH_LABELS.map(
      (monthLabel, monthIndex) => {
        const { start, end } = monthRange(year, monthIndex);
        const jumlahPemesanan = penjualanYear.filter(
          (p) => p.tanggal >= start && p.tanggal <= end,
        ).length;
        const tingkatPersen =
          totalKavling > 0
            ? Math.round((jumlahPemesanan / totalKavling) * 1000) / 10
            : 0;
        return { month: monthIndex + 1, monthLabel, jumlahPemesanan, tingkatPersen };
      },
    );

    const todayDate = formatWibDate(now);

    return {
      year,
      todayDate,
      kpi,
      bookingHariIni,
      prosesHariIni,
      pendapatanTahunIni,
      pendapatanAllTime,
      akadTahunIni,
      penjualanCashTahunIni,
      penjualanByCaraTahunIni,
      tingkatPemesanan,
    };
  }
}
