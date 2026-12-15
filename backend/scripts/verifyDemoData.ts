import * as fs from "fs";
import * as path from "path";
import { PrismaClient } from "@prisma/client";
import { getUploadRoot } from "../src/infrastructure/external/LocalStorageService.js";

const prisma = new PrismaClient();

const FILE_COLUMNS: [string, string][] = [
  ["penjualan", "file_spr"], ["penjualan", "file_bukti_booking"], ["penjualan", "file_bukti_dp"],
  ["tagihan", "file_bukti"], ["tagihan", "file_bukti_refund"],
  ["customers", "file_ktp"], ["customers", "file_kk"], ["customers", "file_npwp"],
  ["progress_penjualan", "file_sp3k"], ["progress_penjualan", "file_ppjb"], ["progress_penjualan", "file_ajb"],
  ["progress_penjualan", "file_bast"], ["progress_penjualan", "file_salinan_ajb"],
  ["progress_penjualan", "file_surat_pernyataan_akad_kredit"],
  ["kode_billing_pph", "file_billing"], ["kode_billing_pph", "file_bukti_bayar"],
  ["suket_pph", "file_suket"], ["faktur_pajak_ppn", "file_faktur"],
  ["notaris_pembayaran", "bukti_pembayaran"], ["bank_kpr_pembayaran", "bukti_pembayaran"],
  ["spk", "file_spk"], ["spk", "file_rab"],
  ["spk_pembayaran", "bukti_pembayaran"], ["spk_pembayaran_kasbon_baris", "foto_bon"],
  ["agent_pencairan", "file_invoice"], ["agent_pencairan", "bukti_pembayaran"],
  ["fee_agent", "booking_bukti"], ["fee_agent", "closing_bukti"], ["fee_agent", "marketing_bukti"],
  ["perusahaan_agents", "akte"], ["perumahan", "logo"],
  ["kavling", "file_pbg"], ["kavling", "file_sertifikat_tanah"], ["kavling", "file_nop_pbb"],
  ["tukang", "file_ktp"], ["agents", "file_ktp"],
];

async function main() {
  const root = getUploadRoot();
  let checked = 0;
  const missing: string[] = [];

  for (const [table, col] of FILE_COLUMNS) {
    const rows = await prisma.$queryRawUnsafe<{ v: string }[]>(
      `SELECT \`${col}\` AS v FROM \`${table}\` WHERE \`${col}\` IS NOT NULL`,
    );
    for (const { v } of rows) {
      checked++;
      const rel = v.replace(/^\/uploads\//, "");
      if (!v.startsWith("/uploads/") || !fs.existsSync(path.join(root, rel))) {
        missing.push(`${table}.${col} -> ${v}`);
      }
    }
  }
  // JSON columns
  for (const [table, col] of [["tahapan_proyek", "foto"], ["tagihan", "file_buktiList".replace("file_buktiList", "file_bukti_list")]]) {
    const rows = await prisma.$queryRawUnsafe<{ v: unknown }[]>(
      `SELECT \`${col}\` AS v FROM \`${table}\` WHERE \`${col}\` IS NOT NULL`,
    );
    for (const { v } of rows) {
      const arr: string[] = typeof v === "string" ? JSON.parse(v) : (v as string[]);
      for (const u of arr) {
        checked++;
        if (!fs.existsSync(path.join(root, u.replace(/^\/uploads\//, "")))) missing.push(`${table}.${col} -> ${u}`);
      }
    }
  }

  console.log(`File URLs checked: ${checked}, missing: ${missing.length}`);
  missing.forEach((m) => console.log("  MISSING", m));

  const q = async (label: string, sql: string) => {
    const r = await prisma.$queryRawUnsafe<{ c: bigint }[]>(sql);
    console.log(`${label}: ${Number(r[0].c)}`);
  };
  await q("penjualan eligible tanpa fee_agent (harus 0)", "SELECT COUNT(*) c FROM penjualan p LEFT JOIN fee_agent f ON f.penjualan_id=p.id WHERE p.agent_id IS NOT NULL AND f.id IS NULL");
  await q("spk PENDING", "SELECT COUNT(*) c FROM spk WHERE status_approval='PENDING'");
  await q("spk REJECTED", "SELECT COUNT(*) c FROM spk WHERE status_approval='REJECTED'");
  await q("spk_pembayaran MENUNGGU_PERSETUJUAN", "SELECT COUNT(*) c FROM spk_pembayaran WHERE status='MENUNGGU_PERSETUJUAN'");
  await q("spk_pembayaran MENUNGGU_APPROVAL_ADMIN", "SELECT COUNT(*) c FROM spk_pembayaran WHERE status='MENUNGGU_APPROVAL_ADMIN'");
  await q("UPAH SUDAH_DIBAYAR bulan berjalan", "SELECT COUNT(*) c FROM spk_pembayaran WHERE jenis='UPAH' AND status='SUDAH_DIBAYAR' AND YEAR(tanggal_pembayaran)=YEAR(CURDATE()) AND MONTH(tanggal_pembayaran)=MONTH(CURDATE())");
  await q("riwayat_ganti_kavling", "SELECT COUNT(*) c FROM riwayat_ganti_kavling");
  await q("pengajuan_batal PENDING", "SELECT COUNT(*) c FROM pengajuan_batal WHERE status='PENDING'");
  await q("tagihan overdue", "SELECT COUNT(*) c FROM tagihan WHERE status='Belum Bayar' AND jatuh_tempo < CURDATE()");
  await q("tagihan is_refunded", "SELECT COUNT(*) c FROM tagihan WHERE is_refunded=1");

  const notifs = await prisma.notification.findMany({ select: { linkPath: true } });
  console.log("notification link_path:", [...new Set(notifs.map((n) => n.linkPath))].join(", "));
  if (missing.length) process.exitCode = 1;
}

main().finally(() => prisma.$disconnect());
