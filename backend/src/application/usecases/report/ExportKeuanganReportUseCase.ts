import ExcelJS from "exceljs";
import type { GetKeuanganReportUseCase } from "./GetKeuanganReportUseCase.js";
import type { KeuanganReportFilterDTO } from "../../../domain/dtos/KeuanganReportDTO.js";
import {
  formatCurrencyColumns,
  styleHeaderRow,
} from "./excelReportHelpers.js";

export class ExportKeuanganReportUseCase {
  constructor(
    private readonly getKeuanganReportUseCase: GetKeuanganReportUseCase,
  ) {}

  async execute(filters: KeuanganReportFilterDTO): Promise<Buffer> {
    const report = await this.getKeuanganReportUseCase.execute(filters);
    const workbook = new ExcelJS.Workbook();

    const summarySheet = workbook.addWorksheet("Ringkasan");
    summarySheet.columns = [
      { header: "Metrik", key: "metrik", width: 32 },
      { header: "Nilai", key: "nilai", width: 24 },
    ];
    styleHeaderRow(summarySheet);
    const s = report.summary;
    summarySheet.addRows([
      { metrik: "Total Masuk", nilai: s.totalMasuk },
      { metrik: "Total Keluar", nilai: s.totalKeluar },
      { metrik: "Total Menunggu Keluar", nilai: s.totalMenungguKeluar },
      { metrik: "SPK Keluar", nilai: s.spkKeluar },
      { metrik: "Notaris Keluar", nilai: s.notarisKeluar },
      { metrik: "KPR Keluar", nilai: s.kprKeluar },
      {
        metrik: "BSI CMS Sudah Dilaporkan",
        nilai: s.bsiCmsSudahDilaporkan,
      },
      {
        metrik: "BSI CMS Belum Dilaporkan",
        nilai: s.bsiCmsBelumDilaporkan,
      },
      { metrik: "Arus Kas Bersih", nilai: s.arusKasBersih },
    ]);
    formatCurrencyColumns(summarySheet, [2], { fromRow: 2, toRow: 10 });

    const arusSheet = workbook.addWorksheet("Arus Kas Bulanan");
    arusSheet.columns = [
      { header: "Bulan", key: "bulan", width: 12 },
      { header: "Label Bulan", key: "bulanLabel", width: 20 },
      { header: "Masuk", key: "masuk", width: 18 },
      { header: "Keluar", key: "keluar", width: 18 },
    ];
    styleHeaderRow(arusSheet);
    report.arusKasBulanan.forEach((row) => {
      arusSheet.addRow({
        bulan: row.bulan,
        bulanLabel: row.bulanLabel,
        masuk: row.masuk,
        keluar: row.keluar,
      });
    });
    formatCurrencyColumns(arusSheet, [3, 4]);

    const kategoriSheet = workbook.addWorksheet("Per Kategori");
    kategoriSheet.columns = [
      { header: "Kategori", key: "kategori", width: 18 },
      { header: "Label", key: "label", width: 26 },
      { header: "Sudah Dibayar", key: "sudahDibayar", width: 18 },
      {
        header: "Menunggu Pembayaran",
        key: "menungguPembayaran",
        width: 20,
      },
      {
        header: "BSI Belum Dilaporkan",
        key: "bsiBelumDilaporkan",
        width: 20,
      },
    ];
    styleHeaderRow(kategoriSheet);
    report.byKategori.forEach((row) => {
      kategoriSheet.addRow({
        kategori: row.kategori,
        label: row.label,
        sudahDibayar: row.sudahDibayar,
        menungguPembayaran: row.menungguPembayaran,
        bsiBelumDilaporkan: row.bsiBelumDilaporkan,
      });
    });
    formatCurrencyColumns(kategoriSheet, [3, 4, 5]);

    const pengeluaranSheet = workbook.addWorksheet("Pengeluaran");
    pengeluaranSheet.columns = [
      { header: "Kategori", key: "kategori", width: 12 },
      { header: "Jenis", key: "jenis", width: 22 },
      { header: "Label Jenis", key: "jenisLabel", width: 26 },
      { header: "Nominal", key: "nominal", width: 18 },
      { header: "Status", key: "status", width: 20 },
      {
        header: "Tanggal Pembayaran",
        key: "tanggalPembayaran",
        width: 18,
      },
      { header: "BSI CMS Dilaporkan", key: "bsiCms", width: 18 },
      { header: "Referensi", key: "referensi", width: 22 },
      { header: "Sublabel", key: "sublabel", width: 24 },
    ];
    styleHeaderRow(pengeluaranSheet);
    report.pengeluaran.forEach((row) => {
      pengeluaranSheet.addRow({
        kategori: row.kategori,
        jenis: row.jenis,
        jenisLabel: row.jenisLabel,
        nominal: row.nominal,
        status: row.status,
        tanggalPembayaran: row.tanggalPembayaran ?? "-",
        bsiCms: row.bsiCmsDilaporkan ? "Ya" : "Tidak",
        referensi: row.referensi,
        sublabel: row.sublabel ?? "-",
      });
    });
    formatCurrencyColumns(pengeluaranSheet, [4]);

    const pemasukanSheet = workbook.addWorksheet("Pemasukan");
    pemasukanSheet.columns = [
      { header: "No Tagihan", key: "noTagihan", width: 18 },
      { header: "Tujuan", key: "tujuan", width: 16 },
      { header: "Label Tujuan", key: "tujuanLabel", width: 22 },
      { header: "Nominal", key: "nominal", width: 18 },
      { header: "Tanggal Lunas", key: "tanggalLunas", width: 14 },
      { header: "Customer", key: "customer", width: 24 },
      { header: "Kavling", key: "kavling", width: 16 },
    ];
    styleHeaderRow(pemasukanSheet);
    report.pemasukan.forEach((row) => {
      pemasukanSheet.addRow({
        noTagihan: row.noTagihan,
        tujuan: row.tujuan,
        tujuanLabel: row.tujuanLabel,
        nominal: row.nominal,
        tanggalLunas: row.tanggalLunas,
        customer: row.customerNama,
        kavling: row.kavlingLabel,
      });
    });
    formatCurrencyColumns(pemasukanSheet, [4]);

    return Buffer.from(await workbook.xlsx.writeBuffer());
  }
}
