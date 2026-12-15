import * as fs from "fs";
import * as path from "path";
import PDFDocument from "pdfkit";
import sharp from "sharp";
import { getUploadRoot } from "../src/infrastructure/external/LocalStorageService.js";

export interface GenerateDemoAssetsOptions {
  reset?: boolean;
  uploadRoot?: string;
  silent?: boolean;
}

export interface GenerateDemoAssetsResult {
  created: number;
  skipped: number;
  total: number;
  uploadRoot: string;
}

function escapeXml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

async function ensureDir(dirPath: string): Promise<void> {
  await fs.promises.mkdir(dirPath, { recursive: true });
}

async function shouldWrite(filePath: string, reset: boolean): Promise<boolean> {
  if (reset) return true;
  try {
    const stat = await fs.promises.stat(filePath);
    return !stat.isFile() || stat.size === 0;
  } catch {
    return true;
  }
}

async function writeSvgAsPng(
  filePath: string,
  svg: string,
  reset: boolean,
): Promise<boolean> {
  if (!(await shouldWrite(filePath, reset))) return false;
  await ensureDir(path.dirname(filePath));
  await sharp(Buffer.from(svg)).png({ compressionLevel: 9 }).toFile(filePath);
  return true;
}

async function writeSvgAsJpeg(
  filePath: string,
  svg: string,
  reset: boolean,
): Promise<boolean> {
  if (!(await shouldWrite(filePath, reset))) return false;
  await ensureDir(path.dirname(filePath));
  await sharp(Buffer.from(svg)).jpeg({ quality: 88 }).toFile(filePath);
  return true;
}

interface PdfSpec {
  relPath: string;
  title: string;
  subtitle: string;
  docNumber: string;
  cluster: string;
  rows: [string, string][];
  notes?: string;
}

async function writePdfDocument(
  filePath: string,
  spec: PdfSpec,
  reset: boolean,
): Promise<boolean> {
  if (!(await shouldWrite(filePath, reset))) return false;
  await ensureDir(path.dirname(filePath));

  return new Promise<boolean>((resolve, reject) => {
    const doc = new PDFDocument({ size: "A4", margin: 48 });
    const stream = fs.createWriteStream(filePath);

    stream.on("finish", () => resolve(true));
    stream.on("error", reject);
    doc.on("error", reject);

    doc.pipe(stream);

    // Header band
    doc.rect(0, 0, doc.page.width, 96).fill("#0F4C3A");
    doc
      .fillColor("#FFFFFF")
      .font("Helvetica-Bold")
      .fontSize(18)
      .text("PT LOKA PROPERTI NUSANTARA", 48, 28);
    doc
      .font("Helvetica")
      .fontSize(10)
      .fillColor("#D1FAE5")
      .text(`${spec.cluster}  |  Dokumen Demo Portfolio Offline`, 48, 52);
    doc
      .font("Helvetica-Bold")
      .fontSize(10)
      .fillColor("#FDE68A")
      .text("DEMO PORTFOLIO", 420, 38, { width: 130, align: "right" });

    // Title block
    doc.moveDown(3.2);
    doc
      .fillColor("#111827")
      .font("Helvetica-Bold")
      .fontSize(16)
      .text(spec.title, 48, 120);
    doc
      .font("Helvetica")
      .fontSize(10)
      .fillColor("#4B5563")
      .text(spec.subtitle, 48, 142);
    doc
      .font("Helvetica-Bold")
      .fontSize(10)
      .fillColor("#0F4C3A")
      .text(`No. Dokumen: ${spec.docNumber}`, 48, 160);

    doc
      .moveTo(48, 182)
      .lineTo(doc.page.width - 48, 182)
      .strokeColor("#D1D5DB")
      .lineWidth(1)
      .stroke();

    // Key-value table
    let y = 198;
    const labelWidth = 175;
    const valueWidth = doc.page.width - 96 - labelWidth - 16;

    for (let i = 0; i < spec.rows.length; i++) {
      const [label, value] = spec.rows[i];
      const bg = i % 2 === 0 ? "#F9FAFB" : "#FFFFFF";
      const textHeight = Math.max(
        24,
        doc.heightOfString(value, { width: valueWidth }) + 12,
      );

      doc.rect(48, y, doc.page.width - 96, textHeight).fill(bg);
      doc
        .rect(48, y, doc.page.width - 96, textHeight)
        .strokeColor("#E5E7EB")
        .lineWidth(0.5)
        .stroke();

      doc
        .fillColor("#374151")
        .font("Helvetica-Bold")
        .fontSize(9.5)
        .text(label, 56, y + 7, { width: labelWidth - 8 });
      doc
        .fillColor("#111827")
        .font("Helvetica")
        .fontSize(9.5)
        .text(value, 56 + labelWidth, y + 7, { width: valueWidth });

      y += textHeight;
    }

    // Notes box
    y += 18;
    doc
      .rect(48, y, doc.page.width - 96, 68)
      .fill("#ECFDF5")
      .strokeColor("#A7F3D0")
      .stroke();
    doc
      .fillColor("#065F46")
      .font("Helvetica-Bold")
      .fontSize(9.5)
      .text("Catatan Verifikasi Sistem:", 58, y + 10);
    doc
      .fillColor("#047857")
      .font("Helvetica")
      .fontSize(9)
      .text(
        spec.notes ??
          "Dokumen ini digenerate otomatis secara lokal untuk keperluan demonstrasi sistem LokaKavling. Tidak memiliki kekuatan hukum nyata.",
        58,
        y + 26,
        { width: doc.page.width - 116 },
      );

    // Signature block
    const sigY = y + 96;
    doc
      .fillColor("#374151")
      .font("Helvetica")
      .fontSize(9.5)
      .text("Dibuat / Diverifikasi Oleh,", 48, sigY)
      .text("Disetujui Oleh,", 360, sigY);
    doc
      .font("Helvetica-Bold")
      .text("Admin & Finance LokaKavling", 48, sigY + 46)
      .text("Manajemen PT Loka Properti", 360, sigY + 46);

    // Footer
    doc
      .font("Helvetica")
      .fontSize(8)
      .fillColor("#9CA3AF")
      .text(
        "LokaKavling Portfolio Demo  •  Generated Offline  •  Bukan Dokumen Resmi",
        48,
        doc.page.height - 46,
        { align: "center", width: doc.page.width - 96 },
      );

    doc.end();
  });
}

function buildLogoSvg(name: string, subtitle: string, primary: string, accent: string): string {
  return `
<svg xmlns="http://www.w3.org/2000/svg" width="512" height="512" viewBox="0 0 512 512">
  <defs>
    <linearGradient id="bg" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stop-color="${primary}" />
      <stop offset="100%" stop-color="#06281E" />
    </linearGradient>
  </defs>
  <rect width="512" height="512" rx="64" fill="url(#bg)" />
  <rect x="28" y="28" width="456" height="456" rx="48" fill="none" stroke="${accent}" stroke-width="4" stroke-opacity="0.45" />
  <path d="M128 244 L256 132 L384 244 L384 352 L128 352 Z" fill="none" stroke="#FFFFFF" stroke-width="18" stroke-linejoin="round" />
  <path d="M210 352 L210 272 L302 272 L302 352" fill="none" stroke="${accent}" stroke-width="16" stroke-linejoin="round" />
  <rect x="234" y="198" width="44" height="44" rx="6" fill="${accent}" />
  <text x="256" y="408" text-anchor="middle" font-family="Arial, sans-serif" font-size="30" font-weight="700" fill="#FFFFFF">${escapeXml(name)}</text>
  <text x="256" y="442" text-anchor="middle" font-family="Arial, sans-serif" font-size="18" font-weight="600" fill="${accent}">${escapeXml(subtitle)}</text>
</svg>`;
}

