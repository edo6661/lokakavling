import ExcelJS from "exceljs";
import type { GetPenjualanReportUseCase } from "./GetPenjualanReportUseCase.js";
import type { PenjualanReportFilterDTO } from "../../../domain/dtos/PenjualanReportDTO.js";
import {
  formatCurrencyColumns,
  formatIntegerColumns,
  styleHeaderRow,
} from "./excelReportHelpers.js";

export class ExportPenjualanReportUseCase {
  constructor(
    private readonly getPenjualanReportUseCase: GetPenjualanReportUseCase,
  ) {}

  async execute(filters: PenjualanReportFilterDTO): Promise<Buffer> {
    const report = await this.getPenjualanReportUseCase.execute(filters);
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
      { metrik: "Total Nilai Penjualan", nilai: s.totalNilaiPenjualan },
      { metrik: "Total Terbayar", nilai: s.totalTerbayar },
      { metrik: "Total Piutang", nilai: s.totalPiutang },
      { metrik: "Tagihan Jatuh Tempo", nilai: s.tagihanJatuhTempo },
      {
        metrik: "Tagihan Menunggu Konfirmasi",
        nilai: s.tagihanMenungguKonfirmasi,
      },
      { metrik: "Persentase Koleksi (%)", nilai: s.persentaseKoleksi },
    ]);
    formatIntegerColumns(summarySheet, [2], { fromRow: 2, toRow: 5 });
    formatCurrencyColumns(summarySheet, [2], { fromRow: 3, toRow: 5 });
    formatIntegerColumns(summarySheet, [2], { fromRow: 6, toRow: 8 });

    const itemsSheet = workbook.addWorksheet("Penjualan");
    itemsSheet.columns = [
      { header: "No Transaksi", key: "noTransaksi", width: 18 },
      { header: "Tanggal", key: "tanggal", width: 12 },
      { header: "Status", key: "status", width: 14 },
      { header: "Cara Pembayaran", key: "caraPembayaran", width: 18 },
      { header: "Customer", key: "customer", width: 24 },
      { header: "Agent", key: "agent", width: 20 },
      { header: "Perumahan", key: "perumahan", width: 22 },
      { header: "Blok", key: "blok", width: 8 },
      { header: "Nomor Unit", key: "nomorUnit", width: 10 },
      { header: "Kavling", key: "kavling", width: 16 },
      { header: "Harga Jual", key: "hargaJual", width: 16 },
      { header: "Total Tagihan", key: "totalTagihan", width: 16 },
      { header: "Total Terbayar", key: "totalTerbayar", width: 16 },
      { header: "Total Piutang", key: "totalPiutang", width: 16 },
      { header: "Persentase Terbayar (%)", key: "persentase", width: 18 },
      { header: "Tagihan Lunas", key: "lunas", width: 12 },
      { header: "Tagihan Belum", key: "belum", width: 12 },
    ];
    styleHeaderRow(itemsSheet);
    report.items.forEach((item) => {
      itemsSheet.addRow({
        noTransaksi: item.noTransaksi,
        tanggal: item.tanggal,
        status: item.status,
        caraPembayaran: item.caraPembayaran ?? "-",
        customer: item.customerNama,
        agent: item.agentNama ?? "-",
        perumahan: item.perumahanNama,
        blok: item.blok,
        nomorUnit: item.nomorUnit,
        kavling: item.kavlingLabel,
        hargaJual: item.hargaJual,
        totalTagihan: item.totalTagihan,
        totalTerbayar: item.totalTerbayar,
        totalPiutang: item.totalPiutang,
        persentase: item.persentaseTerbayar,
        lunas: item.jumlahTagihanLunas,
        belum: item.jumlahTagihanBelum,
      });
    });
    formatCurrencyColumns(itemsSheet, [11, 12, 13, 14]);
    formatIntegerColumns(itemsSheet, [15, 16, 17]);

    const tagihanSheet = workbook.addWorksheet("Rincian Tagihan");
    tagihanSheet.columns = [
      { header: "No Transaksi", key: "noTransaksi", width: 18 },
      { header: "Customer", key: "customer", width: 24 },
      { header: "No Tagihan", key: "noTagihan", width: 18 },
      { header: "Tujuan", key: "tujuan", width: 18 },
      { header: "Nominal", key: "nominal", width: 16 },
      { header: "Jatuh Tempo", key: "jatuhTempo", width: 12 },
      { header: "Status", key: "status", width: 12 },
      { header: "Hari Terlambat", key: "hariTerlambat", width: 14 },
    ];
    styleHeaderRow(tagihanSheet);
    report.items.forEach((item) => {
      item.tagihan.forEach((tagihan) => {
        tagihanSheet.addRow({
          noTransaksi: item.noTransaksi,
          customer: item.customerNama,
          noTagihan: tagihan.noTagihan,
          tujuan: tagihan.tujuanLabel,
          nominal: tagihan.nominal,
          jatuhTempo: tagihan.jatuhTempo,
          status: tagihan.status,
          hariTerlambat: tagihan.hariTerlambat,
        });
      });
    });
    formatCurrencyColumns(tagihanSheet, [5]);
    formatIntegerColumns(tagihanSheet, [8]);

    const agingSheet = workbook.addWorksheet("Aging Piutang");
    agingSheet.columns = [
      { header: "Bucket", key: "bucket", width: 18 },
      { header: "Label", key: "label", width: 24 },
      { header: "Jumlah Tagihan", key: "jumlahTagihan", width: 16 },
      { header: "Total Nominal", key: "totalNominal", width: 18 },
    ];
    styleHeaderRow(agingSheet);
    report.aging.forEach((row) => {
      agingSheet.addRow({
        bucket: row.bucket,
        label: row.label,
        jumlahTagihan: row.jumlahTagihan,
        totalNominal: row.totalNominal,
      });
    });
    formatIntegerColumns(agingSheet, [3]);
    formatCurrencyColumns(agingSheet, [4]);

    const statusSheet = workbook.addWorksheet("Per Status");
    statusSheet.columns = [
      { header: "Status", key: "status", width: 18 },
      { header: "Label", key: "label", width: 20 },
      { header: "Jumlah", key: "count", width: 12 },
      { header: "Nominal", key: "nominal", width: 18 },
    ];
    styleHeaderRow(statusSheet);
    report.byStatus.forEach((row) => {
      statusSheet.addRow({
        status: row.status,
        label: row.label,
        count: row.count,
        nominal: row.nominal,
      });
    });
    formatIntegerColumns(statusSheet, [3]);
    formatCurrencyColumns(statusSheet, [4]);

    const blokSheet = workbook.addWorksheet("Per Blok");
    blokSheet.columns = [
      { header: "Blok", key: "blok", width: 12 },
      { header: "Jumlah", key: "count", width: 12 },
      { header: "Nominal", key: "nominal", width: 18 },
    ];
    styleHeaderRow(blokSheet);
    report.byBlok.forEach((row) => {
      blokSheet.addRow({
        blok: row.blok,
        count: row.count,
        nominal: row.nominal,
      });
    });
    formatIntegerColumns(blokSheet, [2]);
    formatCurrencyColumns(blokSheet, [3]);

    return Buffer.from(await workbook.xlsx.writeBuffer());
  }
}
