import ExcelJS from "exceljs";
import type { GetRekapPembayaranReportUseCase } from "./GetRekapPembayaranReportUseCase.js";
import type {
  RekapPembayaranBucketDTO,
  RekapPembayaranReportFilterDTO,
} from "../../../domain/dtos/RekapPembayaranReportDTO.js";
import {
  formatCurrencyColumns,
  formatIntegerColumns,
  styleHeaderRow,
  sumNumbers,
} from "./excelReportHelpers.js";

const bucketTerbayar = (bucket: RekapPembayaranBucketDTO): number =>
  sumNumbers(bucket.terbayar);

export class ExportRekapPembayaranReportUseCase {
  constructor(
    private readonly getRekapPembayaranReportUseCase: GetRekapPembayaranReportUseCase,
  ) {}

  async execute(filters: RekapPembayaranReportFilterDTO): Promise<Buffer> {
    const report = await this.getRekapPembayaranReportUseCase.execute(filters, {
      allRows: true,
    });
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
      { metrik: "Total Harga Jual", nilai: s.totalHargaJual },
      { metrik: "Total DP", nilai: s.totalDp },
      { metrik: "Total Sisa Pembayaran", nilai: s.totalSisaPembayaran },
      { metrik: "Total DP Terbayar", nilai: s.totalDpTerbayar },
      { metrik: "Total Cicilan Terbayar", nilai: s.totalCicilanTerbayar },
    ]);
    formatIntegerColumns(summarySheet, [2], { fromRow: 2, toRow: 2 });
    formatCurrencyColumns(summarySheet, [2], { fromRow: 3, toRow: 7 });

    const itemsSheet = workbook.addWorksheet("Rekap Pembayaran");
    itemsSheet.columns = [
      { header: "No Transaksi", key: "noTransaksi", width: 18 },
      { header: "Customer", key: "customer", width: 24 },
      { header: "Kavling", key: "kavling", width: 16 },
      { header: "Perumahan", key: "perumahan", width: 22 },
      { header: "Blok", key: "blok", width: 8 },
      { header: "Nomor Unit", key: "nomorUnit", width: 10 },
      { header: "Harga Jual", key: "hargaJual", width: 16 },
      { header: "Booking Utama", key: "bookingUtama", width: 16 },
      { header: "Booking Terbayar", key: "bookingTerbayar", width: 16 },
      { header: "DP Utama", key: "dpUtama", width: 16 },
      { header: "DP Terbayar", key: "dpTerbayar", width: 16 },
      {
        header: "Cicilan Cash Bertahap Utama",
        key: "cicilanCashUtama",
        width: 22,
      },
      {
        header: "Cicilan Cash Bertahap Terbayar",
        key: "cicilanCashTerbayar",
        width: 22,
      },
      {
        header: "Cicilan Pencairan KPR Utama",
        key: "cicilanKprUtama",
        width: 22,
      },
      {
        header: "Cicilan Pencairan KPR Terbayar",
        key: "cicilanKprTerbayar",
        width: 22,
      },
      { header: "Biaya Notaris Utama", key: "notarisUtama", width: 18 },
      { header: "Biaya Notaris Terbayar", key: "notarisTerbayar", width: 18 },
      { header: "BPHTB Utama", key: "bphtbUtama", width: 16 },
      { header: "BPHTB Terbayar", key: "bphtbTerbayar", width: 16 },
      { header: "PPh Utama", key: "pphUtama", width: 16 },
      { header: "PPh Terbayar", key: "pphTerbayar", width: 16 },
      { header: "Biaya KPR Utama", key: "biayaKprUtama", width: 16 },
      { header: "Biaya KPR Terbayar", key: "biayaKprTerbayar", width: 16 },
      { header: "Biaya Appraisal Utama", key: "appraisalUtama", width: 18 },
      {
        header: "Biaya Appraisal Terbayar",
        key: "appraisalTerbayar",
        width: 18,
      },
      { header: "Material Utama", key: "materialUtama", width: 16 },
      { header: "Material Terbayar", key: "materialTerbayar", width: 16 },
      { header: "Upah Utama", key: "upahUtama", width: 16 },
      { header: "Upah Terbayar", key: "upahTerbayar", width: 16 },
      { header: "Marketing Fee Utama", key: "marketingUtama", width: 18 },
      {
        header: "Marketing Fee Terbayar",
        key: "marketingTerbayar",
        width: 18,
      },
      { header: "Closing Fee Utama", key: "closingUtama", width: 18 },
      { header: "Closing Fee Terbayar", key: "closingTerbayar", width: 18 },
      { header: "Potongan PPh Utama", key: "potonganUtama", width: 18 },
      { header: "Potongan PPh Terbayar", key: "potonganTerbayar", width: 18 },
      { header: "Net Setelah PPh Utama", key: "netUtama", width: 18 },
      { header: "Net Setelah PPh Terbayar", key: "netTerbayar", width: 18 },
    ];
    styleHeaderRow(itemsSheet);
    report.items.forEach((item) => {
      const p = item.pemasukan;
      const n = item.pengeluaranNotaris;
      const b = item.pengeluaranBank;
      const pr = item.pengeluaranProyek;
      const m = item.marketing;
      itemsSheet.addRow({
        noTransaksi: item.noTransaksi,
        customer: item.customerNama,
        kavling: item.kavlingLabel,
        perumahan: item.perumahanNama,
        blok: item.blok,
        nomorUnit: item.nomorUnit,
        hargaJual: item.hargaJual,
        bookingUtama: p.booking.utama,
        bookingTerbayar: bucketTerbayar(p.booking),
        dpUtama: p.dp.utama,
        dpTerbayar: bucketTerbayar(p.dp),
        cicilanCashUtama: p.cicilanCashBertahap.utama,
        cicilanCashTerbayar: bucketTerbayar(p.cicilanCashBertahap),
        cicilanKprUtama: p.cicilanPencairanKpr.utama,
        cicilanKprTerbayar: bucketTerbayar(p.cicilanPencairanKpr),
        notarisUtama: n.biayaNotaris.utama,
        notarisTerbayar: bucketTerbayar(n.biayaNotaris),
        bphtbUtama: n.bphtb.utama,
        bphtbTerbayar: bucketTerbayar(n.bphtb),
        pphUtama: n.pph.utama,
        pphTerbayar: bucketTerbayar(n.pph),
        biayaKprUtama: b.biayaKpr.utama,
        biayaKprTerbayar: bucketTerbayar(b.biayaKpr),
        appraisalUtama: b.biayaAppraisal.utama,
        appraisalTerbayar: bucketTerbayar(b.biayaAppraisal),
        materialUtama: pr.material.utama,
        materialTerbayar: bucketTerbayar(pr.material),
        upahUtama: pr.upah.utama,
        upahTerbayar: bucketTerbayar(pr.upah),
        marketingUtama: m.marketingFee.utama,
        marketingTerbayar: bucketTerbayar(m.marketingFee),
        closingUtama: m.closingFee.utama,
        closingTerbayar: bucketTerbayar(m.closingFee),
        potonganUtama: m.potonganPph.utama,
        potonganTerbayar: bucketTerbayar(m.potonganPph),
        netUtama: m.netSetelahPotonganPph.utama,
        netTerbayar: bucketTerbayar(m.netSetelahPotonganPph),
      });
    });
    formatCurrencyColumns(
      itemsSheet,
      Array.from({ length: 31 }, (_, index) => index + 7),
    );

    return Buffer.from(await workbook.xlsx.writeBuffer());
  }
}