function buildKavlingSvg(
  title: string,
  cluster: string,
  spec: string,
  price: string,
  roofColor: string,
  wallColor: string,
): string {
  return `
<svg xmlns="http://www.w3.org/2000/svg" width="960" height="640" viewBox="0 0 960 640">
  <defs>
    <linearGradient id="sky" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0%" stop-color="#BAE6FD" />
      <stop offset="100%" stop-color="#F0F9FF" />
    </linearGradient>
  </defs>
  <rect width="960" height="640" fill="url(#sky)" />
  <circle cx="810" cy="110" r="46" fill="#FDE047" opacity="0.85" />
  <rect x="0" y="430" width="960" height="210" fill="#86EFAC" />
  <rect x="0" y="500" width="960" height="140" fill="#CBD5E1" />
  <!-- House body -->
  <rect x="210" y="250" width="540" height="220" rx="6" fill="${wallColor}" stroke="#334155" stroke-width="4" />
  <polygon points="175,258 480,120 785,258" fill="${roofColor}" stroke="#1E293B" stroke-width="4" />
  <rect x="260" y="310" width="110" height="90" rx="4" fill="#E0F2FE" stroke="#475569" stroke-width="4" />
  <line x1="315" y1="310" x2="315" y2="400" stroke="#475569" stroke-width="3" />
  <rect x="430" y="305" width="96" height="165" rx="4" fill="#78350F" stroke="#1E293B" stroke-width="4" />
  <rect x="580" y="310" width="120" height="90" rx="4" fill="#E0F2FE" stroke="#475569" stroke-width="4" />
  <!-- Carport canopy -->
  <rect x="130" y="340" width="80" height="130" fill="#E2E8F0" stroke="#64748B" stroke-width="3" />
  <!-- Trees -->
  <circle cx="115" cy="390" r="38" fill="#15803D" />
  <circle cx="840" cy="380" r="44" fill="#166534" />
  <!-- Info banner -->
  <rect x="36" y="36" width="540" height="114" rx="14" fill="#0F172A" fill-opacity="0.82" />
  <text x="60" y="74" font-family="Arial, sans-serif" font-size="24" font-weight="700" fill="#FFFFFF">${escapeXml(title)}</text>
  <text x="60" y="104" font-family="Arial, sans-serif" font-size="16" fill="#A7F3D0">${escapeXml(cluster)}  •  ${escapeXml(spec)}</text>
  <text x="60" y="132" font-family="Arial, sans-serif" font-size="18" font-weight="700" fill="#FDE047">${escapeXml(price)}</text>
  <text x="920" y="616" text-anchor="end" font-family="Arial, sans-serif" font-size="14" font-weight="700" fill="#334155">DEMO PORTFOLIO — LOKAKAVLING</text>
</svg>`;
}

function buildIdentityCardSvg(
  docType: "KTP" | "KK" | "NPWP",
  nama: string,
  nomor: string,
  alamat: string,
): string {
  const palette =
    docType === "KTP"
      ? { bg: "#DBEAFE", header: "#1E40AF", badge: "REPUBLIK INDONESIA — KTP DEMO" }
      : docType === "KK"
        ? { bg: "#DCFCE7", header: "#166534", badge: "KARTU KELUARGA — DEMO" }
        : { bg: "#FEF3C7", header: "#92400E", badge: "KARTU NPWP — DEMO" };

  return `
<svg xmlns="http://www.w3.org/2000/svg" width="840" height="520" viewBox="0 0 840 520">
  <rect width="840" height="520" rx="24" fill="${palette.bg}" stroke="${palette.header}" stroke-width="6" />
  <rect x="0" y="0" width="840" height="84" rx="20" fill="${palette.header}" />
  <text x="420" y="52" text-anchor="middle" font-family="Arial, sans-serif" font-size="24" font-weight="700" fill="#FFFFFF">${palette.badge}</text>
  <rect x="44" y="120" width="160" height="200" rx="12" fill="#FFFFFF" stroke="#94A3B8" stroke-width="3" />
  <circle cx="124" cy="186" r="36" fill="#CBD5E1" />
  <path d="M74 295 C74 248, 174 248, 174 295" fill="#94A3B8" />
  <text x="236" y="152" font-family="Arial, sans-serif" font-size="18" font-weight="700" fill="#475569">NOMOR IDENTITAS</text>
  <text x="236" y="186" font-family="Arial, sans-serif" font-size="28" font-weight="700" fill="#0F172A">${escapeXml(nomor)}</text>
  <text x="236" y="234" font-family="Arial, sans-serif" font-size="18" font-weight="700" fill="#475569">NAMA LENGKAP</text>
  <text x="236" y="266" font-family="Arial, sans-serif" font-size="26" font-weight="700" fill="#0F172A">${escapeXml(nama)}</text>
  <text x="236" y="314" font-family="Arial, sans-serif" font-size="18" font-weight="700" fill="#475569">ALAMAT</text>
  <text x="236" y="346" font-family="Arial, sans-serif" font-size="18" fill="#1E293B">${escapeXml(alamat.slice(0, 56))}</text>
  <rect x="44" y="408" width="752" height="68" rx="12" fill="#FFFFFF" fill-opacity="0.72" />
  <text x="420" y="450" text-anchor="middle" font-family="Arial, sans-serif" font-size="22" font-weight="700" fill="#DC2626" letter-spacing="3">DEMO PORTFOLIO — BUKAN DOKUMEN ASLI</text>
</svg>`;
}

function buildTransferReceiptSvg(
  title: string,
  refNo: string,
  nominal: string,
  tanggal: string,
  tujuan: string,
  bank: string,
): string {
  return `
<svg xmlns="http://www.w3.org/2000/svg" width="760" height="960" viewBox="0 0 760 960">
  <rect width="760" height="960" fill="#F1F5F9" />
  <rect x="48" y="48" width="664" height="864" rx="20" fill="#FFFFFF" stroke="#CBD5E1" stroke-width="3" />
  <rect x="48" y="48" width="664" height="128" rx="20" fill="#0F4C3A" />
  <text x="380" y="102" text-anchor="middle" font-family="Arial, sans-serif" font-size="26" font-weight="700" fill="#FFFFFF">${escapeXml(bank)} — BUKTI TRANSFER</text>
  <text x="380" y="138" text-anchor="middle" font-family="Arial, sans-serif" font-size="18" fill="#A7F3D0">TRANSAKSI BERHASIL</text>
  <circle cx="380" cy="236" r="36" fill="#DCFCE7" stroke="#16A34A" stroke-width="4" />
  <path d="M362 236 L375 250 L400 222" fill="none" stroke="#16A34A" stroke-width="6" stroke-linecap="round" stroke-linejoin="round" />
  <text x="380" y="308" text-anchor="middle" font-family="Arial, sans-serif" font-size="20" fill="#475569">${escapeXml(title)}</text>
  <text x="380" y="362" text-anchor="middle" font-family="Arial, sans-serif" font-size="38" font-weight="700" fill="#0F172A">${escapeXml(nominal)}</text>
  <line x1="96" y1="406" x2="664" y2="406" stroke="#E2E8F0" stroke-width="2" stroke-dasharray="8 8" />
  <text x="96" y="462" font-family="Arial, sans-serif" font-size="18" fill="#64748B">No. Referensi / Tagihan</text>
  <text x="664" y="462" text-anchor="end" font-family="Arial, sans-serif" font-size="18" font-weight="700" fill="#0F172A">${escapeXml(refNo)}</text>
  <text x="96" y="518" font-family="Arial, sans-serif" font-size="18" fill="#64748B">Tanggal Transaksi</text>
  <text x="664" y="518" text-anchor="end" font-family="Arial, sans-serif" font-size="18" font-weight="700" fill="#0F172A">${escapeXml(tanggal)}</text>
  <text x="96" y="574" font-family="Arial, sans-serif" font-size="18" fill="#64748B">Keterangan</text>
  <text x="664" y="574" text-anchor="end" font-family="Arial, sans-serif" font-size="17" font-weight="700" fill="#0F172A">${escapeXml(tujuan.slice(0, 38))}</text>
  <text x="96" y="630" font-family="Arial, sans-serif" font-size="18" fill="#64748B">Status</text>
  <text x="664" y="630" text-anchor="end" font-family="Arial, sans-serif" font-size="18" font-weight="700" fill="#16A34A">TERVERIFIKASI (DEMO)</text>
  <rect x="96" y="720" width="568" height="110" rx="12" fill="#F8FAFC" stroke="#E2E8F0" stroke-width="2" />
  <text x="380" y="766" text-anchor="middle" font-family="Arial, sans-serif" font-size="16" font-weight="700" fill="#475569">LokaKavling Finance Offline Receipt</text>
  <text x="380" y="798" text-anchor="middle" font-family="Arial, sans-serif" font-size="14" fill="#94A3B8">DEMO PORTFOLIO — BUKAN BUKTI BANK NYATA</text>
</svg>`;
}

