import ExcelJS from "exceljs";
import type { GetPemasukanPenjualanReportUseCase } from "./GetPemasukanPenjualanReportUseCase.js";
import type { PemasukanPenjualanReportFilterDTO } from "../../../domain/dtos/PemasukanPenjualanReportDTO.js";
import {
  formatCurrencyColumns,
  formatIntegerColumns,
  styleHeaderRow,
} from "./excelReportHelpers.js";

export class ExportPemasukanPenjualanReportUseCase {
  constructor(
    private readonly getPemasukanPenjualanReportUseCase: GetPemasukanPenjualanReportUseCase,
  ) {}

  async execute(filters: PemasukanPenjualanReportFilterDTO): Promise<Buffer> {
    const report = await this.getPemasukanPenjualanReportUseCase.execute(
      filters,
      { allRows: true },
    );
    const workbook = new ExcelJS.Workbook();

    const summarySheet = workbook.addWorksheet("Ringkasan");
    summarySheet.columns = [
      { header: "Metrik", key: "metrik", width: 32 },
      { header: "Nilai", key: "nilai", width: 24 },
    ];
    styleHeaderRow(summarySheet);
    const s = report.summary;
    summarySheet.addRows([
      { metrik: "Jumlah Penjualan", nilai: s.jumlahPenjualan },
      { metrik: "Total Booking Fee", nilai: s.totalBookingNominal },
      { metrik: "Total Booking Terbayar", nilai: s.totalBookingTerbayar },
      { metrik: "Total DP", nilai: s.totalDpNominal },
      { metrik: "Total DP Terbayar", nilai: s.totalDpTerbayar },
      { metrik: "Total Cicilan", nilai: s.totalCicilanNominal },
      { metrik: "Total Cicilan Terbayar", nilai: s.totalCicilanTerbayar },
    ]);
    formatIntegerColumns(summarySheet, [2], { fromRow: 2, toRow: 2 });
    formatCurrencyColumns(summarySheet, [2], { fromRow: 3, toRow: 8 });

    const itemsSheet = workbook.addWorksheet("Pemasukan Penjualan");
    itemsSheet.columns = [
      { header: "No Transaksi", key: "noTransaksi", width: 18 },
      { header: "Customer", key: "customer", width: 24 },
      { header: "Kavling", key: "kavling", width: 16 },
      { header: "Perumahan", key: "perumahan", width: 22 },
      { header: "Blok", key: "blok", width: 8 },
      { header: "Nomor Unit", key: "nomorUnit", width: 10 },
      { header: "Cara Pembayaran", key: "caraPembayaran", width: 18 },
      { header: "Harga Jual", key: "hargaJual", width: 16 },
      { header: "Booking Lunas", key: "bookingLunas", width: 12 },
      { header: "DP Nominal", key: "dpNominal", width: 16 },
      { header: "DP Terbayar", key: "dpTerbayar", width: 16 },
      { header: "DP Sisa", key: "dpSisa", width: 16 },
      { header: "Skema Cicilan", key: "skema", width: 14 },
      { header: "Cicilan Nominal", key: "cicilanNominal", width: 16 },
      { header: "Cicilan Terbayar", key: "cicilanTerbayar", width: 16 },
      { header: "Cicilan Sisa", key: "cicilanSisa", width: 16 },
    ];
    styleHeaderRow(itemsSheet);
    const detailSheet = workbook.addWorksheet("Detail Pembayaran");
    detailSheet.columns = [
      { header: "No Transaksi", key: "noTransaksi", width: 18 },
      { header: "Customer", key: "customer", width: 24 },
      { header: "Kategori", key: "kategori", width: 20 },
      { header: "No Tagihan", key: "noTagihan", width: 18 },
      { header: "Nominal", key: "nominal", width: 16 },
      { header: "Pembayaran", key: "pembayaran", width: 16 },
      { header: "Jatuh Tempo", key: "jatuhTempo", width: 12 },
      { header: "Status", key: "status", width: 12 },
      { header: "Diperbarui", key: "updatedAt", width: 20 },
    ];
    styleHeaderRow(detailSheet);

    report.items.forEach((item) => {
      itemsSheet.addRow({
        noTransaksi: item.noTransaksi,
        customer: item.customerNama,
        kavling: item.kavlingLabel,
        perumahan: item.perumahanNama,
        blok: item.blok,
        nomorUnit: item.nomorUnit,
        caraPembayaran: item.caraPembayaran ?? "-",
        hargaJual: item.hargaJual,
        bookingLunas:
          item.bookingLunas === null
            ? "-"
            : item.bookingLunas
              ? "Lunas"
              : "Belum",
        dpNominal: item.dp.nominal,
        dpTerbayar: item.dp.totalTerbayar,
        dpSisa: item.dp.sisa,
        skema: item.cicilan.skemaPembayaran ?? "-",
        cicilanNominal: item.cicilan.nominal,
        cicilanTerbayar: item.cicilan.totalTerbayar,
        cicilanSisa: item.cicilan.sisa,
      });

      const details = [
        ...item.dp.terbayar.map((detail) => ({
          detail,
          kategori: "DP",
        })),
        ...item.cicilan.terbayar.map((detail) => ({
          detail,
          kategori: `Cicilan ${item.cicilan.skemaPembayaran ?? ""}`.trim(),
        })),
      ];
      details.forEach(({ detail, kategori }) => {
        detailSheet.addRow({
          noTransaksi: item.noTransaksi,
          customer: item.customerNama,
          kategori,
          noTagihan: detail.noTagihan,
          nominal: detail.nominal,
          pembayaran: detail.pembayaran,
          jatuhTempo: detail.jatuhTempo,
          status: detail.status,
          updatedAt: detail.updatedAt,
        });
      });
    });
    formatCurrencyColumns(
      itemsSheet,
      [8, 10, 11, 12, 14, 15, 16],
    );
    formatCurrencyColumns(detailSheet, [5]);

    return Buffer.from(await workbook.xlsx.writeBuffer());
  }
}
