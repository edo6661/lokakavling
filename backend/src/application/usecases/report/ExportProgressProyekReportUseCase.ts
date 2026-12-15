import ExcelJS from "exceljs";
import type { GetProgressProyekReportUseCase } from "./GetProgressProyekReportUseCase.js";
import type { ProgressProyekReportFilterDTO } from "../../../domain/dtos/ProgressProyekReportDTO.js";
import {
  formatIntegerColumns,
  styleHeaderRow,
} from "./excelReportHelpers.js";

export class ExportProgressProyekReportUseCase {
  constructor(
    private readonly getProgressProyekReportUseCase: GetProgressProyekReportUseCase,
  ) {}

  async execute(filters: ProgressProyekReportFilterDTO): Promise<Buffer> {
    const report = await this.getProgressProyekReportUseCase.execute(filters);
    const workbook = new ExcelJS.Workbook();

    const summarySheet = workbook.addWorksheet("Ringkasan");
    summarySheet.columns = [
      { header: "Metrik", key: "metrik", width: 32 },
      { header: "Nilai", key: "nilai", width: 18 },
    ];
    styleHeaderRow(summarySheet);
    const s = report.summary;
    summarySheet.addRows([
      { metrik: "Total Unit", nilai: s.totalUnit },
      { metrik: "Rata-rata Progress (%)", nilai: s.rataRataProgress },
      { metrik: "Unit Selesai", nilai: s.unitSelesai },
      { metrik: "Unit Proses", nilai: s.unitProses },
      { metrik: "Unit Belum Mulai", nilai: s.unitBelumMulai },
      { metrik: "Unit Terlambat", nilai: s.unitTerlambat },
    ]);
    formatIntegerColumns(summarySheet, [2], { fromRow: 2, toRow: 7 });

    const infraSummarySheet = workbook.addWorksheet("Ringkasan Infra");
    infraSummarySheet.columns = [
      { header: "Metrik", key: "metrik", width: 32 },
      { header: "Nilai", key: "nilai", width: 18 },
    ];
    styleHeaderRow(infraSummarySheet);
    const si = report.infraSummary;
    infraSummarySheet.addRows([
      { metrik: "Total SPK Infra", nilai: si.totalSpk },
      { metrik: "Rata-rata Progress (%)", nilai: si.rataRataProgress },
      { metrik: "SPK Selesai", nilai: si.spkSelesai },
      { metrik: "SPK Proses", nilai: si.spkProses },
      { metrik: "SPK Belum Mulai", nilai: si.spkBelumMulai },
      { metrik: "SPK Terlambat", nilai: si.spkTerlambat },
    ]);
    formatIntegerColumns(infraSummarySheet, [2], { fromRow: 2, toRow: 7 });

    const blokSheet = workbook.addWorksheet("Per Blok");
    blokSheet.columns = [
      { header: "Blok", key: "blok", width: 12 },
      { header: "Total Unit", key: "totalUnit", width: 12 },
      { header: "Rata-rata Progress (%)", key: "rataRata", width: 18 },
      { header: "Selesai", key: "selesai", width: 10 },
      { header: "Proses", key: "proses", width: 10 },
      { header: "Belum Mulai", key: "belumMulai", width: 12 },
    ];
    styleHeaderRow(blokSheet);
    report.byBlok.forEach((row) => {
      blokSheet.addRow({
        blok: row.blok,
        totalUnit: row.totalUnit,
        rataRata: row.rataRataProgress,
        selesai: row.selesai,
        proses: row.proses,
        belumMulai: row.belumMulai,
      });
    });
    formatIntegerColumns(blokSheet, [2, 3, 4, 5, 6]);

    const spkSheet = workbook.addWorksheet("Per SPK");
    spkSheet.columns = [
      { header: "No SPK", key: "noSpk", width: 20 },
      { header: "Judul Pekerjaan", key: "judul", width: 28 },
      { header: "Mandor", key: "mandor", width: 20 },
      { header: "Total Unit", key: "totalUnit", width: 12 },
      { header: "Rata-rata Progress (%)", key: "rataRata", width: 18 },
      { header: "Selesai", key: "selesai", width: 10 },
      { header: "Proses", key: "proses", width: 10 },
    ];
    styleHeaderRow(spkSheet);
    report.bySpk.forEach((row) => {
      spkSheet.addRow({
        noSpk: row.noSpk,
        judul: row.judulPekerjaan,
        mandor: row.mandor.username,
        totalUnit: row.totalUnit,
        rataRata: row.rataRataProgress,
        selesai: row.selesai,
        proses: row.proses,
      });
    });
    formatIntegerColumns(spkSheet, [4, 5, 6, 7]);

    const unitSheet = workbook.addWorksheet("Unit");
    unitSheet.columns = [
      { header: "Perumahan", key: "perumahan", width: 22 },
      { header: "Blok", key: "blok", width: 8 },
      { header: "Nomor Unit", key: "nomorUnit", width: 10 },
      { header: "Customer", key: "customer", width: 24 },
      { header: "Status Penjualan", key: "status", width: 16 },
      { header: "No SPK", key: "noSpk", width: 20 },
      { header: "Judul Pekerjaan", key: "judul", width: 28 },
      { header: "Mandor", key: "mandor", width: 20 },
      { header: "Progress (%)", key: "progress", width: 14 },
      { header: "Tahap Terakhir", key: "tahapTerakhir", width: 24 },
      { header: "Jumlah Tahapan", key: "jumlahTahapan", width: 14 },
      { header: "Terlambat", key: "isLate", width: 12 },
    ];
    styleHeaderRow(unitSheet);
    report.items.forEach((row) => {
      unitSheet.addRow({
        perumahan: row.perumahanNama,
        blok: row.blok,
        nomorUnit: row.nomorUnit,
        customer: row.customerNama,
        status: row.penjualanStatus,
        noSpk: row.noSpk ?? "-",
        judul: row.judulPekerjaan ?? "-",
        mandor: row.mandor?.username ?? "-",
        progress: row.progress,
        tahapTerakhir: row.tahapTerakhir || "-",
        jumlahTahapan: row.jumlahTahapan,
        isLate: row.isLate ? "Ya" : "Tidak",
      });
    });
    formatIntegerColumns(unitSheet, [9, 11]);

    const tahapanUnitSheet = workbook.addWorksheet("Tahapan Unit");
    tahapanUnitSheet.columns = [
      { header: "Perumahan", key: "perumahan", width: 22 },
      { header: "Kavling", key: "kavling", width: 16 },
      { header: "No SPK", key: "noSpk", width: 20 },
      { header: "Nama Tahapan", key: "namaTahapan", width: 26 },
      { header: "Kategori", key: "kategori", width: 16 },
      { header: "Persentase (%)", key: "persentase", width: 14 },
      { header: "Deskripsi", key: "deskripsi", width: 32 },
      { header: "Tanggal", key: "tanggal", width: 12 },
      { header: "Dilaporkan Oleh", key: "reportedBy", width: 20 },
    ];
    styleHeaderRow(tahapanUnitSheet);
    report.items.forEach((item) => {
      item.tahapan.forEach((tahapan) => {
        tahapanUnitSheet.addRow({
          perumahan: item.perumahanNama,
          kavling: `${item.blok}-${item.nomorUnit}`,
          noSpk: item.noSpk ?? "-",
          namaTahapan: tahapan.namaTahapan,
          kategori: tahapan.kategori ?? "-",
          persentase: tahapan.persentase,
          deskripsi: tahapan.deskripsi ?? "-",
          tanggal: tahapan.tanggal,
          reportedBy: tahapan.reportedBy ?? "-",
        });
      });
    });
    formatIntegerColumns(tahapanUnitSheet, [6]);

    const infraSheet = workbook.addWorksheet("Infra");
    infraSheet.columns = [
      { header: "No SPK", key: "noSpk", width: 20 },
      { header: "Judul Pekerjaan", key: "judul", width: 28 },
      { header: "Zona", key: "zona", width: 18 },
      { header: "Mandor", key: "mandor", width: 20 },
      { header: "Progress (%)", key: "progress", width: 14 },
      { header: "Jumlah Pekerjaan", key: "jumlahPekerjaan", width: 16 },
      { header: "Pekerjaan Selesai", key: "pekerjaanSelesai", width: 16 },
      { header: "Tahap Terakhir", key: "tahapTerakhir", width: 24 },
      { header: "Terlambat", key: "isLate", width: 12 },
      { header: "Jatuh Tempo", key: "jatuhTempo", width: 12 },
    ];
    styleHeaderRow(infraSheet);
    report.infraItems.forEach((row) => {
      infraSheet.addRow({
        noSpk: row.noSpk,
        judul: row.judulPekerjaan,
        zona: row.zonaNama ?? "-",
        mandor: row.mandor.username,
        progress: row.progress,
        jumlahPekerjaan: row.jumlahPekerjaan,
        pekerjaanSelesai: row.pekerjaanSelesai,
        tahapTerakhir: row.tahapTerakhir || "-",
        isLate: row.isLate ? "Ya" : "Tidak",
        jatuhTempo: row.jatuhTempo ?? "-",
      });
    });
    formatIntegerColumns(infraSheet, [5, 6, 7]);

    const tahapanInfraSheet = workbook.addWorksheet("Tahapan Infra");
    tahapanInfraSheet.columns = [
      { header: "No SPK", key: "noSpk", width: 20 },
      { header: "Nama Tahapan", key: "namaTahapan", width: 26 },
      { header: "Kategori", key: "kategori", width: 16 },
      { header: "Persentase (%)", key: "persentase", width: 14 },
      { header: "Deskripsi", key: "deskripsi", width: 32 },
      { header: "Tanggal", key: "tanggal", width: 12 },
      { header: "Dilaporkan Oleh", key: "reportedBy", width: 20 },
    ];
    styleHeaderRow(tahapanInfraSheet);
    report.infraItems.forEach((item) => {
      item.tahapan.forEach((tahapan) => {
        tahapanInfraSheet.addRow({
          noSpk: item.noSpk,
          namaTahapan: tahapan.namaTahapan,
          kategori: tahapan.kategori ?? "-",
          persentase: tahapan.persentase,
          deskripsi: tahapan.deskripsi ?? "-",
          tanggal: tahapan.tanggal,
          reportedBy: tahapan.reportedBy ?? "-",
        });
      });
    });
    formatIntegerColumns(tahapanInfraSheet, [4]);

    return Buffer.from(await workbook.xlsx.writeBuffer());
  }
}