function buildConstructionProgressSvg(
  tahap: string,
  unit: string,
  pct: number,
  tanggal: string,
  stage: "pondasi" | "dinding" | "atap" | "finishing" | "infra",
): string {
  const sky = "#E0F2FE";
  const ground = "#D6D3D1";
  let structure = "";
  if (stage === "pondasi") {
    structure = `
      <rect x="180" y="390" width="600" height="55" fill="#78716C" stroke="#44403C" stroke-width="4" />
      <rect x="210" y="350" width="24" height="40" fill="#A8A29E" />
      <rect x="468" y="350" width="24" height="40" fill="#A8A29E" />
      <rect x="726" y="350" width="24" height="40" fill="#A8A29E" />
    `;
  } else if (stage === "dinding") {
    structure = `
      <rect x="200" y="250" width="560" height="190" fill="#E7E5E4" stroke="#57534E" stroke-width="4" />
      <rect x="430" y="305" width="90" height="135" fill="#475569" />
      <rect x="260" y="300" width="110" height="80" fill="#94A3B8" />
      <rect x="590" y="300" width="110" height="80" fill="#94A3B8" />
    `;
  } else if (stage === "atap") {
    structure = `
      <rect x="200" y="250" width="560" height="190" fill="#F5F5F4" stroke="#44403C" stroke-width="4" />
      <polygon points="170,255 480,125 790,255" fill="#94A3B8" stroke="#1E293B" stroke-width="4" />
      <line x1="280" y1="210" x2="680" y2="210" stroke="#334155" stroke-width="4" />
      <line x1="480" y1="125" x2="480" y2="255" stroke="#334155" stroke-width="4" />
    `;
  } else if (stage === "finishing") {
    structure = `
      <rect x="200" y="250" width="560" height="190" fill="#FEFCE8" stroke="#334155" stroke-width="4" />
      <polygon points="170,255 480,125 790,255" fill="#0F766E" stroke="#1E293B" stroke-width="4" />
      <rect x="435" y="305" width="90" height="135" fill="#78350F" />
      <rect x="260" y="300" width="110" height="80" fill="#BAE6FD" stroke="#334155" stroke-width="3" />
      <rect x="590" y="300" width="110" height="80" fill="#BAE6FD" stroke="#334155" stroke-width="3" />
    `;
  } else {
    structure = `
      <polygon points="120,460 320,300 640,300 840,460" fill="#94A3B8" stroke="#475569" stroke-width="4" />
      <line x1="480" y1="305" x2="480" y2="455" stroke="#F8FAFC" stroke-width="6" stroke-dasharray="16 14" />
      <rect x="140" y="455" width="680" height="24" fill="#64748B" />
    `;
  }

  return `
<svg xmlns="http://www.w3.org/2000/svg" width="960" height="640" viewBox="0 0 960 640">
  <rect width="960" height="640" fill="${sky}" />
  <rect x="0" y="440" width="960" height="200" fill="${ground}" />
  ${structure}
  <rect x="36" y="36" width="580" height="114" rx="14" fill="#0F172A" fill-opacity="0.82" />
  <text x="60" y="74" font-family="Arial, sans-serif" font-size="24" font-weight="700" fill="#FFFFFF">Progress Proyek: ${escapeXml(tahap)}</text>
  <text x="60" y="106" font-family="Arial, sans-serif" font-size="18" fill="#A7F3D0">${escapeXml(unit)}  •  Capaian ${pct}%</text>
  <text x="60" y="134" font-family="Arial, sans-serif" font-size="15" fill="#E2E8F0">Tanggal Laporan: ${escapeXml(tanggal)}  |  DEMO PORTFOLIO</text>
</svg>`;
}

