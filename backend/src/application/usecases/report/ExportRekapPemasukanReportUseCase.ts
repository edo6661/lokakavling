import ExcelJS from "exceljs";
import type { GetRekapPemasukanReportUseCase } from "./GetRekapPemasukanReportUseCase.js";
import type {
  RekapPemasukanKategoriDTO,
  RekapPemasukanReportFilterDTO,
  RekapPemasukanSkemaDTO,
} from "../../../domain/dtos/RekapPemasukanReportDTO.js";
import {
  formatCurrencyColumns,
  formatIntegerColumns,
  styleHeaderRow,
} from "./excelReportHelpers.js";

const addSkemaRows = (
  sheet: ExcelJS.Worksheet,
  skema: RekapPemasukanSkemaDTO,
) => {
  const rows: RekapPemasukanKategoriDTO[] = [
    skema.dp,
    skema.cicilan,
    ...(skema.cicilanDp ? [skema.cicilanDp] : []),
    ...(skema.cicilanRumah ? [skema.cicilanRumah] : []),
  ];
  rows.forEach((row) => {
    sheet.addRow({
      key: row.key,
      label: row.label,
      terbayar: row.terbayar,
      calculable: row.calculable ? "Ya" : "Tidak",
      note: row.note ?? "-",
    });
  });
};

export class ExportRekapPemasukanReportUseCase {
  constructor(
    private readonly getRekapPemasukanReportUseCase: GetRekapPemasukanReportUseCase,
  ) {}

  async execute(filters: RekapPemasukanReportFilterDTO): Promise<Buffer> {
    const report = await this.getRekapPemasukanReportUseCase.execute(filters, {
      allRows: true,
    });
    const workbook = new ExcelJS.Workbook();

    const summarySheet = workbook.addWorksheet("Ringkasan");
    summarySheet.columns = [
      { header: "Metrik", key: "metrik", width: 32 },
      { header: "Nilai", key: "nilai", width: 24 },
    ];
    styleHeaderRow(summarySheet);
    summarySheet.addRows([
      { metrik: "Jumlah Penjualan", nilai: report.jumlahPenjualan },
      { metrik: "Total Terima", nilai: report.totalTerima },
    ]);
    formatIntegerColumns(summarySheet, [2], { fromRow: 2, toRow: 2 });
    formatCurrencyColumns(summarySheet, [2], { fromRow: 3, toRow: 3 });

    const ringkasanSheet = workbook.addWorksheet("Ringkasan Kategori");
    ringkasanSheet.columns = [
      { header: "Key", key: "key", width: 24 },
      { header: "Kategori", key: "label", width: 30 },
      { header: "Terbayar", key: "terbayar", width: 18 },
      { header: "Dapat Dihitung", key: "calculable", width: 14 },
      { header: "Catatan", key: "note", width: 40 },
    ];
    styleHeaderRow(ringkasanSheet);
    report.ringkasan.forEach((row) => {
      ringkasanSheet.addRow({
        key: row.key,
        label: row.label,
        terbayar: row.terbayar,
        calculable: row.calculable ? "Ya" : "Tidak",
        note: row.note ?? "-",
      });
    });
    formatCurrencyColumns(ringkasanSheet, [3]);

    const kprSheet = workbook.addWorksheet("Skema KPR");
    kprSheet.columns = [
      { header: "Key", key: "key", width: 24 },
      { header: "Kategori", key: "label", width: 30 },
      { header: "Terbayar", key: "terbayar", width: 18 },
      { header: "Dapat Dihitung", key: "calculable", width: 14 },
      { header: "Catatan", key: "note", width: 40 },
    ];
    styleHeaderRow(kprSheet);
    addSkemaRows(kprSheet, report.kpr);
    formatCurrencyColumns(kprSheet, [3]);

    const cashSheet = workbook.addWorksheet("Skema Cash Bertahap");
    cashSheet.columns = [
      { header: "Key", key: "key", width: 24 },
      { header: "Kategori", key: "label", width: 30 },
      { header: "Terbayar", key: "terbayar", width: 18 },
      { header: "Dapat Dihitung", key: "calculable", width: 14 },
      { header: "Catatan", key: "note", width: 40 },
    ];
    styleHeaderRow(cashSheet);
    addSkemaRows(cashSheet, report.cashBertahap);
    formatCurrencyColumns(cashSheet, [3]);

    const itemsSheet = workbook.addWorksheet("Detail Penjualan");
    itemsSheet.columns = [
      { header: "No Transaksi", key: "noTransaksi", width: 18 },
      { header: "Customer", key: "customer", width: 24 },
      { header: "Kavling", key: "kavling", width: 16 },
      { header: "Cara Pembayaran", key: "caraPembayaran", width: 18 },
      { header: "Pembiayaan", key: "pembiayaan", width: 16 },
      { header: "Booking Fee", key: "bookingFee", width: 16 },
      { header: "DP", key: "dp", width: 16 },
      { header: "Cicilan Cash Bertahap", key: "cicilanCash", width: 20 },
      { header: "Cicilan DP", key: "cicilanDp", width: 16 },
      { header: "Cicilan Rumah", key: "cicilanRumah", width: 16 },
      { header: "DP KPR", key: "dpKpr", width: 16 },
      { header: "Cicilan KPR", key: "cicilanKpr", width: 16 },
      { header: "Total Terima", key: "totalTerima", width: 18 },
    ];
    styleHeaderRow(itemsSheet);
    report.items.forEach((item) => {
      itemsSheet.addRow({
        noTransaksi: item.noTransaksi,
        customer: item.customerNama,
        kavling: item.kavlingLabel,
        caraPembayaran: item.caraPembayaran ?? "-",
        pembiayaan: item.pembiayaan ?? "-",
        bookingFee: item.bookingFee,
        dp: item.dp,
        cicilanCash: item.cicilanCashBertahap,
        cicilanDp: item.cicilanDp,
        cicilanRumah: item.cicilanRumah,
        dpKpr: item.dpKpr,
        cicilanKpr: item.cicilanKpr,
        totalTerima: item.totalTerima,
      });
    });
    formatCurrencyColumns(
      itemsSheet,
      [6, 7, 8, 9, 10, 11, 12, 13],
    );

    return Buffer.from(await workbook.xlsx.writeBuffer());
  }
}