export async function generateDemoAssets(
  options: GenerateDemoAssetsOptions = {},
): Promise<GenerateDemoAssetsResult> {
  const reset = Boolean(options.reset);
  const uploadRoot = path.resolve(options.uploadRoot || getUploadRoot());
  const seedRoot = path.join(uploadRoot, "seed");
  const publicDir = path.join(seedRoot, "public");
  const docsDir = path.join(seedRoot, "docs");
  const financeDir = path.join(seedRoot, "finance");
  const proyekDir = path.join(seedRoot, "proyek");

  await Promise.all([
    ensureDir(publicDir),
    ensureDir(docsDir),
    ensureDir(financeDir),
    ensureDir(proyekDir),
  ]);

  let created = 0;
  let skipped = 0;
  const track = (written: boolean) => {
    if (written) created += 1;
    else skipped += 1;
  };

  // 1. Public logos & kavling photos
  track(
    await writeSvgAsPng(
      path.join(publicDir, "logo-residence.png"),
      buildLogoSvg("LOKAKAVLING", "RESIDENCE CIBUBUR", "#0F4C3A", "#34D399"),
      reset,
    ),
  );
  track(
    await writeSvgAsPng(
      path.join(publicDir, "logo-gardenia.png"),
      buildLogoSvg("LOKAKAVLING", "GARDENIA SERPONG", "#1E3A5F", "#FBBF24"),
      reset,
    ),
  );

  const kavlingVisuals: {
    file: string;
    title: string;
    cluster: string;
    spec: string;
    price: string;
    roof: string;
    wall: string;
  }[] = [
    { file: "kavling-ansara-36.jpg", title: "Tipe Ansara 36/60", cluster: "LokaKavling Residence", spec: "LB 36m2 / LT 60m2", price: "Rp 485.000.000", roof: "#0F4C3A", wall: "#FFFBEB" },
    { file: "kavling-asvara-48.jpg", title: "Tipe Asvara 48/72", cluster: "LokaKavling Residence", spec: "LB 48m2 / LT 72m2", price: "Rp 620.000.000", roof: "#1E3A8A", wall: "#F8FAFC" },
    { file: "kavling-adara-52.jpg", title: "Tipe Adara 52/84", cluster: "LokaKavling Residence", spec: "LB 52m2 / LT 84m2", price: "Rp 745.000.000", roof: "#7C2D12", wall: "#FEFCE8" },
    { file: "kavling-aruna-73.jpg", title: "Tipe Aruna 73/105", cluster: "LokaKavling Residence", spec: "LB 73m2 / LT 105m2", price: "Rp 980.000.000", roof: "#312E81", wall: "#F1F5F9" },
    { file: "kavling-ruko-90.jpg", title: "Ruko Loka 90/60", cluster: "LokaKavling Residence", spec: "LB 90m2 / LT 60m2", price: "Rp 1.250.000.000", roof: "#334155", wall: "#E2E8F0" },
    { file: "kavling-gardenia-45.jpg", title: "Tipe Gardenia 45/72", cluster: "LokaKavling Gardenia", spec: "LB 45m2 / LT 72m2", price: "Rp 680.000.000", roof: "#065F46", wall: "#FFFBEB" },
    { file: "kavling-gardenia-60.jpg", title: "Tipe Gardenia 60/90", cluster: "LokaKavling Gardenia", spec: "LB 60m2 / LT 90m2", price: "Rp 850.000.000", roof: "#1E40AF", wall: "#F8FAFC" },
    { file: "kavling-ruko-gardenia.jpg", title: "Ruko Gardenia 105/75", cluster: "LokaKavling Gardenia", spec: "LB 105m2 / LT 75m2", price: "Rp 1.420.000.000", roof: "#475569", wall: "#F1F5F9" },
  ];
  for (const kv of kavlingVisuals) {
    track(
      await writeSvgAsJpeg(
        path.join(publicDir, kv.file),
        buildKavlingSvg(kv.title, kv.cluster, kv.spec, kv.price, kv.roof, kv.wall),
        reset,
      ),
    );
  }

  // 2. Identity Cards (Customers, Tukang, Agents)
  const customerCards = [
    { key: "cust-1", nama: "Budi Hartono", nik: "3201010101900001", alamat: "Jl. Kenanga No. 12, Jakarta Timur" },
    { key: "cust-2", nama: "Siti Rahmawati", nik: "3201020506880002", alamat: "Jl. Cempaka Putih Tengah No. 7, Jakarta Pusat" },
    { key: "cust-3", nama: "Andi Wijaya", nik: "3275031208910003", alamat: "Perum Harapan Indah Blok E-4, Bekasi" },
    { key: "cust-4", nama: "Dewi Lestari", nik: "3174042203890004", alamat: "Jl. Tebet Barat Dalam No. 19, Jakarta Selatan" },
    { key: "cust-5", nama: "Hendra Gunawan", nik: "3271051409930005", alamat: "Jl. Pajajaran No. 45, Bogor" },
    { key: "cust-6", nama: "Rina Kartika", nik: "3674061811920006", alamat: "Jl. Bintaro Utama Blok F-2, Tangerang Selatan" },
    { key: "cust-7", nama: "Fikri Ramadhan", nik: "3674072504910007", alamat: "Jl. Raya Serpong KM 8, Tangerang Selatan" },
  ];
  for (const c of customerCards) {
    track(
      await writeSvgAsJpeg(
        path.join(docsDir, `ktp-${c.key}.jpg`),
        buildIdentityCardSvg("KTP", c.nama, c.nik, c.alamat),
        reset,
      ),
    );
    track(
      await writeSvgAsJpeg(
        path.join(docsDir, `kk-${c.key}.jpg`),
        buildIdentityCardSvg("KK", c.nama, `3201${c.nik.slice(4, 14)}99`, c.alamat),
        reset,
      ),
    );
    track(
      await writeSvgAsJpeg(
        path.join(docsDir, `npwp-${c.key}.jpg`),
        buildIdentityCardSvg("NPWP", c.nama, `09.${c.nik.slice(0, 3)}.${c.nik.slice(3, 6)}.1-402.000`, c.alamat),
        reset,
      ),
    );
  }

  const tukangCards = [
    { key: "1", nama: "Slamet Riyadi", nik: "3201100101850001" },
    { key: "2", nama: "Joko Susilo", nik: "3201100102870002" },
    { key: "3", nama: "Agus Mulyana", nik: "3201100103900003" },
    { key: "4", nama: "Taufik Hidayat", nik: "3201100104860004" },
    { key: "5", nama: "Dede Kurniawan", nik: "3201100105920005" },
  ];
  for (const t of tukangCards) {
    track(
      await writeSvgAsJpeg(
        path.join(docsDir, `ktp-tukang-${t.key}.jpg`),
        buildIdentityCardSvg("KTP", t.nama, t.nik, "Tenaga Kerja Konstruksi LokaKavling"),
        reset,
      ),
    );
  }

  const agentCards = [
    { key: "1", nama: "Rizky Pratama", nik: "3201051505920001", alamat: "Jl. Melati Indah No. 14, Bekasi" },
    { key: "2", nama: "Nadia Kusuma", nik: "3201052008940002", alamat: "Jl. Kemang Pratama Blok D-9, Bekasi" },
    { key: "3", nama: "Fajar Ramadhan", nik: "3201051112950003", alamat: "Kantor Pemasaran LokaKavling Residence" },
  ];
  for (const a of agentCards) {
    track(
      await writeSvgAsJpeg(
        path.join(docsDir, `ktp-agent-${a.key}.jpg`),
        buildIdentityCardSvg("KTP", a.nama, a.nik, a.alamat),
        reset,
      ),
    );
  }

  // 3. Finance Transfer Receipts & Kasbon Notas
  const receipts = [
    { file: "bukti-tf-trx-001-bf.jpg", title: "Booking Fee Kavling A-01", ref: "INV-2026-001-BF", nominal: "Rp 5.000.000", tgl: "Bulan Lalu -4", tujuan: "Budi Hartono - Blok A-01", bank: "BSI" },
    { file: "bukti-tf-trx-001-dp.jpg", title: "Uang Muka (DP 10%) A-01", ref: "INV-2026-001-DP", nominal: "Rp 48.000.000", tgl: "Bulan Lalu -3", tujuan: "Budi Hartono - Blok A-01", bank: "BSI" },
    { file: "bukti-tf-trx-001-kpr.jpg", title: "Pencairan Akad KPR BRI", ref: "INV-2026-001-KPR", nominal: "Rp 427.000.000", tgl: "Bulan Lalu -2", tujuan: "BRI KPR - Budi Hartono", bank: "BRI" },
    { file: "bukti-tf-trx-002-bf.jpg", title: "Booking Fee Kavling A-02", ref: "INV-2026-002-BF", nominal: "Rp 10.000.000", tgl: "Bulan Lalu -3", tujuan: "Siti Rahmawati - Blok A-02", bank: "BCA" },
    { file: "bukti-tf-trx-002-cash.jpg", title: "Pelunasan Cash Keras A-02", ref: "INV-2026-002-CASH", nominal: "Rp 590.000.000", tgl: "Bulan Lalu -2", tujuan: "Siti Rahmawati - Blok A-02", bank: "BCA" },
    { file: "bukti-tf-trx-003-dp1.jpg", title: "DP Tahap 1 Kavling A-03", ref: "INV-2026-003-DP1", nominal: "Rp 30.000.000", tgl: "Bulan Lalu -1", tujuan: "Andi Wijaya - Blok A-03", bank: "BSI" },
    { file: "bukti-tf-trx-003-dp2.jpg", title: "DP Tahap 2 Kavling A-03", ref: "INV-2026-003-DP2", nominal: "Rp 33.500.000", tgl: "Bulan Berjalan", tujuan: "Andi Wijaya - Blok A-03", bank: "BSI" },
    { file: "bukti-tf-trx-004-t1.jpg", title: "Angsuran Cash Bertahap #1", ref: "INV-2026-004-T1", nominal: "Rp 98.333.333", tgl: "Bulan Berjalan", tujuan: "Dewi Lestari - Blok B-01", bank: "BCA" },
    { file: "bukti-tf-trx-005-bf.jpg", title: "Booking Fee Kavling B-02", ref: "INV-2026-005-BF", nominal: "Rp 5.000.000", tgl: "Bulan Berjalan", tujuan: "Hendra Gunawan - Blok B-02", bank: "BSI" },
    { file: "bukti-tf-trx-006-bf.jpg", title: "Booking Fee Kavling R-01", ref: "INV-2026-006-BF", nominal: "Rp 10.000.000", tgl: "Bulan Lalu -2", tujuan: "Rina Kartika - Blok R-01", bank: "BSI" },
    { file: "bukti-refund-trx-006.jpg", title: "Refund Pembatalan Kavling R-01", ref: "INV-2026-006-REFUND", nominal: "Rp 15.000.000", tgl: "Bulan Lalu -1", tujuan: "Pengembalian Dana Rina Kartika", bank: "BSI" },
    { file: "bukti-tf-trx-007-bf.jpg", title: "Booking Fee Gardenia C-01", ref: "INV-2026-007-BF", nominal: "Rp 10.000.000", tgl: "Bulan Berjalan", tujuan: "Fikri Ramadhan - Blok C-01", bank: "Mandiri" },
    { file: "bukti-tf-trx-007-dp.jpg", title: "DP Tahap 1 Gardenia C-01", ref: "INV-2026-007-DP", nominal: "Rp 68.000.000", tgl: "Bulan Berjalan", tujuan: "Fikri Ramadhan - Blok C-01", bank: "Mandiri" },
    { file: "bukti-fee-booking-trx-001.jpg", title: "Pencairan Fee Booking Agent", ref: "FEE-TRX-001-BF", nominal: "Rp 1.000.000", tgl: "Bulan Lalu -4", tujuan: "Rizky Pratama (AGT-001)", bank: "BCA" },
    { file: "bukti-fee-closing-trx-001.jpg", title: "Pencairan Fee Closing Agent", ref: "FEE-TRX-001-CL", nominal: "Rp 2.500.000", tgl: "Bulan Lalu -3", tujuan: "Rizky Pratama (AGT-001)", bank: "BCA" },
    { file: "bukti-fee-marketing-trx-001.jpg", title: "Pencairan Fee Marketing Agent", ref: "FEE-TRX-001-MK", nominal: "Rp 12.000.000", tgl: "Bulan Lalu -2", tujuan: "Rizky Pratama (AGT-001)", bank: "BCA" },
    { file: "bukti-fee-booking-trx-002.jpg", title: "Pencairan Fee Booking Agency", ref: "FEE-TRX-002-BF", nominal: "Rp 1.000.000", tgl: "Bulan Lalu -3", tujuan: "Nadia Kusuma (PT Loka Properti Agency)", bank: "Mandiri" },
    { file: "bukti-fee-closing-trx-002.jpg", title: "Pencairan Fee Closing Agency", ref: "FEE-TRX-002-CL", nominal: "Rp 2.500.000", tgl: "Bulan Lalu -2", tujuan: "Nadia Kusuma (PT Loka Properti Agency)", bank: "Mandiri" },
    { file: "bukti-fee-marketing-trx-002.jpg", title: "Pencairan Fee Marketing Agency", ref: "FEE-TRX-002-MK", nominal: "Rp 15.000.000", tgl: "Bulan Lalu -2", tujuan: "Nadia Kusuma (PT Loka Properti Agency)", bank: "Mandiri" },
    { file: "bukti-fee-booking-trx-003.jpg", title: "Pencairan Fee Booking Agent", ref: "FEE-TRX-003-BF", nominal: "Rp 1.000.000", tgl: "Bulan Lalu -1", tujuan: "Rizky Pratama (AGT-001)", bank: "BCA" },
    { file: "nota-kasbon-1.jpg", title: "Nota Pembelian Besi Beton SNI", ref: "PO-TBJM-001", nominal: "Rp 9.500.000", tgl: "Bulan Lalu -1", tujuan: "TB Jaya Makmur -> Blok A-03", bank: "NOTA TOKO" },
    { file: "nota-kasbon-2.jpg", title: "Nota Semen Tiga Roda 75 Sak", ref: "PO-UDSB-002", nominal: "Rp 5.500.000", tgl: "Bulan Lalu -1", tujuan: "UD Sumber Bangunan -> Blok A-03", bank: "NOTA TOKO" },
    { file: "nota-kasbon-3.jpg", title: "Nota Pasir & Batu Split", ref: "PO-KARYA-003", nominal: "Rp 4.200.000", tgl: "Bulan Berjalan", tujuan: "CV Karya Material -> Blok A-03", bank: "NOTA TOKO" },
    { file: "nota-kasbon-4.jpg", title: "Nota Keramik & Sanitair", ref: "PO-MITRA-004", nominal: "Rp 6.800.000", tgl: "Bulan Berjalan", tujuan: "Mitra Bangunan -> Blok C-01", bank: "NOTA TOKO" },
  ];
  for (const r of receipts) {
    track(
      await writeSvgAsJpeg(
        path.join(financeDir, r.file),
        buildTransferReceiptSvg(r.title, r.ref, r.nominal, r.tgl, r.tujuan, r.bank),
        reset,
      ),
    );
  }

  // 4. Construction Progress Photos
  const progressPhotos: {
    file: string;
    tahap: string;
    unit: string;
    pct: number;
    tgl: string;
    stage: "pondasi" | "dinding" | "atap" | "finishing" | "infra";
  }[] = [
    { file: "progress-pondasi-1.jpg", tahap: "Pondasi & Sloof", unit: "Residence Blok A-01", pct: 25, tgl: "Tahap 1", stage: "pondasi" },
    { file: "progress-dinding-1.jpg", tahap: "Dinding & Rangka Atap", unit: "Residence Blok A-01", pct: 60, tgl: "Tahap 2", stage: "atap" },
    { file: "progress-finishing-1.jpg", tahap: "Finishing & Serah Terima", unit: "Residence Blok A-01", pct: 100, tgl: "Tahap 3", stage: "finishing" },
    { file: "progress-pondasi-2.jpg", tahap: "Pondasi & Sloof", unit: "Residence Blok A-03", pct: 25, tgl: "Tahap 1", stage: "pondasi" },
    { file: "progress-dinding-2.jpg", tahap: "Dinding & Dak Beton", unit: "Residence Blok A-03", pct: 55, tgl: "Tahap 2", stage: "dinding" },
    { file: "progress-infra-1.jpg", tahap: "Saluran & Sub-base Jalan", unit: "Zona 1 Residence", pct: 40, tgl: "Tahap 1", stage: "infra" },
    { file: "progress-gdn-1.jpg", tahap: "Pondasi & Pekerjaan Struktur", unit: "Gardenia Blok C-01", pct: 35, tgl: "Tahap 1", stage: "dinding" },
  ];
  for (const pp of progressPhotos) {
    track(
      await writeSvgAsJpeg(
        path.join(proyekDir, pp.file),
        buildConstructionProgressSvg(pp.tahap, pp.unit, pp.pct, pp.tgl, pp.stage),
        reset,
      ),
    );
  }

  // 5. Legal, Tax, SPK & Pencairan PDFs
  const pdfSpecs: PdfSpec[] = [
    {
      relPath: "docs/akta-perusahaan-agent.pdf",
      title: "AKTA PENDIRIAN PERUSAHAAN AGENT",
      subtitle: "Pengesahan Badan Hukum PT Loka Properti Agency",
      docNumber: "AHU-0019283.AH.01.01.2023",
      cluster: "PT Loka Properti Agency",
      rows: [
        ["Nama Perusahaan", "PT Loka Properti Agency"],
        ["Nomor SK AHU", "AHU-0019283.AH.01.01.2023"],
        ["NPWP Perusahaan", "91.234.567.8-411.000"],
        ["Status PKP", "Pengusaha Kena Pajak (PKP)"],
        ["Fee Marketing / Closing", "2.5% / Rp 2.500.000"],
      ],
    },
    {
      relPath: "docs/slip-gaji-cust-1.pdf",
      title: "SLIP GAJI & SURAT KETERANGAN KERJA",
      subtitle: "Dokumen Pendukung Pengajuan KPR Customer",
      docNumber: "SG-2026-CUST-001",
      cluster: "LokaKavling Residence",
      rows: [
        ["Nama Karyawan", "Budi Hartono"],
        ["Perusahaan", "PT Teknologi Nusantara"],
        ["Jabatan", "Senior Software Engineer"],
        ["Take Home Pay", "Rp 18.500.000 / bulan"],
        ["Status Verifikasi", "Valid & Terverifikasi"],
      ],
    },
    // Kavling legal docs
    {
      relPath: "docs/pbg-residence.pdf",
      title: "PERSETUJUAN BANGUNAN GEDUNG (PBG)",
      subtitle: "Dokumen Legalitas Bangunan Cluster Residence",
      docNumber: "PBG-3201-2026-001",
      cluster: "LokaKavling Residence",
      rows: [
        ["Perumahan", "LokaKavling Residence"],
        ["Blok / Unit", "Blok A-01 s.d. B-04 & R-01"],
        ["Fungsi Bangunan", "Hunian & Ruko"],
        ["Status Izin", "Terbit & Aktif"],
      ],
    },
    {
      relPath: "docs/shm-residence.pdf",
      title: "SERTIFIKAT HAK MILIK (SHM / HGB INDUK)",
      subtitle: "Salinan Sertifikat Tanah Kavling Residence",
      docNumber: "SHM-10293/Cibubur",
      cluster: "LokaKavling Residence",
      rows: [
        ["Perumahan", "LokaKavling Residence"],
        ["Nomor Sertifikat", "SHM-10293/Cibubur"],
        ["Status Pemecahan", "Sudah Pecah per Kavling"],
      ],
    },
    {
      relPath: "docs/pbb-residence.pdf",
      title: "SPPT PBB-P2 KAVLING",
      subtitle: "Pajak Bumi dan Bangunan Cluster Residence",
      docNumber: "32.01.050.001.001",
      cluster: "LokaKavling Residence",
      rows: [
        ["NOPD Induk", "32.01.050.001.001-0101.0"],
        ["Status Pembayaran", "Lunas Tahun Berjalan"],
      ],
    },
    {
      relPath: "docs/pbg-gardenia.pdf",
      title: "PERSETUJUAN BANGUNAN GEDUNG (PBG)",
      subtitle: "Dokumen Legalitas Bangunan Cluster Gardenia",
      docNumber: "PBG-3674-2026-002",
      cluster: "LokaKavling Gardenia",
      rows: [
        ["Perumahan", "LokaKavling Gardenia"],
        ["Blok / Unit", "Blok C-01, C-02, R-02"],
        ["Status Izin", "Terbit & Aktif"],
      ],
    },
    {
      relPath: "docs/shm-gardenia.pdf",
      title: "SERTIFIKAT HAK MILIK (SHM / HGB)",
      subtitle: "Salinan Sertifikat Tanah Kavling Gardenia",
      docNumber: "SHM-20411/Serpong",
      cluster: "LokaKavling Gardenia",
      rows: [
        ["Perumahan", "LokaKavling Gardenia"],
        ["Nomor Sertifikat", "SHM-20411/Serpong"],
        ["Status Pemecahan", "Sudah Pecah per Kavling"],
      ],
    },
    {
      relPath: "docs/pbb-gardenia.pdf",
      title: "SPPT PBB-P2 KAVLING GARDENIA",
      subtitle: "Pajak Bumi dan Bangunan Cluster Gardenia",
      docNumber: "36.74.020.002.001",
      cluster: "LokaKavling Gardenia",
      rows: [
        ["NOPD Induk", "36.74.020.002.001-0101.0"],
        ["Status Pembayaran", "Lunas Tahun Berjalan"],
      ],
    },
    // SPR PDFs
    ...([
      ["001", "Budi Hartono", "LokaKavling Residence", "Blok A-01 (Ansara 36/60)", "KPR BRI", "Rp 480.000.000"],
      ["002", "Siti Rahmawati", "LokaKavling Residence", "Blok A-02 (Asvara 48/72)", "Cash Keras", "Rp 600.000.000"],
      ["003", "Andi Wijaya", "LokaKavling Residence", "Blok A-03 (Asvara 48/72)", "KPR BSI", "Rp 635.000.000"],
      ["004", "Dewi Lestari", "LokaKavling Residence", "Blok B-01 (Adara 52/84)", "Cash Bertahap", "Rp 740.000.000"],
      ["005", "Hendra Gunawan", "LokaKavling Residence", "Blok B-02 (Adara 52/84)", "KPR Mandiri", "Rp 760.000.000"],
      ["007", "Fikri Ramadhan", "LokaKavling Gardenia", "Blok C-01 (Gardenia 45/72)", "KPR BSI", "Rp 680.000.000"],
    ] as const).map(([num, cust, cluster, unit, metode, harga]) => ({
      relPath: `docs/spr-trx-${num}.pdf`,
      title: "SURAT PEMESANAN RUMAH (SPR)",
      subtitle: "Dokumen Pemesanan Unit Resmi",
      docNumber: `TRX-2026-${num}`,
      cluster,
      rows: [
        ["No. Transaksi", `TRX-2026-${num}`],
        ["Nama Customer", cust],
        ["Unit Kavling", unit],
        ["Cara Pembayaran", metode],
        ["Harga Jual Disepakati", harga],
      ] as [string, string][],
    })),
    // ProgressPenjualan PDFs
    {
      relPath: "docs/sp3k-trx-001.pdf",
      title: "SURAT PENEGASAN PERSETUJUAN PENYEDIAAN KREDIT (SP3K)",
      subtitle: "Persetujuan Kredit Pemilikan Rumah — Bank BRI",
      docNumber: "SP3K/BRI/2026/001",
      cluster: "LokaKavling Residence",
      rows: [
        ["No. Transaksi", "TRX-2026-001"],
        ["Debitur", "Budi Hartono"],
        ["Plafon Disetujui", "Rp 427.000.000"],
        ["Status", "Disetujui & Akad"],
      ],
    },
    {
      relPath: "docs/akad-kredit-trx-001.pdf",
      title: "SURAT PERNYATAAN AKAD KREDIT",
      subtitle: "Jadwal & Berita Acara Akad Kredit KPR",
      docNumber: "AKAD/BRI/2026/001",
      cluster: "LokaKavling Residence",
      rows: [
        ["No. Transaksi", "TRX-2026-001"],
        ["Debitur", "Budi Hartono"],
        ["Bank Pelaksana", "Bank BRI"],
        ["Notaris", "Notaris Hendra Wijaya, S.H., M.Kn."],
      ],
    },
    {
      relPath: "docs/ppjb-trx-001.pdf",
      title: "PERJANJIAN PENGIKATAN JUAL BELI (PPJB)",
      subtitle: "Akta PPJB Unit Blok A-01",
      docNumber: "PPJB/089/2026",
      cluster: "LokaKavling Residence",
      rows: [
        ["No. Transaksi", "TRX-2026-001"],
        ["Pembeli", "Budi Hartono"],
        ["Unit", "Blok A-01 (Ansara 36/60)"],
        ["Nilai Transaksi", "Rp 480.000.000"],
      ],
    },
    {
      relPath: "docs/ajb-trx-001.pdf",
      title: "AKTA JUAL BELI (AJB)",
      subtitle: "Akta Jual Beli Notaris & PPAT",
      docNumber: "AJB/104/VII/2026",
      cluster: "LokaKavling Residence",
      rows: [
        ["No. Transaksi", "TRX-2026-001"],
        ["Pembeli", "Budi Hartono"],
        ["Nilai AJB", "Rp 480.000.000"],
        ["BPHTB / PPh", "Rp 21.000.000 / Rp 12.000.000"],
      ],
    },
    {
      relPath: "docs/salinan-ajb-trx-001.pdf",
      title: "SALINAN RESMI AKTA JUAL BELI (AJB)",
      subtitle: "Salinan Akta PPAT Hendra Wijaya, S.H., M.Kn.",
      docNumber: "SAL-AJB/104/VII/2026",
      cluster: "LokaKavling Residence",
      rows: [
        ["No. Transaksi", "TRX-2026-001"],
        ["Pembeli", "Budi Hartono"],
        ["Status", "Selesai Balik Nama"],
      ],
    },
    {
      relPath: "docs/bast-trx-001.pdf",
      title: "BERITA ACARA SERAH TERIMA UNIT (BAST)",
      subtitle: "Serah Terima Kunci & Kondisi Bangunan 100%",
      docNumber: "BAST/A-01/2026",
      cluster: "LokaKavling Residence",
      rows: [
        ["No. Transaksi", "TRX-2026-001"],
        ["Penerima", "Budi Hartono"],
        ["Checklist", "Listrik OK, Air OK, Kunci Lengkap, Kondisi Baik"],
      ],
    },
    {
      relPath: "docs/ppjb-trx-002.pdf",
      title: "PERJANJIAN PENGIKATAN JUAL BELI (PPJB)",
      subtitle: "Akta PPJB Unit Blok A-02",
      docNumber: "PPJB/095/2026",
      cluster: "LokaKavling Residence",
      rows: [
        ["No. Transaksi", "TRX-2026-002"],
        ["Pembeli", "Siti Rahmawati"],
        ["Unit", "Blok A-02 (Asvara 48/72)"],
        ["Nilai Transaksi", "Rp 600.000.000"],
      ],
    },
    {
      relPath: "docs/ajb-trx-002.pdf",
      title: "AKTA JUAL BELI (AJB)",
      subtitle: "Akta Jual Beli Notaris & PPAT",
      docNumber: "AJB/118/VIII/2026",
      cluster: "LokaKavling Residence",
      rows: [
        ["No. Transaksi", "TRX-2026-002"],
        ["Pembeli", "Siti Rahmawati"],
        ["Nilai AJB", "Rp 600.000.000"],
        ["BPHTB / PPh", "Rp 27.000.000 / Rp 15.000.000"],
      ],
    },
    {
      relPath: "docs/bast-trx-002.pdf",
      title: "BERITA ACARA SERAH TERIMA UNIT (BAST)",
      subtitle: "Serah Terima Kunci & Kondisi Bangunan 100%",
      docNumber: "BAST/A-02/2026",
      cluster: "LokaKavling Residence",
      rows: [
        ["No. Transaksi", "TRX-2026-002"],
        ["Penerima", "Siti Rahmawati"],
        ["Checklist", "Listrik OK, Air OK, Kunci Lengkap, Kondisi Baik"],
      ],
    },
    {
      relPath: "docs/sp3k-trx-003.pdf",
      title: "SURAT PENEGASAN PERSETUJUAN PENYEDIAAN KREDIT (SP3K)",
      subtitle: "Persetujuan Kredit Pemilikan Rumah — Bank BSI",
      docNumber: "SP3K/BSI/2026/003",
      cluster: "LokaKavling Residence",
      rows: [
        ["No. Transaksi", "TRX-2026-003"],
        ["Debitur", "Andi Wijaya"],
        ["Plafon Pengajuan", "Rp 566.500.000"],
      ],
    },
    {
      relPath: "docs/ppjb-trx-003.pdf",
      title: "PERJANJIAN PENGIKATAN JUAL BELI (PPJB)",
      subtitle: "Akta PPJB Unit Blok A-03",
      docNumber: "PPJB/110/2026",
      cluster: "LokaKavling Residence",
      rows: [
        ["No. Transaksi", "TRX-2026-003"],
        ["Pembeli", "Andi Wijaya"],
        ["Unit", "Blok A-03 (Asvara 48/72)"],
      ],
    },
    {
      relPath: "docs/ppjb-trx-004.pdf",
      title: "PERJANJIAN PENGIKATAN JUAL BELI (PPJB)",
      subtitle: "Akta PPJB Unit Blok B-01 (Cash Bertahap)",
      docNumber: "PPJB/124/2026",
      cluster: "LokaKavling Residence",
      rows: [
        ["No. Transaksi", "TRX-2026-004"],
        ["Pembeli", "Dewi Lestari"],
        ["Unit", "Blok B-01 (Adara 52/84)"],
      ],
    },
    {
      relPath: "docs/sp3k-trx-007.pdf",
      title: "SURAT PENEGASAN PERSETUJUAN PENYEDIAAN KREDIT (SP3K)",
      subtitle: "Persetujuan Kredit — Bank BSI (Gardenia)",
      docNumber: "SP3K/BSI/2026/007",
      cluster: "LokaKavling Gardenia",
      rows: [
        ["No. Transaksi", "TRX-2026-007"],
        ["Debitur", "Fikri Ramadhan"],
        ["Unit", "Blok C-01 (Gardenia 45/72)"],
      ],
    },
    // Tax PDFs
    ...(["001", "002", "003"] as const).map((num) => ({
      relPath: `docs/billing-pph-trx-${num}.pdf`,
      title: "KODE BILLING PAJAK PPh FINAL (2.5%)",
      subtitle: "Surat Setoran Pajak Pengalihan Hak Atas Tanah/Bangunan",
      docNumber: `0411124026000${num.slice(-1)}01`,
      cluster: "LokaKavling Residence",
      rows: [
        ["No. Transaksi", `TRX-2026-${num}`],
        ["Kode Akun Pajak", "411128 - 402 (PPh Final Pengalihan Hak)"],
        ["ID Billing", `0411124026000${num.slice(-1)}01`],
      ] as [string, string][],
    })),
    ...(["001", "002"] as const).flatMap((num) => [
      {
        relPath: `docs/bukti-pph-trx-${num}.pdf`,
        title: "BUKTI PENERIMAAN NEGARA (BPN) PPh",
        subtitle: "Bukti Setor Pajak PPh Final Tervalidasi",
        docNumber: `NTPN-DEMO-${num}`,
        cluster: "LokaKavling Residence",
        rows: [
          ["No. Transaksi", `TRX-2026-${num}`],
          ["Status Pembayaran", "LUNAS / TERVALIDASI"],
        ] as [string, string][],
      },
      {
        relPath: `docs/suket-pph-trx-${num}.pdf`,
        title: "SURAT KETERANGAN PENELITIAN FORMAL PPh (SUKET)",
        subtitle: "Validasi SSP Pengalihan Hak Atas Tanah/Bangunan",
        docNumber: `SUKET-PPh-${num}/2026`,
        cluster: "LokaKavling Residence",
        rows: [
          ["No. Transaksi", `TRX-2026-${num}`],
          ["Status Penelitian", "Sesuai & Valid"],
        ] as [string, string][],
      },
      {
        relPath: `docs/faktur-ppn-trx-${num}.pdf`,
        title: "FAKTUR PAJAK KELUARAN PPN (11%)",
        subtitle: "e-Faktur Penyerahan Barang Kena Pajak",
        docNumber: `010.000-26.00000${num}`,
        cluster: "LokaKavling Residence",
        rows: [
          ["No. Transaksi", `TRX-2026-${num}`],
          ["Tarif PPN", "11%"],
          ["Status Faktur", "Approval Sukses"],
        ] as [string, string][],
      },
    ]),
    // Notaris & KPR PDFs
    {
      relPath: "docs/notaris-ajb-trx-001.pdf",
      title: "BUKTI PEMBAYARAN BIAYA NOTARIS & PPAT",
      subtitle: "Kwitansi Pembayaran Jasa Akta Jual Beli",
      docNumber: "NOT-PAY-001",
      cluster: "LokaKavling Residence",
      rows: [
        ["No. Transaksi", "TRX-2026-001"],
        ["Notaris", "Notaris Hendra Wijaya, S.H., M.Kn."],
        ["Nominal", "Rp 5.000.000"],
      ],
    },
    {
      relPath: "docs/appraisal-trx-001.pdf",
      title: "BUKTI PEMBAYARAN BIAYA APPRAISAL BANK",
      subtitle: "Penilaian Agunan KPR Bank BRI",
      docNumber: "APP-KPR-001",
      cluster: "LokaKavling Residence",
      rows: [
        ["No. Transaksi", "TRX-2026-001"],
        ["Bank", "BRI"],
        ["Nominal", "Rp 1.500.000"],
      ],
    },
    {
      relPath: "docs/biaya-kpr-trx-001.pdf",
      title: "BUKTI PEMBAYARAN BIAYA PROSES KPR",
      subtitle: "Biaya Administrasi & Provisi Akad KPR",
      docNumber: "KPR-PAY-001",
      cluster: "LokaKavling Residence",
      rows: [
        ["No. Transaksi", "TRX-2026-001"],
        ["Bank", "BRI"],
        ["Nominal", "Rp 12.000.000"],
      ],
    },
    // Agent Pencairan PDFs
    {
      relPath: "docs/invoice-agent-trx-001-ppjb.pdf",
      title: "INVOICE PENCAIRAN FEE AGENT (TAHAP PPJB)",
      subtitle: "Pengajuan Fee Closing & Marketing 50%",
      docNumber: "INV-AGT-001-PPJB",
      cluster: "LokaKavling Residence",
      rows: [
        ["Agent", "Rizky Pratama (AGT-001)"],
        ["No. Transaksi", "TRX-2026-001"],
        ["Total Bersih", "Rp 8.287.500 (setelah PPh)"],
      ],
    },
    {
      relPath: "docs/pencairan-ppjb-trx-001.pdf",
      title: "BUKTI TRANSFER PENCAIRAN FEE AGENT (PPJB)",
      subtitle: "Pembayaran Komisi Agent Tahap 1",
      docNumber: "PAY-AGT-001-PPJB",
      cluster: "LokaKavling Residence",
      rows: [
        ["Penerima", "Rizky Pratama — BCA 6040112233"],
        ["Nominal Transfer", "Rp 8.287.500"],
        ["Status", "SUDAH DIBAYAR"],
      ],
    },
    {
      relPath: "docs/invoice-agent-trx-001-ajb.pdf",
      title: "INVOICE PENCAIRAN FEE AGENT (TAHAP AJB)",
      subtitle: "Pengajuan Fee Marketing 50% Pelunasan",
      docNumber: "INV-AGT-001-AJB",
      cluster: "LokaKavling Residence",
      rows: [
        ["Agent", "Rizky Pratama (AGT-001)"],
        ["No. Transaksi", "TRX-2026-001"],
        ["Total Bersih", "Rp 5.850.000 (setelah PPh)"],
      ],
    },
    {
      relPath: "docs/pencairan-ajb-trx-001.pdf",
      title: "BUKTI TRANSFER PENCAIRAN FEE AGENT (AJB)",
      subtitle: "Pembayaran Komisi Agent Tahap 2",
      docNumber: "PAY-AGT-001-AJB",
      cluster: "LokaKavling Residence",
      rows: [
        ["Penerima", "Rizky Pratama — BCA 6040112233"],
        ["Nominal Transfer", "Rp 5.850.000"],
        ["Status", "SUDAH DIBAYAR"],
      ],
    },
    {
      relPath: "docs/invoice-agent-trx-002.pdf",
      title: "INVOICE PENCAIRAN FEE AGENCY",
      subtitle: "Pengajuan Komisi PT Loka Properti Agency",
      docNumber: "INV-AGT-002-PPJB",
      cluster: "LokaKavling Residence",
      rows: [
        ["Agency", "PT Loka Properti Agency (Nadia Kusuma)"],
        ["No. Transaksi", "TRX-2026-002"],
        ["Total Bersih", "Rp 17.150.000 (setelah PPh 2%)"],
      ],
    },
    {
      relPath: "docs/pencairan-trx-002.pdf",
      title: "BUKTI TRANSFER KOMISI AGENCY",
      subtitle: "Pembayaran Komisi PT Loka Properti Agency",
      docNumber: "PAY-AGT-002-PPJB",
      cluster: "LokaKavling Residence",
      rows: [
        ["Penerima", "PT Loka Properti Agency — Mandiri 1560004455667"],
        ["Nominal Transfer", "Rp 17.150.000"],
        ["Status", "SUDAH DIBAYAR"],
      ],
    },
    {
      relPath: "docs/invoice-agent-trx-003-ppjb.pdf",
      title: "INVOICE PENCAIRAN FEE AGENT (MENUNGGU BAYAR)",
      subtitle: "Pengajuan Fee Tahap PPJB TRX-2026-003",
      docNumber: "INV-AGT-003-PPJB",
      cluster: "LokaKavling Residence",
      rows: [
        ["Agent", "Rizky Pratama (AGT-001)"],
        ["No. Transaksi", "TRX-2026-003"],
        ["Total Pengajuan", "Rp 10.176.562"],
      ],
    },
    // SPK, RAB & Pembayaran SPK PDFs
    ...([
      ["spk-rmh-001.pdf", "SURAT PERINTAH KERJA (SPK)", "SPK-RMH-2026-001", "LokaKavling Residence", "Pembangunan Unit Blok A-01", "Rp 145.000.000"],
      ["rab-rmh-001.pdf", "RENCANA ANGGARAN BIAYA (RAB)", "RAB-RMH-2026-001", "LokaKavling Residence", "RAB Unit Blok A-01 (36/60)", "Rp 145.000.000"],
      ["spk-rmh-002.pdf", "SURAT PERINTAH KERJA (SPK)", "SPK-RMH-2026-002", "LokaKavling Residence", "Pembangunan Unit Blok A-03", "Rp 192.000.000"],
      ["rab-rmh-002.pdf", "RENCANA ANGGARAN BIAYA (RAB)", "RAB-RMH-2026-002", "LokaKavling Residence", "RAB Unit Blok A-03 (48/72)", "Rp 192.000.000"],
      ["spk-inf-001.pdf", "SURAT PERINTAH KERJA INFRASTRUKTUR", "SPK-INF-2026-001", "LokaKavling Residence", "Saluran & Jalan Cor Beton Zona 1", "Rp 420.000.000"],
      ["rab-inf-001.pdf", "RAB PEKERJAAN INFRASTRUKTUR", "RAB-INF-2026-001", "LokaKavling Residence", "RAB Saluran & Jalan Zona 1", "Rp 420.000.000"],
      ["spk-rmh-003-pending.pdf", "PENGAJUAN SPK UNIT BLOK B-01", "SPK-RMH-2026-003", "LokaKavling Residence", "Pembangunan Unit Blok B-01 (Menunggu Approval)", "Rp 210.000.000"],
      ["rab-rmh-003-pending.pdf", "RAB UNIT BLOK B-01", "RAB-RMH-2026-003", "LokaKavling Residence", "RAB Unit Blok B-01 (52/84)", "Rp 210.000.000"],
      ["spk-rmh-004-rejected.pdf", "PENGAJUAN SPK UNIT BLOK B-02 (REVISI)", "SPK-RMH-2026-004", "LokaKavling Residence", "Pembangunan Unit Blok B-02 (Ditolak / Revisi)", "Rp 245.000.000"],
      ["rab-rmh-004-rejected.pdf", "RAB UNIT BLOK B-02", "RAB-RMH-2026-004", "LokaKavling Residence", "RAB Unit Blok B-02 (Revisi Harga)", "Rp 245.000.000"],
      ["spk-gdn-001.pdf", "SURAT PERINTAH KERJA GARDENIA", "SPK-GDN-2026-001", "LokaKavling Gardenia", "Pembangunan Unit Blok C-01", "Rp 175.000.000"],
      ["rab-gdn-001.pdf", "RAB UNIT GARDENIA BLOK C-01", "RAB-GDN-2026-001", "LokaKavling Gardenia", "RAB Unit Blok C-01 (45/72)", "Rp 175.000.000"],
    ] as const).map(([file, title, docNo, cluster, pekerjaan, nilai]) => ({
      relPath: `docs/${file}`,
      title,
      subtitle: "Dokumen Pelaksanaan Proyek Konstruksi",
      docNumber: docNo,
      cluster,
      rows: [
        ["No. Dokumen", docNo],
        ["Pekerjaan", pekerjaan],
        ["Nilai Kontrak / Anggaran", nilai],
      ] as [string, string][],
    })),
    // Finance SPK payment proofs
    ...([
      ["bukti-spk1-termin55.pdf", "BUKTI TRANSFER TERMIN 1 SPK-RMH-2026-001", "PAY-SPK1-T1", "Rp 79.750.000"],
      ["bukti-spk1-termin100.pdf", "BUKTI TRANSFER TERMIN 2 SPK-RMH-2026-001", "PAY-SPK1-T2", "Rp 58.000.000"],
      ["bukti-spk2-termin1.pdf", "BUKTI TRANSFER TERMIN 1 SPK-RMH-2026-002", "PAY-SPK2-T1", "Rp 48.000.000"],
      ["bukti-spk2-kasbon.pdf", "BUKTI TRANSFER KASBON MATERIAL SPK-RMH-2026-002", "PAY-SPK2-KB1", "Rp 15.000.000"],
      ["bukti-spk-infra-termin1.pdf", "BUKTI TRANSFER TERMIN 1 SPK-INF-2026-001", "PAY-INF1-T1", "Rp 84.000.000"],
      ["bukti-spk2-upah-1.pdf", "BUKTI TRANSFER UPAH TUKANG PERIODE 1", "PAY-UPAH-001", "Rp 12.500.000"],
      ["bukti-spk2-upah-2.pdf", "BUKTI TRANSFER UPAH TUKANG PERIODE 2", "PAY-UPAH-002", "Rp 10.500.000"],
    ] as const).map(([file, title, docNo, nominal]) => ({
      relPath: `finance/${file}`,
      title,
      subtitle: "Bukti Pencairan Pembayaran SPK / Mandor / Tukang",
      docNumber: docNo,
      cluster: "LokaKavling Finance",
      rows: [
        ["Referensi", docNo],
        ["Nominal Dibayarkan", nominal],
        ["Status", "SUDAH DIBAYAR"],
      ] as [string, string][],
    })),
  ];

  for (const spec of pdfSpecs) {
    track(
      await writePdfDocument(path.join(seedRoot, spec.relPath), spec, reset),
    );
  }

  const result: GenerateDemoAssetsResult = {
    created,
    skipped,
    total: created + skipped,
    uploadRoot,
  };

  if (!options.silent) {
    console.log(
      `Demo assets ready at ${seedRoot} (created: ${created}, skipped: ${skipped}, total: ${result.total})`,
    );
  }

  return result;
}

const isCliRun =
  process.argv[1] &&
  path.resolve(process.argv[1]).toLowerCase() ===
    path.resolve(import.meta.url.replace("file:///", "").replace(/\//g, path.sep)).toLowerCase();

if (isCliRun) {
  const reset = process.argv.includes("--reset");
  generateDemoAssets({ reset })
    .then(() => process.exit(0))
    .catch((err) => {
      console.error("Failed to generate demo assets:", err);
      process.exit(1);
    });
}
