import {
  ActionType,
  AgentPencairanStatus,
  AgentPencairanTahap,
  AgentStatus,
  AgentType,
  ApprovalStatus,
  BankKprPembayaranJenis,
  BankKprPembayaranStatus,
  JenisKavling,
  NotarisPembayaranJenis,
  NotarisPembayaranStatus,
  NotificationType,
  PaymentMethod,
  PaymentStatus,
  PenjualanStatus,
  Prisma,
  PrismaClient,
  Role,
  SP3R,
  SpkJenis,
  SpkKasbonTargetTermin,
  SpkPembayaranJenis,
  SpkPembayaranStatus,
  SpkTerminScheme,
  StatusKodeBillingPph,
  TagihanTujuan,
  UnitStatus,
} from "@prisma/client";
import bcrypt from "bcrypt";
import { STANDARD_PEKERJAAN_INFRA_ITEMS } from "../src/constants/pekerjaanInfra.js";

const DEMO_PASSWORD = "Password123!";
const DEMO_MARKER_EMAIL = "superadmin@lokakavling.example.com";
const DEMO_MARKER_TRX = "TRX-2026-001";
const DEMO_MARKER_SPK = "SPK-RMH-2026-001";

const RESOURCES = [
  "DASHBOARD",
  "PENJUALAN",
  "PROGRESS_PENJUALAN",
  "GANTI_KAVLING",
  "BATAL_TRANSAKSI",
  "USER",
  "ROLE_PERMISSION",
  "PERUMAHAN",
  "KAVLING",
  "NOTARIS",
  "BANK",
  "AUDIT_LOG",
  "CUSTOMER",
  "CUSTOMER_DETAIL",
  "CUSTOMER_KAVLING",
  "TAGIHAN",
  "AGENT",
  "FEE_AGENT",
  "SPK",
  "PROGRESS_PROYEK",
  "LAPORAN",
] as const;

type Resource = (typeof RESOURCES)[number];

const prisma = new PrismaClient();

function hasResetFlag(args: string[]): boolean {
  return args.includes("--reset") || process.env.SEED_RESET === "true";
}

function buildRolePermissions(): Prisma.RolePermissionCreateManyInput[] {
  const entries: Prisma.RolePermissionCreateManyInput[] = [];

  for (const resource of RESOURCES) {
    entries.push({
      role: Role.SUPERADMIN,
      resource,
      canCreate: true,
      canRead: true,
      canUpdate: true,
      canDelete: true,
    });
  }

  const adminRestrictedResources = new Set<Resource>([
    "USER",
    "ROLE_PERMISSION",
  ]);
  for (const resource of RESOURCES) {
    const allowed = !adminRestrictedResources.has(resource);
    entries.push({
      role: Role.ADMIN,
      resource,
      canCreate: allowed,
      canRead: allowed,
      canUpdate: allowed,
      canDelete: allowed,
    });
  }

  const roleMatrices: Record<
    Exclude<Role, "SUPERADMIN" | "ADMIN">,
    Partial<Record<Resource, { c?: boolean; r?: boolean; u?: boolean; d?: boolean }>>
  > = {
    FINANCE: {
      DASHBOARD: { r: true },
      PENJUALAN: { r: true, u: true },
      PROGRESS_PENJUALAN: { r: true, u: true },
      GANTI_KAVLING: { r: true, u: true },
      BATAL_TRANSAKSI: { r: true, u: true },
      PERUMAHAN: { r: true },
      KAVLING: { r: true },
      NOTARIS: { c: true, r: true, u: true },
      BANK: { c: true, r: true, u: true },
      CUSTOMER: { r: true },
      CUSTOMER_DETAIL: { r: true },
      TAGIHAN: { c: true, r: true, u: true, d: true },
      AGENT: { r: true },
      FEE_AGENT: { c: true, r: true, u: true, d: true },
      SPK: { r: true, u: true },
      PROGRESS_PROYEK: { r: true },
      LAPORAN: { r: true },
    },
    MARKETING: {
      DASHBOARD: { r: true },
      PENJUALAN: { c: true, r: true, u: true },
      PROGRESS_PENJUALAN: { r: true, u: true },
      GANTI_KAVLING: { c: true, r: true },
      BATAL_TRANSAKSI: { c: true, r: true },
      PERUMAHAN: { r: true },
      KAVLING: { r: true },
      CUSTOMER: { c: true, r: true, u: true },
      CUSTOMER_DETAIL: { r: true },
      TAGIHAN: { r: true },
      AGENT: { c: true, r: true, u: true },
      FEE_AGENT: { r: true },
      LAPORAN: { r: true },
    },
    AGENT: {
      DASHBOARD: { r: true },
      PENJUALAN: { c: true, r: true },
      PERUMAHAN: { r: true },
      KAVLING: { r: true },
      CUSTOMER: { c: true, r: true },
      CUSTOMER_DETAIL: { r: true },
      FEE_AGENT: { r: true },
    },
    MANDOR: {
      DASHBOARD: { r: true },
      PENJUALAN: { r: true },
      SPK: { r: true, u: true },
      PROGRESS_PROYEK: { c: true, r: true, u: true },
    },
    PENGAWAS: {
      DASHBOARD: { r: true },
      PERUMAHAN: { r: true },
      KAVLING: { r: true },
      SPK: { r: true, u: true },
      PROGRESS_PROYEK: { r: true, u: true },
    },
    BANK: {
      DASHBOARD: { r: true },
      PENJUALAN: { r: true },
      PROGRESS_PENJUALAN: { r: true, u: true },
      PERUMAHAN: { r: true },
      KAVLING: { r: true },
      NOTARIS: { r: true },
      CUSTOMER: { r: true },
      CUSTOMER_DETAIL: { r: true },
    },
    CUSTOMER: {
      CUSTOMER_KAVLING: { r: true },
    },
  };

  for (const [roleKey, resourceMap] of Object.entries(roleMatrices)) {
    const role = roleKey as Role;
    for (const resource of RESOURCES) {
      const perm = resourceMap[resource];
      entries.push({
        role,
        resource,
        canCreate: Boolean(perm?.c),
        canRead: Boolean(perm?.r),
        canUpdate: Boolean(perm?.u),
        canDelete: Boolean(perm?.d),
      });
    }
  }

  return entries;
}

async function resetDemoDatabase(tx: Prisma.TransactionClient): Promise<void> {
  console.log("Resetting demo database tables...");
  await tx.$executeRawUnsafe("SET FOREIGN_KEY_CHECKS = 0");
  const tables = [
    "notifications",
    "audit_logs",
    "tahapan_proyek",
    "progress_proyek",
    "spk_pembayaran_kasbon_baris",
    "spk_pembayaran_upah_baris",
    "spk_pembayaran",
    "spk_pekerjaan_infra",
    "spk_penjualan",
    "spk",
    "pekerjaan_infra",
    "zona",
    "tukang",
    "mandor_rekening",
    "mandors",
    "agent_pencairan",
    "fee_agent",
    "bank_kpr_pembayaran",
    "notaris_pembayaran",
    "faktur_pajak_ppn",
    "suket_pph",
    "kode_billing_pph",
    "detail_kavling_pajak",
    "progress_penjualan_sertifikat_tambahan",
    "progress_penjualan",
    "riwayat_spr",
    "pengajuan_batal",
    "riwayat_ganti_kavling",
    "tagihan",
    "penjualan",
    "kavling_sertifikat_tanah_tambahan",
    "kavling",
    "pic_agents",
    "agents",
    "perusahaan_agents",
    "pic_notaris",
    "notaris",
    "bank_rekening_pt",
    "perumahan",
    "customers",
    "role_permissions",
    "users",
  ];
  for (const table of tables) {
    await tx.$executeRawUnsafe(`TRUNCATE TABLE \`${table}\``);
  }
  await tx.$executeRawUnsafe("SET FOREIGN_KEY_CHECKS = 1");
}

async function checkAlreadySeeded(): Promise<{ seeded: boolean; reason?: string }> {
  const [user, penjualan, spk] = await Promise.all([
    prisma.user.findUnique({ where: { email: DEMO_MARKER_EMAIL }, select: { id: true } }),
    prisma.penjualan.findUnique({ where: { noTransaksi: DEMO_MARKER_TRX }, select: { id: true } }),
    prisma.spk.findUnique({ where: { noSpk: DEMO_MARKER_SPK }, select: { id: true } }),
  ]);

  if (user && penjualan && spk) {
    return {
      seeded: true,
      reason: `Demo data (${DEMO_MARKER_EMAIL}, ${DEMO_MARKER_TRX}, ${DEMO_MARKER_SPK}) already exists`,
    };
  }
  return { seeded: false };
}

async function syncMasterTables(tx: Prisma.TransactionClient): Promise<{
  pekerjaanInfraMap: Map<string, number>;
}> {
  const permissions = buildRolePermissions();
  for (const perm of permissions) {
    await tx.rolePermission.upsert({
      where: { role_resource: { role: perm.role, resource: perm.resource } },
      create: perm,
      update: {
        canCreate: perm.canCreate,
        canRead: perm.canRead,
        canUpdate: perm.canUpdate,
        canDelete: perm.canDelete,
      },
    });
  }

  const pekerjaanInfraMap = new Map<string, number>();
  for (const item of STANDARD_PEKERJAAN_INFRA_ITEMS) {
    const row = await tx.pekerjaanInfra.upsert({
      where: { nama: item.nama },
      create: {
        nama: item.nama,
        kategori: item.kategori,
        urutan: item.urutan,
        isActive: true,
      },
      update: {
        kategori: item.kategori,
        urutan: item.urutan,
        isActive: true,
      },
    });
    pekerjaanInfraMap.set(row.nama, row.id);
  }

  return { pekerjaanInfraMap };
}

async function main(): Promise<void> {
  const forceReset = hasResetFlag(process.argv.slice(2));

  if (!forceReset) {
    const status = await checkAlreadySeeded();
    if (status.seeded) {
      await prisma.$transaction(async (tx) => {
        await syncMasterTables(tx);
      });
      console.log(`Seed skipped: ${status.reason} (idempotent no-op).`);
      console.log("Tip: run with --reset or SEED_RESET=true to rebuild demo data from scratch.");
      return;
    }
  }

  console.log("Starting LokaKavling demo database seed...");
  const passwordHash = await bcrypt.hash(DEMO_PASSWORD, 10);

  const summary = await prisma.$transaction(
    async (tx) => {
      if (forceReset) {
        await resetDemoDatabase(tx);
      }

      const { pekerjaanInfraMap } = await syncMasterTables(tx);

      // 1. Demo Users (all roles with uniform demo password)
      const demoUsersSpec: { key: string; username: string; email: string; role: Role }[] = [
        { key: "superadmin", username: "Super Admin", email: "superadmin@lokakavling.example.com", role: Role.SUPERADMIN },
        { key: "admin", username: "Arga Pratama", email: "admin@lokakavling.example.com", role: Role.ADMIN },
        { key: "finance", username: "Sari Wijaya", email: "finance@lokakavling.example.com", role: Role.FINANCE },
        { key: "mandor1", username: "H. Surya Mandor", email: "mandor@lokakavling.example.com", role: Role.MANDOR },
        { key: "mandor2", username: "Budi Santoso", email: "mandor2@lokakavling.example.com", role: Role.MANDOR },
        { key: "pengawas", username: "Rudi Pengawas", email: "pengawas@lokakavling.example.com", role: Role.PENGAWAS },
        { key: "marketing", username: "Dina Marketing", email: "marketing@lokakavling.example.com", role: Role.MARKETING },
        { key: "agent", username: "Rizky Pratama", email: "agent@lokakavling.example.com", role: Role.AGENT },
        { key: "bank", username: "Andi KPR BRI", email: "bank@lokakavling.example.com", role: Role.BANK },
        { key: "customer", username: "Budi Hartono", email: "customer@lokakavling.example.com", role: Role.CUSTOMER },
      ];

      const users: Record<string, { id: number; username: string; email: string; role: Role }> = {};
      for (const spec of demoUsersSpec) {
        const user = await tx.user.upsert({
          where: { email: spec.email },
          create: {
            username: spec.username,
            email: spec.email,
            password: passwordHash,
            role: spec.role,
          },
          update: {
            username: spec.username,
            password: passwordHash,
            role: spec.role,
          },
          select: { id: true, username: true, email: true, role: true },
        });
        users[spec.key] = user;
      }

      // 2. Mandor & Rekening & Tukang
      const mandor1 = await tx.mandor.upsert({
        where: { userId: users.mandor1.id },
        create: {
          userId: users.mandor1.id,
          namaBank: "BSI",
          noRekening: "7112233445",
          atasNamaRekening: "H. Surya Mandor",
        },
        update: {
          namaBank: "BSI",
          noRekening: "7112233445",
          atasNamaRekening: "H. Surya Mandor",
        },
      });

      const mandor2 = await tx.mandor.upsert({
        where: { userId: users.mandor2.id },
        create: {
          userId: users.mandor2.id,
          namaBank: "BRI",
          noRekening: "038201004567501",
          atasNamaRekening: "Budi Santoso",
        },
        update: {
          namaBank: "BRI",
          noRekening: "038201004567501",
          atasNamaRekening: "Budi Santoso",
        },
      });

      let mandor1Rek = await tx.mandorRekening.findFirst({
        where: { mandorId: mandor1.id, noRekening: "7112233445" },
      });
      if (!mandor1Rek) {
        mandor1Rek = await tx.mandorRekening.create({
          data: {
            mandorId: mandor1.id,
            label: "Rekening Utama BSI",
            namaBank: "BSI",
            noRekening: "7112233445",
            atasNamaRekening: "H. Surya Mandor",
            isDefault: true,
          },
        });
      }

      let mandor2Rek = await tx.mandorRekening.findFirst({
        where: { mandorId: mandor2.id, noRekening: "038201004567501" },
      });
      if (!mandor2Rek) {
        mandor2Rek = await tx.mandorRekening.create({
          data: {
            mandorId: mandor2.id,
            label: "Rekening Utama BRI",
            namaBank: "BRI",
            noRekening: "038201004567501",
            atasNamaRekening: "Budi Santoso",
            isDefault: true,
          },
        });
      }

      const tukangSpecs = [
        { nik: "3201100101850001", nama: "Slamet Riyadi", sudahMenikah: true, jumlahAnak: 2, mandorId: users.mandor1.id },
        { nik: "3201100102870002", nama: "Joko Susilo", sudahMenikah: true, jumlahAnak: 1, mandorId: users.mandor1.id },
        { nik: "3201100103900003", nama: "Agus Mulyana", sudahMenikah: false, jumlahAnak: 0, mandorId: users.mandor1.id },
        { nik: "3201100104860004", nama: "Taufik Hidayat", sudahMenikah: true, jumlahAnak: 3, mandorId: users.mandor2.id },
        { nik: "3201100105920005", nama: "Dede Kurniawan", sudahMenikah: false, jumlahAnak: 0, mandorId: users.mandor2.id },
      ];
      const tukangList = [];
      for (const t of tukangSpecs) {
        const row = await tx.tukang.upsert({
          where: { nik: t.nik },
          create: t,
          update: t,
        });
        tukangList.push(row);
      }

      // 3. Perumahan & BankRekeningPt
      const perumahan1 = await tx.perumahan.upsert({
        where: { nama: "LokaKavling Residence" },
        create: {
          nama: "LokaKavling Residence",
          alamat: "Jl. Raya Loka Asri No. 88, Cibubur, Kab. Bogor",
          logo: "/assets/logo-lokakavling-residence.png",
        },
        update: {
          alamat: "Jl. Raya Loka Asri No. 88, Cibubur, Kab. Bogor",
        },
      });

      const perumahan2 = await tx.perumahan.upsert({
        where: { nama: "LokaKavling Gardenia" },
        create: {
          nama: "LokaKavling Gardenia",
          alamat: "Jl. Boulevard Gardenia Blok A1, Serpong, Tangerang Selatan",
          logo: "/assets/logo-lokakavling-gardenia.png",
        },
        update: {
          alamat: "Jl. Boulevard Gardenia Blok A1, Serpong, Tangerang Selatan",
        },
      });

      const ensureBankPt = async (perumahanId: number, namaBank: string, noRekening: string, atasNama: string) => {
        const existing = await tx.bankRekeningPt.findFirst({
          where: { perumahanId, noRekening },
        });
        if (existing) return existing;
        return tx.bankRekeningPt.create({
          data: { perumahanId, namaBank, noRekening, atasNama },
        });
      };

      const rekBsi = await ensureBankPt(perumahan1.id, "BSI", "7326575644", "PT Loka Properti Nusantara");
      const rekBca = await ensureBankPt(perumahan1.id, "BCA", "8810234567", "PT Loka Properti Nusantara");
      const rekMandiri = await ensureBankPt(perumahan2.id, "Mandiri", "1270009876543", "PT Loka Properti Nusantara - Gardenia");

      // 4. Notaris & PIC Notaris
      const ensureNotaris = async (data: {
        nama: string;
        biayaAjb: number;
        biayaPpjb: number;
        nomorIjin: string;
        nomorKtp: string;
        alamat: string;
        noHp: string;
        namaBank: string;
        noRekening: string;
        atasNamaRekening: string;
        pic: { nama: string; noHp: string; alamat: string };
      }) => {
        const existing = await tx.notaris.findFirst({ where: { nama: data.nama } });
        if (existing) return existing;
        return tx.notaris.create({
          data: {
            nama: data.nama,
            biayaAjb: data.biayaAjb,
            biayaPpjb: data.biayaPpjb,
            nomorIjin: data.nomorIjin,
            nomorKtp: data.nomorKtp,
            alamat: data.alamat,
            noHp: data.noHp,
            namaBank: data.namaBank,
            noRekening: data.noRekening,
            atasNamaRekening: data.atasNamaRekening,
            pics: { create: [data.pic] },
          },
        });
      };

      const notaris1 = await ensureNotaris({
        nama: "Notaris Hendra Wijaya, S.H., M.Kn.",
        biayaAjb: 5000000,
        biayaPpjb: 1500000,
        nomorIjin: "SK-AHU-00412/2020",
        nomorKtp: "3174010101780001",
        alamat: "Jl. Alternatif Cibubur Kav. 12, Jakarta Timur",
        noHp: "081288990011",
        namaBank: "BCA",
        noRekening: "5420192837",
        atasNamaRekening: "Hendra Wijaya",
        pic: { nama: "Agus Setiawan", noHp: "081233334444", alamat: "Kantor Notaris Hendra" },
      });

      const notaris2 = await ensureNotaris({
        nama: "Notaris Ratna Dewi, S.H., M.Kn.",
        biayaAjb: 4500000,
        biayaPpjb: 1250000,
        nomorIjin: "SK-AHU-00891/2021",
        nomorKtp: "3674020202820002",
        alamat: "Ruko Golden Boulevard Blok C-5, BSD City",
        noHp: "081377665544",
        namaBank: "Mandiri",
        noRekening: "133009182736",
        atasNamaRekening: "Ratna Dewi",
        pic: { nama: "Rini Marlina", noHp: "081999998888", alamat: "Kantor Notaris Ratna" },
      });

      // 5. Perusahaan Agent & Agent
      let perusahaanAgent = await tx.perusahaanAgent.findFirst({
        where: { nama: "PT Loka Properti Agency" },
      });
      if (!perusahaanAgent) {
        perusahaanAgent = await tx.perusahaanAgent.create({
          data: {
            nama: "PT Loka Properti Agency",
            akte: "AHU-0019283.AH.01.01.2023",
            namaBank: "BCA",
            noRekening: "2910384756",
            atasNamaRekening: "PT Loka Properti Agency",
            npwp: "91.234.567.8-411.000",
            feeMarketingPct: 2.5,
            feeClosingNominal: 2500000,
            potonganPph: 2.0,
            isPkp: true,
          },
        });
      }

      const agent1 = await tx.agent.upsert({
        where: { nik: "3201051505920001" },
        create: {
          nik: "3201051505920001",
          kodeSales: "AGT-001",
          nama: "Rizky Pratama",
          alamat: "Jl. Melati Indah No. 14, Bekasi",
          noHp: "081211112222",
          email: "agent@lokakavling.example.com",
          status: AgentStatus.AKTIF,
          type: AgentType.PRIBADI,
          userId: users.agent.id,
          feeMarketingPct: 2.5,
          feeClosingNominal: 2500000,
          potonganPph: 2.5,
          namaBank: "BCA",
          noRekening: "6040112233",
          atasNamaRekening: "Rizky Pratama",
          isInHouse: false,
        },
        update: {
          userId: users.agent.id,
          status: AgentStatus.AKTIF,
        },
      });

      const agent2 = await tx.agent.upsert({
        where: { nik: "3201052008940002" },
        create: {
          nik: "3201052008940002",
          kodeSales: "AGT-002",
          nama: "Nadia Kusuma",
          alamat: "Jl. Kemang Pratama Blok D-9, Bekasi",
          noHp: "081322223333",
          email: "nadia.agency@lokakavling.example.com",
          status: AgentStatus.AKTIF,
          type: AgentType.PERUSAHAAN,
          perusahaanAgentId: perusahaanAgent.id,
          feeMarketingPct: 2.5,
          feeClosingNominal: 2500000,
          potonganPph: 2.0,
          namaBank: "Mandiri",
          noRekening: "1560004455667",
          atasNamaRekening: "PT Loka Properti Agency",
          isInHouse: false,
        },
        update: {
          status: AgentStatus.AKTIF,
        },
      });

      const existingPicAgent2 = await tx.picAgent.findFirst({ where: { agentId: agent2.id } });
      if (!existingPicAgent2) {
        await tx.picAgent.create({
          data: {
            agentId: agent2.id,
            nama: "Dimas (Admin Agency)",
            noHp: "081322229999",
            alamat: "Kantor PT Loka Properti Agency",
          },
        });
      }

      const agent3 = await tx.agent.upsert({
        where: { nik: "3201051112950003" },
        create: {
          nik: "3201051112950003",
          kodeSales: "AGT-003",
          nama: "Fajar Ramadhan (In-House)",
          alamat: "Kantor Pemasaran LokaKavling Residence",
          noHp: "081533334444",
          email: "fajar.inhouse@lokakavling.example.com",
          status: AgentStatus.AKTIF,
          type: AgentType.PRIBADI,
          feeMarketingPct: 1.5,
          feeClosingNominal: 1500000,
          potonganPph: 2.5,
          namaBank: "BSI",
          noRekening: "7099887766",
          atasNamaRekening: "Fajar Ramadhan",
          isInHouse: true,
        },
        update: {
          status: AgentStatus.AKTIF,
        },
      });

      // 6. Kavling (Cluster 1 & 2, mixed statuses & types)
      const kavlingSpecs = [
        { perumahanId: perumahan1.id, blok: "A", nomorUnit: "01", namaTipe: "Ansara 36/60", lb: 36, lt: 60, harga: 485000000, status: UnitStatus.TERJUAL, rekId: rekBsi.id, jenis: JenisKavling.PERUMAHAN, nopd: "32.01.050.001.001-0101.0" },
        { perumahanId: perumahan1.id, blok: "A", nomorUnit: "02", namaTipe: "Asvara 48/72", lb: 48, lt: 72, harga: 620000000, status: UnitStatus.TERJUAL, rekId: rekBca.id, jenis: JenisKavling.PERUMAHAN, nopd: "32.01.050.001.001-0102.0" },
        { perumahanId: perumahan1.id, blok: "A", nomorUnit: "03", namaTipe: "Asvara 48/72", lb: 48, lt: 72, harga: 635000000, status: UnitStatus.BOOKING, rekId: rekBsi.id, jenis: JenisKavling.PERUMAHAN, nopd: "32.01.050.001.001-0103.0" },
        { perumahanId: perumahan1.id, blok: "A", nomorUnit: "04", namaTipe: "Ansara 36/60", lb: 36, lt: 60, harga: 490000000, status: UnitStatus.AVAILABLE, rekId: rekBsi.id, jenis: JenisKavling.PERUMAHAN, nopd: "32.01.050.001.001-0104.0" },
        { perumahanId: perumahan1.id, blok: "B", nomorUnit: "01", namaTipe: "Adara 52/84", lb: 52, lt: 84, harga: 745000000, status: UnitStatus.BOOKING, rekId: rekBca.id, jenis: JenisKavling.PERUMAHAN, nopd: "32.01.050.001.002-0201.0" },
        { perumahanId: perumahan1.id, blok: "B", nomorUnit: "02", namaTipe: "Adara 52/84", lb: 52, lt: 84, harga: 760000000, status: UnitStatus.BOOKING, rekId: rekBsi.id, jenis: JenisKavling.PERUMAHAN, nopd: "32.01.050.001.002-0202.0" },
        { perumahanId: perumahan1.id, blok: "B", nomorUnit: "03", namaTipe: "Aruna 73/105", lb: 73, lt: 105, harga: 980000000, status: UnitStatus.HOLD, rekId: rekBca.id, jenis: JenisKavling.PERUMAHAN, nopd: "32.01.050.001.002-0203.0" },
        { perumahanId: perumahan1.id, blok: "B", nomorUnit: "04", namaTipe: "Aruna 73/105", lb: 73, lt: 105, harga: 995000000, status: UnitStatus.AVAILABLE, rekId: rekBca.id, jenis: JenisKavling.PERUMAHAN, nopd: "32.01.050.001.002-0204.0" },
        { perumahanId: perumahan1.id, blok: "R", nomorUnit: "01", namaTipe: "Ruko Loka 90/60", lb: 90, lt: 60, harga: 1250000000, status: UnitStatus.AVAILABLE, rekId: rekBsi.id, jenis: JenisKavling.RUKO, nopd: "32.01.050.001.003-0301.0" },
        { perumahanId: perumahan2.id, blok: "C", nomorUnit: "01", namaTipe: "Gardenia 45/72", lb: 45, lt: 72, harga: 680000000, status: UnitStatus.AVAILABLE, rekId: rekMandiri.id, jenis: JenisKavling.PERUMAHAN, nopd: "36.74.020.002.001-0101.0" },
        { perumahanId: perumahan2.id, blok: "C", nomorUnit: "02", namaTipe: "Gardenia 60/90", lb: 60, lt: 90, harga: 850000000, status: UnitStatus.AVAILABLE, rekId: rekMandiri.id, jenis: JenisKavling.PERUMAHAN, nopd: "36.74.020.002.001-0102.0" },
        { perumahanId: perumahan2.id, blok: "R", nomorUnit: "02", namaTipe: "Ruko Gardenia 105/75", lb: 105, lt: 75, harga: 1420000000, status: UnitStatus.AVAILABLE, rekId: rekMandiri.id, jenis: JenisKavling.RUKO, nopd: "36.74.020.002.002-0202.0" },
      ];

      const kavlings: Record<string, { id: number; hargaDasar: Prisma.Decimal }> = {};
      for (const k of kavlingSpecs) {
        const row = await tx.kavling.upsert({
          where: {
            perumahanId_blok_nomorUnit: {
              perumahanId: k.perumahanId,
              blok: k.blok,
              nomorUnit: k.nomorUnit,
            },
          },
          create: {
            perumahanId: k.perumahanId,
            blok: k.blok,
            nomorUnit: k.nomorUnit,
            namaTipe: k.namaTipe,
            luasBangunan: k.lb,
            luasTanah: k.lt,
            hargaDasar: k.harga,
            status: k.status,
            rekeningTujuanId: k.rekId,
            jenisKavling: k.jenis,
            nopd: k.nopd,
          },
          update: {
            status: k.status,
            hargaDasar: k.harga,
            rekeningTujuanId: k.rekId,
          },
        });
        kavlings[`${k.perumahanId}-${k.blok}-${k.nomorUnit}`] = row;
      }

      // 7. Zona
      let zona1 = await tx.zona.findFirst({ where: { nama: "Zona 1 - Cluster Utama Residence" } });
      if (!zona1) {
        zona1 = await tx.zona.create({
          data: {
            nama: "Zona 1 - Cluster Utama Residence",
            hgb: "HGB 271 (26 JULI 2030)",
            luas: "13.880 M2",
            deskripsi: "Area utama Blok A, Blok B, saluran drainase, dan jalan lingkungan paving/cor beton.",
          },
        });
      }

      // 8. Customers
      const customerSpecs = [
        {
          key: "cust1",
          userId: users.customer.id,
          nikKtp: "3201010101900001",
          nama: "Budi Hartono",
          noHp: "081234567890",
          alamatKtp: "Jl. Kenanga No. 12, Jakarta Timur",
          alamatTinggal: "Jl. Kenanga No. 12, Jakarta Timur",
          email: "customer@lokakavling.example.com",
          pekerjaan: "Karyawan Swasta",
          perusahaan: "PT Teknologi Nusantara",
          bank: "BRI",
        },
        {
          key: "cust2",
          userId: null,
          nikKtp: "3201020506880002",
          nama: "Siti Rahmawati",
          noHp: "081298765432",
          alamatKtp: "Jl. Cempaka Putih Tengah No. 7, Jakarta Pusat",
          alamatTinggal: "Jl. Cempaka Putih Tengah No. 7, Jakarta Pusat",
          email: "siti.rahmawati@example.com",
          pekerjaan: "Wiraswasta",
          perusahaan: "CV Berkah Niaga",
          bank: "BCA",
        },
        {
          key: "cust3",
          userId: null,
          nikKtp: "3275031208910003",
          nama: "Andi Wijaya",
          noHp: "081345678901",
          alamatKtp: "Perum Harapan Indah Blok E-4, Bekasi",
          alamatTinggal: "Perum Harapan Indah Blok E-4, Bekasi",
          email: "andi.wijaya@example.com",
          pekerjaan: "ASN / PNS",
          perusahaan: "Kementerian Keuangan",
          bank: "BSI",
        },
        {
          key: "cust4",
          userId: null,
          nikKtp: "3174042203890004",
          nama: "Dewi Lestari",
          noHp: "081567890123",
          alamatKtp: "Jl. Tebet Barat Dalam No. 19, Jakarta Selatan",
          alamatTinggal: "Jl. Tebet Barat Dalam No. 19, Jakarta Selatan",
          email: "dewi.lestari@example.com",
          pekerjaan: "Dokter",
          perusahaan: "RS Medika Sejahtera",
          bank: "Mandiri",
        },
        {
          key: "cust5",
          userId: null,
          nikKtp: "3271051409930005",
          nama: "Hendra Gunawan",
          noHp: "081789012345",
          alamatKtp: "Jl. Pajajaran No. 45, Bogor",
          alamatTinggal: "Jl. Pajajaran No. 45, Bogor",
          email: "hendra.gunawan@example.com",
          pekerjaan: "Manager Operasional",
          perusahaan: "PT Logistik Indonesia",
          bank: "Mandiri",
        },
        {
          key: "cust6",
          userId: null,
          nikKtp: "3674061811920006",
          nama: "Rina Kartika",
          noHp: "081890123456",
          alamatKtp: "Jl. Bintaro Utama Blok F-2, Tangerang Selatan",
          alamatTinggal: "Jl. Bintaro Utama Blok F-2, Tangerang Selatan",
          email: "rina.kartika@example.com",
          pekerjaan: "Akuntan",
          perusahaan: "KAP Partners",
          bank: "BRI",
        },
      ];

      const customers: Record<string, { id: number; nama: string }> = {};
      for (const c of customerSpecs) {
        const row = await tx.customer.upsert({
          where: { nikKtp: c.nikKtp },
          create: {
            userId: c.userId,
            nikKtp: c.nikKtp,
            nama: c.nama,
            noHp: c.noHp,
            alamatKtp: c.alamatKtp,
            alamatTinggal: c.alamatTinggal,
            email: c.email,
            pekerjaan: c.pekerjaan,
            perusahaan: c.perusahaan,
            bank: c.bank,
          },
          update: {
            userId: c.userId,
            nama: c.nama,
            noHp: c.noHp,
          },
        });
        customers[c.key] = row;
      }

      // 9. Penjualan (6 transactions covering LUNAS, PROSES, BOOKED, BATAL & KPR/CASH_KERAS/CASH_BERTAHAP)
      const trx1 = await tx.penjualan.upsert({
        where: { noTransaksi: "TRX-2026-001" },
        create: {
          noTransaksi: "TRX-2026-001",
          tanggal: new Date("2026-06-15"),
          customerId: customers.cust1.id,
          kavlingId: kavlings[`${perumahan1.id}-A-01`].id,
          caraPembayaran: PaymentMethod.KPR,
          hargaDasar: 485000000,
          hargaJual: 480000000,
          hargaPromosi: 480000000,
          diskonPenjualan: 5000000,
          bookingFee: 5000000,
          dp: 48000000,
          dpDibayar: 48000000,
          dpTidakDibayar: 0,
          bank: "BRI",
          bankKprNamaRekening: "BRI",
          bankKprAtasNamaRekening: "PT Loka Properti Nusantara",
          bankKprNoRekening: "038201001122301",
          nilaiPengajuanKpr: 427000000,
          plafonAwal: 427000000,
          plafonKredit: 427000000,
          plafonAcc: 427000000,
          biayaKpr: 12000000,
          rekeningTujuanId: rekBsi.id,
          status: PenjualanStatus.LUNAS,
          agentId: agent1.id,
          createdBy: users.marketing.username,
        },
        update: {},
      });

      const trx2 = await tx.penjualan.upsert({
        where: { noTransaksi: "TRX-2026-002" },
        create: {
          noTransaksi: "TRX-2026-002",
          tanggal: new Date("2026-07-02"),
          customerId: customers.cust2.id,
          kavlingId: kavlings[`${perumahan1.id}-A-02`].id,
          caraPembayaran: PaymentMethod.CASH_KERAS,
          hargaDasar: 620000000,
          hargaJual: 600000000,
          hargaPromosi: 600000000,
          diskonPenjualan: 20000000,
          bookingFee: 10000000,
          dp: 0,
          dpDibayar: 0,
          rekeningTujuanId: rekBca.id,
          status: PenjualanStatus.LUNAS,
          agentId: agent2.id,
          createdBy: users.marketing.username,
        },
        update: {},
      });

      const trx3 = await tx.penjualan.upsert({
        where: { noTransaksi: "TRX-2026-003" },
        create: {
          noTransaksi: "TRX-2026-003",
          tanggal: new Date("2026-08-10"),
          customerId: customers.cust3.id,
          kavlingId: kavlings[`${perumahan1.id}-A-03`].id,
          caraPembayaran: PaymentMethod.KPR,
          hargaDasar: 635000000,
          hargaJual: 635000000,
          bookingFee: 5000000,
          dp: 63500000,
          dpDibayar: 30000000,
          dpTidakDibayar: 33500000,
          bank: "BSI",
          bankKprNamaRekening: "BSI",
          bankKprAtasNamaRekening: "PT Loka Properti Nusantara",
          bankKprNoRekening: "7326575644",
          nilaiPengajuanKpr: 566500000,
          plafonAwal: 566500000,
          plafonKredit: 566500000,
          biayaKpr: 15000000,
          rekeningTujuanId: rekBsi.id,
          status: PenjualanStatus.PROSES,
          agentId: agent1.id,
          createdBy: users.marketing.username,
        },
        update: {},
      });

      const trx4 = await tx.penjualan.upsert({
        where: { noTransaksi: "TRX-2026-004" },
        create: {
          noTransaksi: "TRX-2026-004",
          tanggal: new Date("2026-09-05"),
          customerId: customers.cust4.id,
          kavlingId: kavlings[`${perumahan1.id}-B-01`].id,
          caraPembayaran: PaymentMethod.CASH_BERTAHAP,
          hargaDasar: 745000000,
          hargaJual: 740000000,
          diskonPenjualan: 5000000,
          bookingFee: 10000000,
          dp: 140000000,
          dpDibayar: 140000000,
          termin: 6,
          keteranganAngsuran: "Cicilan bertahap 6x @ Rp 98.333.333 / bulan",
          rekeningTujuanId: rekBca.id,
          status: PenjualanStatus.PROSES,
          agentId: agent3.id,
          createdBy: users.marketing.username,
        },
        update: {},
      });

      const trx5 = await tx.penjualan.upsert({
        where: { noTransaksi: "TRX-2026-005" },
        create: {
          noTransaksi: "TRX-2026-005",
          tanggal: new Date("2026-11-20"),
          customerId: customers.cust5.id,
          kavlingId: kavlings[`${perumahan1.id}-B-02`].id,
          caraPembayaran: PaymentMethod.KPR,
          hargaDasar: 760000000,
          hargaJual: 760000000,
          bookingFee: 5000000,
          dp: 76000000,
          bank: "Mandiri",
          nilaiPengajuanKpr: 679000000,
          rekeningTujuanId: rekBsi.id,
          status: PenjualanStatus.BOOKED,
          agentId: agent2.id,
          createdBy: users.marketing.username,
        },
        update: {},
      });

      const trx6 = await tx.penjualan.upsert({
        where: { noTransaksi: "TRX-2026-006" },
        create: {
          noTransaksi: "TRX-2026-006",
          tanggal: new Date("2026-10-01"),
          customerId: customers.cust6.id,
          kavlingId: kavlings[`${perumahan1.id}-R-01`].id,
          caraPembayaran: PaymentMethod.KPR,
          hargaDasar: 1250000000,
          hargaJual: 1250000000,
          bookingFee: 10000000,
          bank: "BRI",
          rekeningTujuanId: rekBsi.id,
          status: PenjualanStatus.BATAL,
          alasanBatal: "Pengajuan KPR ditolak karena rasio cicilan melebihi batas",
          bookingFeeLunasBatal: true,
          agentId: agent1.id,
          createdBy: users.marketing.username,
        },
        update: {},
      });

      const existingBatal = await tx.pengajuanBatal.findFirst({ where: { penjualanId: trx6.id } });
      if (!existingBatal) {
        await tx.pengajuanBatal.create({
          data: {
            penjualanId: trx6.id,
            alasan: "Pengajuan KPR ditolak oleh bank, unit dikembalikan ke status Available.",
            status: ApprovalStatus.APPROVED,
            requestedById: users.marketing.id,
            approvedById: users.admin.id,
          },
        });
      }

      // 10. ProgressPenjualan (Progress Administrasi)
      await tx.progressPenjualan.upsert({
        where: { penjualanId: trx1.id },
        create: {
          penjualanId: trx1.id,
          berkasCustomerValid: true,
          fileSp3k: "/uploads/demo/sp3k-trx-001.pdf",
          fileSuratPernyataanAkadKredit: "/uploads/demo/akad-kredit-trx-001.pdf",
          filePpjb: "/uploads/demo/ppjb-trx-001.pdf",
          fileAjb: "/uploads/demo/ajb-trx-001.pdf",
          fileSalinanAjb: "/uploads/demo/salinan-ajb-trx-001.pdf",
          fileBast: "/uploads/demo/bast-trx-001.pdf",
          nomorAjb: "AJB/104/VII/2026",
          tanggalAjb: new Date("2026-08-20"),
          nilaiAjb: 480000000,
          biayaBphtb: 21000000,
          biayaPph: 12000000,
          checklistBast: { listrik: true, air: true, kunci: true, kondisiBangunan: "Baik" },
        },
        update: {},
      });

      await tx.progressPenjualan.upsert({
        where: { penjualanId: trx2.id },
        create: {
          penjualanId: trx2.id,
          berkasCustomerValid: true,
          filePpjb: "/uploads/demo/ppjb-trx-002.pdf",
          fileAjb: "/uploads/demo/ajb-trx-002.pdf",
          fileBast: "/uploads/demo/bast-trx-002.pdf",
          nomorAjb: "AJB/118/VIII/2026",
          tanggalAjb: new Date("2026-09-10"),
          nilaiAjb: 600000000,
          biayaBphtb: 27000000,
          biayaPph: 15000000,
          checklistBast: { listrik: true, air: true, kunci: true, kondisiBangunan: "Baik" },
        },
        update: {},
      });

      await tx.progressPenjualan.upsert({
        where: { penjualanId: trx3.id },
        create: {
          penjualanId: trx3.id,
          berkasCustomerValid: true,
          fileSp3k: "/uploads/demo/sp3k-trx-003.pdf",
          filePpjb: "/uploads/demo/ppjb-trx-003.pdf",
        },
        update: {},
      });

      await tx.progressPenjualan.upsert({
        where: { penjualanId: trx4.id },
        create: {
          penjualanId: trx4.id,
          berkasCustomerValid: true,
          filePpjb: "/uploads/demo/ppjb-trx-004.pdf",
        },
        update: {},
      });

      // 11. Tagihan & Pembayaran
      const tagihanSpecs: {
        noTagihan: string;
        customerId: number;
        penjualanId: number;
        nominal: number;
        jatuhTempo: Date;
        status: PaymentStatus;
        tujuan: TagihanTujuan;
        pembayaran: string;
        fileBukti?: string;
      }[] = [
        {
          noTagihan: "INV-2026-001-BF",
          customerId: customers.cust1.id,
          penjualanId: trx1.id,
          nominal: 5000000,
          jatuhTempo: new Date("2026-06-20"),
          status: PaymentStatus.LUNAS,
          tujuan: TagihanTujuan.BOOKING_FEE,
          pembayaran: "Booking Fee Kavling A-01",
          fileBukti: "/uploads/demo/bukti-inv-001-bf.jpg",
        },
        {
          noTagihan: "INV-2026-001-DP",
          customerId: customers.cust1.id,
          penjualanId: trx1.id,
          nominal: 48000000,
          jatuhTempo: new Date("2026-07-15"),
          status: PaymentStatus.LUNAS,
          tujuan: TagihanTujuan.DP,
          pembayaran: "Uang Muka (DP 10%) Kavling A-01",
          fileBukti: "/uploads/demo/bukti-inv-001-dp.jpg",
        },
        {
          noTagihan: "INV-2026-001-KPR",
          customerId: customers.cust1.id,
          penjualanId: trx1.id,
          nominal: 427000000,
          jatuhTempo: new Date("2026-08-20"),
          status: PaymentStatus.LUNAS,
          tujuan: TagihanTujuan.HARGA_JUAL,
          pembayaran: "Pencairan Akad KPR BRI Kavling A-01",
          fileBukti: "/uploads/demo/bukti-inv-001-kpr.jpg",
        },
        {
          noTagihan: "INV-2026-002-BF",
          customerId: customers.cust2.id,
          penjualanId: trx2.id,
          nominal: 10000000,
          jatuhTempo: new Date("2026-07-05"),
          status: PaymentStatus.LUNAS,
          tujuan: TagihanTujuan.BOOKING_FEE,
          pembayaran: "Booking Fee Kavling A-02",
          fileBukti: "/uploads/demo/bukti-inv-002-bf.jpg",
        },
        {
          noTagihan: "INV-2026-002-CASH",
          customerId: customers.cust2.id,
          penjualanId: trx2.id,
          nominal: 590000000,
          jatuhTempo: new Date("2026-07-30"),
          status: PaymentStatus.LUNAS,
          tujuan: TagihanTujuan.HARGA_JUAL,
          pembayaran: "Pelunasan Cash Keras Kavling A-02",
          fileBukti: "/uploads/demo/bukti-inv-002-cash.jpg",
        },
        {
          noTagihan: "INV-2026-003-DP1",
          customerId: customers.cust3.id,
          penjualanId: trx3.id,
          nominal: 30000000,
          jatuhTempo: new Date("2026-09-10"),
          status: PaymentStatus.LUNAS,
          tujuan: TagihanTujuan.DP,
          pembayaran: "DP Tahap 1 Kavling A-03",
          fileBukti: "/uploads/demo/bukti-inv-003-dp1.jpg",
        },
        {
          noTagihan: "INV-2026-003-DP2",
          customerId: customers.cust3.id,
          penjualanId: trx3.id,
          nominal: 33500000,
          jatuhTempo: new Date("2026-12-15"),
          status: PaymentStatus.MENUNGGU_KONFIRMASI,
          tujuan: TagihanTujuan.DP,
          pembayaran: "DP Tahap 2 Kavling A-03",
          fileBukti: "/uploads/demo/bukti-inv-003-dp2.jpg",
        },
        {
          noTagihan: "INV-2026-004-T1",
          customerId: customers.cust4.id,
          penjualanId: trx4.id,
          nominal: 98333333,
          jatuhTempo: new Date("2026-10-05"),
          status: PaymentStatus.LUNAS,
          tujuan: TagihanTujuan.HARGA_JUAL,
          pembayaran: "Angsuran Cash Bertahap #1 Kavling B-01",
          fileBukti: "/uploads/demo/bukti-inv-004-t1.jpg",
        },
        {
          noTagihan: "INV-2026-004-T2",
          customerId: customers.cust4.id,
          penjualanId: trx4.id,
          nominal: 98333333,
          jatuhTempo: new Date("2026-12-20"),
          status: PaymentStatus.BELUM_BAYAR,
          tujuan: TagihanTujuan.HARGA_JUAL,
          pembayaran: "Angsuran Cash Bertahap #2 Kavling B-01",
        },
        {
          noTagihan: "INV-2026-005-DP",
          customerId: customers.cust5.id,
          penjualanId: trx5.id,
          nominal: 76000000,
          jatuhTempo: new Date("2026-12-25"),
          status: PaymentStatus.BELUM_BAYAR,
          tujuan: TagihanTujuan.DP,
          pembayaran: "Uang Muka (DP 10%) Kavling B-02",
        },
      ];

      for (const tg of tagihanSpecs) {
        await tx.tagihan.upsert({
          where: { noTagihan: tg.noTagihan },
          create: {
            noTagihan: tg.noTagihan,
            customerId: tg.customerId,
            penjualanId: tg.penjualanId,
            nominal: tg.nominal,
            jatuhTempo: tg.jatuhTempo,
            status: tg.status,
            tujuan: tg.tujuan,
            pembayaran: tg.pembayaran,
            fileBukti: tg.fileBukti ?? null,
            fileBuktiList: tg.fileBukti ? [tg.fileBukti] : undefined,
          },
          update: {},
        });
      }

      // 12. Pajak (DetailKavlingPajak, KodeBillingPph, SuketPph, FakturPajakPpn, NotarisPembayaran, BankKprPembayaran)
      await tx.detailKavlingPajak.upsert({
        where: { penjualanId: trx1.id },
        create: {
          penjualanId: trx1.id,
          notarisId: notaris1.id,
          lantai: "1",
          luasBangunan: "36",
          lokasiStrategis: "Standard",
          tanggalAkadPpjb: new Date("2026-07-05"),
          akadPpjb: notaris1.nama,
          tanggalAkadAjbPpat: new Date("2026-08-20"),
          tanggalPembayaranPph: new Date("2026-08-12"),
          tanggalPembayaranBphtb: new Date("2026-08-14"),
          pembiayaan: "KPR BRI",
          sp3r: SP3R.BANK,
          nrNilaiPenyerahan: 480000000,
          nrBiayaNotarisAjb: 5000000,
          nrBiayaNotarisPpjb: 1500000,
          nrBiayaAppraisal: 1500000,
          nrBiayaBphtb: 21000000,
          nrPpn: 52800000,
          nrPph: 12000000,
          pjNilaiPenyerahan: 480000000,
          pjBiayaKpr: 12000000,
          pjBiayaAjb: 5000000,
          pjBphtb: 21000000,
          pjPpn: 52800000,
          pjPph: 12000000,
          pjTotalBphtbPph: 33000000,
          ajbNjopTanahPerMeter: 2000000,
          ajbNjopTanah: 120000000,
          ajbNjopBangunanPerMeter: 2500000,
          ajbNjopBangunan: 90000000,
          ajbNjopTotal: 210000000,
          ajbPpn: 52800000,
          ajbBphtb: 21000000,
          ajbPph: 12000000,
          ajbTotalBphtbPph: 33000000,
          biayaNotaris: 5000000,
        },
        update: {},
      });

      await tx.detailKavlingPajak.upsert({
        where: { penjualanId: trx2.id },
        create: {
          penjualanId: trx2.id,
          notarisId: notaris2.id,
          lantai: "1",
          luasBangunan: "48",
          lokasiStrategis: "Hook",
          tanggalAkadPpjb: new Date("2026-07-20"),
          akadPpjb: notaris2.nama,
          tanggalAkadAjbPpat: new Date("2026-09-10"),
          tanggalPembayaranPph: new Date("2026-09-02"),
          tanggalPembayaranBphtb: new Date("2026-09-03"),
          pembiayaan: "Cash Keras",
          sp3r: SP3R.CASH,
          nrNilaiPenyerahan: 600000000,
          nrBiayaNotarisAjb: 4500000,
          nrBiayaBphtb: 27000000,
          nrPpn: 66000000,
          nrPph: 15000000,
          ajbPpn: 66000000,
          ajbBphtb: 27000000,
          ajbPph: 15000000,
          ajbTotalBphtbPph: 42000000,
          biayaNotaris: 4500000,
        },
        update: {},
      });

      await tx.kodeBillingPph.upsert({
        where: { penjualanId_sertifikatUrutan: { penjualanId: trx1.id, sertifikatUrutan: 1 } },
        create: {
          customerId: customers.cust1.id,
          penjualanId: trx1.id,
          sertifikatUrutan: 1,
          kodeBilling: "0411124026000101",
          fileBilling: "/uploads/demo/billing-pph-trx-001.pdf",
          fileBuktiBayar: "/uploads/demo/bukti-pph-trx-001.pdf",
          status: StatusKodeBillingPph.SUDAH_BAYAR,
          uploadedBy: users.finance.id,
          paidAt: new Date("2026-08-12"),
        },
        update: {},
      });

      await tx.kodeBillingPph.upsert({
        where: { penjualanId_sertifikatUrutan: { penjualanId: trx2.id, sertifikatUrutan: 1 } },
        create: {
          customerId: customers.cust2.id,
          penjualanId: trx2.id,
          sertifikatUrutan: 1,
          kodeBilling: "0411124026000201",
          fileBilling: "/uploads/demo/billing-pph-trx-002.pdf",
          fileBuktiBayar: "/uploads/demo/bukti-pph-trx-002.pdf",
          status: StatusKodeBillingPph.SUDAH_BAYAR,
          uploadedBy: users.finance.id,
          paidAt: new Date("2026-09-02"),
        },
        update: {},
      });

      await tx.kodeBillingPph.upsert({
        where: { penjualanId_sertifikatUrutan: { penjualanId: trx3.id, sertifikatUrutan: 1 } },
        create: {
          customerId: customers.cust3.id,
          penjualanId: trx3.id,
          sertifikatUrutan: 1,
          kodeBilling: "0411124026000301",
          fileBilling: "/uploads/demo/billing-pph-trx-003.pdf",
          status: StatusKodeBillingPph.MENUNGGU_BAYAR,
          uploadedBy: users.finance.id,
        },
        update: {},
      });

      await tx.suketPph.upsert({
        where: { penjualanId_sertifikatUrutan: { penjualanId: trx1.id, sertifikatUrutan: 1 } },
        create: {
          customerId: customers.cust1.id,
          penjualanId: trx1.id,
          sertifikatUrutan: 1,
          fileSuket: "/uploads/demo/suket-pph-trx-001.pdf",
          uploadedBy: users.finance.id,
        },
        update: {},
      });

      await tx.suketPph.upsert({
        where: { penjualanId_sertifikatUrutan: { penjualanId: trx2.id, sertifikatUrutan: 1 } },
        create: {
          customerId: customers.cust2.id,
          penjualanId: trx2.id,
          sertifikatUrutan: 1,
          fileSuket: "/uploads/demo/suket-pph-trx-002.pdf",
          uploadedBy: users.finance.id,
        },
        update: {},
      });

      await tx.fakturPajakPpn.upsert({
        where: { penjualanId_sertifikatUrutan: { penjualanId: trx1.id, sertifikatUrutan: 1 } },
        create: {
          customerId: customers.cust1.id,
          penjualanId: trx1.id,
          sertifikatUrutan: 1,
          fileFaktur: "/uploads/demo/faktur-ppn-trx-001.pdf",
          uploadedBy: users.finance.id,
        },
        update: {},
      });

      await tx.fakturPajakPpn.upsert({
        where: { penjualanId_sertifikatUrutan: { penjualanId: trx2.id, sertifikatUrutan: 1 } },
        create: {
          customerId: customers.cust2.id,
          penjualanId: trx2.id,
          sertifikatUrutan: 1,
          fileFaktur: "/uploads/demo/faktur-ppn-trx-002.pdf",
          uploadedBy: users.finance.id,
        },
        update: {},
      });

      await tx.notarisPembayaran.upsert({
        where: { penjualanId_jenis: { penjualanId: trx1.id, jenis: NotarisPembayaranJenis.BIAYA_NOTARIS } },
        create: {
          penjualanId: trx1.id,
          jenis: NotarisPembayaranJenis.BIAYA_NOTARIS,
          nominal: 5000000,
          status: NotarisPembayaranStatus.SUDAH_DIBAYAR,
          buktiPembayaran: "/uploads/demo/notaris-ajb-trx-001.pdf",
          tanggalPembayaran: new Date("2026-08-18"),
          dibayarOlehId: users.finance.id,
        },
        update: {},
      });

      await tx.notarisPembayaran.upsert({
        where: { penjualanId_jenis: { penjualanId: trx3.id, jenis: NotarisPembayaranJenis.BPHTB } },
        create: {
          penjualanId: trx3.id,
          jenis: NotarisPembayaranJenis.BPHTB,
          nominal: 28750000,
          status: NotarisPembayaranStatus.MENUNGGU_PEMBAYARAN,
        },
        update: {},
      });

      await tx.bankKprPembayaran.upsert({
        where: { penjualanId_jenis: { penjualanId: trx1.id, jenis: BankKprPembayaranJenis.BIAYA_APPRAISAL } },
        create: {
          penjualanId: trx1.id,
          jenis: BankKprPembayaranJenis.BIAYA_APPRAISAL,
          nominal: 1500000,
          status: BankKprPembayaranStatus.SUDAH_DIBAYAR,
          buktiPembayaran: "/uploads/demo/appraisal-trx-001.pdf",
          tanggalPembayaran: new Date("2026-07-25"),
          dibayarOlehId: users.finance.id,
        },
        update: {},
      });

      await tx.bankKprPembayaran.upsert({
        where: { penjualanId_jenis: { penjualanId: trx1.id, jenis: BankKprPembayaranJenis.BIAYA_KPR } },
        create: {
          penjualanId: trx1.id,
          jenis: BankKprPembayaranJenis.BIAYA_KPR,
          nominal: 12000000,
          status: BankKprPembayaranStatus.SUDAH_DIBAYAR,
          buktiPembayaran: "/uploads/demo/biaya-kpr-trx-001.pdf",
          tanggalPembayaran: new Date("2026-08-19"),
          dibayarOlehId: users.finance.id,
        },
        update: {},
      });

      await tx.bankKprPembayaran.upsert({
        where: { penjualanId_jenis: { penjualanId: trx3.id, jenis: BankKprPembayaranJenis.BIAYA_KPR } },
        create: {
          penjualanId: trx3.id,
          jenis: BankKprPembayaranJenis.BIAYA_KPR,
          nominal: 15000000,
          status: BankKprPembayaranStatus.MENUNGGU_PEMBAYARAN,
        },
        update: {},
      });

      // 13. Fee Agent & Agent Pencairan
      const fee1 = await tx.feeAgent.upsert({
        where: { penjualanId: trx1.id },
        create: {
          penjualanId: trx1.id,
          agentId: agent1.id,
          bookingNominal: 1000000,
          bookingTanggal: new Date("2026-06-22"),
          closingNominal: 2500000,
          closingTanggal: new Date("2026-07-15"),
          marketingNominal: 12000000,
          marketingTanggal: new Date("2026-08-25"),
        },
        update: {},
      });

      await tx.agentPencairan.upsert({
        where: { penjualanId_tahap: { penjualanId: trx1.id, tahap: AgentPencairanTahap.PPJB } },
        create: {
          feeAgentId: fee1.id,
          penjualanId: trx1.id,
          agentId: agent1.id,
          tahap: AgentPencairanTahap.PPJB,
          closingNominal: 2500000,
          marketingNominal: 6000000,
          potonganPph: 212500,
          totalNominal: 8287500,
          status: AgentPencairanStatus.SUDAH_DIBAYAR,
          buktiPembayaran: "/uploads/demo/pencairan-ppjb-trx-001.pdf",
          tanggalPembayaran: new Date("2026-07-18"),
          diajukanOlehId: users.marketing.id,
          dibayarOlehId: users.finance.id,
        },
        update: {},
      });

      await tx.agentPencairan.upsert({
        where: { penjualanId_tahap: { penjualanId: trx1.id, tahap: AgentPencairanTahap.AJB } },
        create: {
          feeAgentId: fee1.id,
          penjualanId: trx1.id,
          agentId: agent1.id,
          tahap: AgentPencairanTahap.AJB,
          closingNominal: 0,
          marketingNominal: 6000000,
          potonganPph: 150000,
          totalNominal: 5850000,
          status: AgentPencairanStatus.SUDAH_DIBAYAR,
          buktiPembayaran: "/uploads/demo/pencairan-ajb-trx-001.pdf",
          tanggalPembayaran: new Date("2026-08-25"),
          diajukanOlehId: users.marketing.id,
          dibayarOlehId: users.finance.id,
        },
        update: {},
      });

      const fee3 = await tx.feeAgent.upsert({
        where: { penjualanId: trx3.id },
        create: {
          penjualanId: trx3.id,
          agentId: agent1.id,
          bookingNominal: 1000000,
          bookingTanggal: new Date("2026-08-15"),
          closingNominal: 2500000,
          marketingNominal: 15875000,
        },
        update: {},
      });

      await tx.agentPencairan.upsert({
        where: { penjualanId_tahap: { penjualanId: trx3.id, tahap: AgentPencairanTahap.PPJB } },
        create: {
          feeAgentId: fee3.id,
          penjualanId: trx3.id,
          agentId: agent1.id,
          tahap: AgentPencairanTahap.PPJB,
          closingNominal: 2500000,
          marketingNominal: 7937500,
          potonganPph: 260938,
          totalNominal: 10176562,
          status: AgentPencairanStatus.MENUNGGU_PEMBAYARAN,
          diajukanOlehId: users.marketing.id,
        },
        update: {},
      });

      // 14. SPK Proyek, Pembayaran Termin, Kasbon, Upah Tukang, & Progress Proyek
      const spk1 = await tx.spk.upsert({
        where: { noSpk: "SPK-RMH-2026-001" },
        create: {
          noSpk: "SPK-RMH-2026-001",
          jenis: SpkJenis.RUMAH,
          terminScheme: SpkTerminScheme.RUMAH_DEFAULT,
          tanggalSpk: new Date("2026-06-20"),
          judulPekerjaan: "Pembangunan Unit Blok A-01 (Tipe Ansara 36/60)",
          nilaiKontrak: 145000000,
          bankRekeningPtId: rekBsi.id,
          nilaiSudahDibayarkan: 137750000,
          sisaNilaiKontrak: 7250000,
          mandorId: users.mandor1.id,
          statusApproval: ApprovalStatus.APPROVED,
          diajukanOlehId: users.pengawas.id,
          disetujuiOlehId: users.admin.id,
          tanggalDisetujui: new Date("2026-06-21"),
          jatuhTempo: new Date("2026-09-20"),
        },
        update: {},
      });

      await tx.spkPenjualan.upsert({
        where: { kavlingId: kavlings[`${perumahan1.id}-A-01`].id },
        create: { spkId: spk1.id, kavlingId: kavlings[`${perumahan1.id}-A-01`].id },
        update: {},
      });

      const spk2 = await tx.spk.upsert({
        where: { noSpk: "SPK-RMH-2026-002" },
        create: {
          noSpk: "SPK-RMH-2026-002",
          jenis: SpkJenis.RUMAH,
          terminScheme: SpkTerminScheme.RUMAH_25_4,
          tanggalSpk: new Date("2026-08-18"),
          judulPekerjaan: "Pembangunan Unit Blok A-03 (Tipe Asvara 48/72)",
          nilaiKontrak: 192000000,
          bankRekeningPtId: rekBsi.id,
          nilaiSudahDibayarkan: 63000000,
          sisaNilaiKontrak: 129000000,
          mandorId: users.mandor1.id,
          statusApproval: ApprovalStatus.APPROVED,
          diajukanOlehId: users.pengawas.id,
          disetujuiOlehId: users.admin.id,
          tanggalDisetujui: new Date("2026-08-19"),
          jatuhTempo: new Date("2026-12-30"),
        },
        update: {},
      });

      await tx.spkPenjualan.upsert({
        where: { kavlingId: kavlings[`${perumahan1.id}-A-03`].id },
        create: { spkId: spk2.id, kavlingId: kavlings[`${perumahan1.id}-A-03`].id },
        update: {},
      });

      const spkInfra = await tx.spk.upsert({
        where: { noSpk: "SPK-INF-2026-001" },
        create: {
          noSpk: "SPK-INF-2026-001",
          jenis: SpkJenis.INFRASTRUKTUR,
          terminScheme: SpkTerminScheme.INFRA_20_6,
          tanggalSpk: new Date("2026-07-01"),
          judulPekerjaan: "Pekerjaan Saluran & Jalan Cor Beton Zona 1",
          nilaiKontrak: 420000000,
          bankRekeningPtId: rekBca.id,
          zonaId: zona1.id,
          nilaiSudahDibayarkan: 84000000,
          sisaNilaiKontrak: 336000000,
          mandorId: users.mandor2.id,
          statusApproval: ApprovalStatus.APPROVED,
          diajukanOlehId: users.pengawas.id,
          disetujuiOlehId: users.admin.id,
          tanggalDisetujui: new Date("2026-07-02"),
          jatuhTempo: new Date("2026-12-31"),
        },
        update: {},
      });

      const infraItemNames = [
        "Galian",
        "Pemasangan buis / gorong gorong",
        "Kupas tanah",
        "Tebar makadam",
        "Pemasangan wiremesh",
      ];
      for (let i = 0; i < infraItemNames.length; i++) {
        const infraId = pekerjaanInfraMap.get(infraItemNames[i]);
        if (infraId) {
          await tx.spkPekerjaanInfra.upsert({
            where: { spkId_pekerjaanInfraId: { spkId: spkInfra.id, pekerjaanInfraId: infraId } },
            create: { spkId: spkInfra.id, pekerjaanInfraId: infraId, urutan: i + 1 },
            update: {},
          });
        }
      }

      // SPK Pembayaran: Termin + Kasbon + Upah Tukang
      const existingSpk1Pay = await tx.spkPembayaran.count({ where: { spkId: spk1.id } });
      if (existingSpk1Pay === 0) {
        await tx.spkPembayaran.createMany({
          data: [
            {
              spkId: spk1.id,
              jenis: SpkPembayaranJenis.TERMIN_55,
              nominal: 79750000,
              keterangan: "Termin 1 (55%) - Struktur & Atap Selesai",
              status: SpkPembayaranStatus.SUDAH_DIBAYAR,
              tanggalPembayaran: new Date("2026-07-28"),
              buktiPembayaran: "/uploads/demo/spk1-termin55.pdf",
              diajukanOlehId: users.pengawas.id,
              disetujuiOlehId: users.admin.id,
              tanggalDisetujui: new Date("2026-07-27"),
              dibayarOlehId: users.finance.id,
              mandorRekeningId: mandor1Rek.id,
            },
            {
              spkId: spk1.id,
              jenis: SpkPembayaranJenis.TERMIN_100,
              nominal: 58000000,
              keterangan: "Termin 2 (40%) - Finishing & BAST Unit A-01",
              status: SpkPembayaranStatus.SUDAH_DIBAYAR,
              tanggalPembayaran: new Date("2026-08-22"),
              buktiPembayaran: "/uploads/demo/spk1-termin100.pdf",
              diajukanOlehId: users.pengawas.id,
              disetujuiOlehId: users.admin.id,
              tanggalDisetujui: new Date("2026-08-21"),
              dibayarOlehId: users.finance.id,
              mandorRekeningId: mandor1Rek.id,
            },
          ],
        });
      }

      const existingSpk2Pay = await tx.spkPembayaran.count({ where: { spkId: spk2.id } });
      if (existingSpk2Pay === 0) {
        await tx.spkPembayaran.create({
          data: {
            spkId: spk2.id,
            jenis: SpkPembayaranJenis.TERMIN_RUMAH_25_1,
            nominal: 48000000,
            keterangan: "Termin 1 (25%) - Pondasi & Sloof Blok A-03",
            status: SpkPembayaranStatus.SUDAH_DIBAYAR,
            tanggalPembayaran: new Date("2026-09-12"),
            buktiPembayaran: "/uploads/demo/spk2-termin1.pdf",
            diajukanOlehId: users.pengawas.id,
            disetujuiOlehId: users.admin.id,
            tanggalDisetujui: new Date("2026-09-11"),
            dibayarOlehId: users.finance.id,
            mandorRekeningId: mandor1Rek.id,
          },
        });

        // Kasbon Material (dengan detail baris supplier)
        await tx.spkPembayaran.create({
          data: {
            spkId: spk2.id,
            jenis: SpkPembayaranJenis.KASBON,
            nominal: 15000000,
            keterangan: "Kasbon Material Besi & Semen Blok A-03",
            tanggalPo: new Date("2026-10-03"),
            mengurangiTermin: SpkKasbonTargetTermin.TERMIN_RUMAH_25_2,
            status: SpkPembayaranStatus.SUDAH_DIBAYAR,
            tanggalPembayaran: new Date("2026-10-04"),
            buktiPembayaran: "/uploads/demo/spk2-kasbon.pdf",
            diajukanOlehId: users.mandor1.id,
            disetujuiOlehId: users.admin.id,
            tanggalDisetujui: new Date("2026-10-04"),
            dibayarOlehId: users.finance.id,
            mandorRekeningId: mandor1Rek.id,
            kasbonBaris: {
              create: [
                {
                  namaSupplier: "TB Jaya Makmur",
                  keterangan: "Besi Beton 10mm & 12mm SNI (80 batang)",
                  tanggalPo: new Date("2026-10-02"),
                  nominal: 9500000,
                },
                {
                  namaSupplier: "UD Sumber Bangunan",
                  keterangan: "Semen Tiga Roda 50kg (75 sak)",
                  tanggalPo: new Date("2026-10-03"),
                  nominal: 5500000,
                },
              ],
            },
          },
        });

        // Upah Tukang (dengan detail baris per tukang)
        await tx.spkPembayaran.create({
          data: {
            spkId: spk2.id,
            jenis: SpkPembayaranJenis.UPAH,
            nominal: 15000000,
            keterangan: "Upah Tukang Periode 1-14 Nov 2026 Blok A-03",
            tanggalDari: new Date("2026-11-01"),
            tanggalSampai: new Date("2026-11-14"),
            mengurangiTermin: SpkKasbonTargetTermin.TERMIN_RUMAH_25_2,
            status: SpkPembayaranStatus.MENUNGGU_PEMBAYARAN,
            diajukanOlehId: users.mandor1.id,
            disetujuiOlehId: users.admin.id,
            tanggalDisetujui: new Date("2026-11-15"),
            mandorRekeningId: mandor1Rek.id,
            upahBaris: {
              create: [
                {
                  tukangId: tukangList[0].id,
                  nik: tukangList[0].nik,
                  nama: tukangList[0].nama,
                  nominal: 6000000,
                },
                {
                  tukangId: tukangList[1].id,
                  nik: tukangList[1].nik,
                  nama: tukangList[1].nama,
                  nominal: 5000000,
                },
                {
                  tukangId: tukangList[2].id,
                  nik: tukangList[2].nik,
                  nama: tukangList[2].nama,
                  nominal: 4000000,
                },
              ],
            },
          },
        });
      }

      const existingSpkInfraPay = await tx.spkPembayaran.count({ where: { spkId: spkInfra.id } });
      if (existingSpkInfraPay === 0) {
        await tx.spkPembayaran.create({
          data: {
            spkId: spkInfra.id,
            jenis: SpkPembayaranJenis.TERMIN_INFRA_20_1,
            nominal: 84000000,
            keterangan: "Termin 1 (20%) - Galian Saluran & Kupas Tanah Zona 1",
            status: SpkPembayaranStatus.SUDAH_DIBAYAR,
            tanggalPembayaran: new Date("2026-08-15"),
            buktiPembayaran: "/uploads/demo/spk-infra-termin1.pdf",
            diajukanOlehId: users.pengawas.id,
            disetujuiOlehId: users.admin.id,
            tanggalDisetujui: new Date("2026-08-14"),
            dibayarOlehId: users.finance.id,
            mandorRekeningId: mandor2Rek.id,
          },
        });
      }

      // Progress Proyek & Tahapan Proyek
      const prog1 = await tx.progressProyek.upsert({
        where: { spkId: spk1.id },
        create: {
          mandorId: users.mandor1.id,
          persentase: 100,
          penjualanId: trx1.id,
          kavlingId: kavlings[`${perumahan1.id}-A-01`].id,
          spkId: spk1.id,
        },
        update: {},
      });

      if ((await tx.tahapanProyek.count({ where: { progressProyekId: prog1.id } })) === 0) {
        await tx.tahapanProyek.createMany({
          data: [
            {
              progressProyekId: prog1.id,
              namaTahapan: "Pondasi & Sloof",
              persentase: 25,
              deskripsi: "Galian pondasi batu kali dan pengecoran sloof selesai.",
              tanggal: new Date("2026-07-05"),
              reportedById: users.mandor1.id,
            },
            {
              progressProyekId: prog1.id,
              namaTahapan: "Dinding & Rangka Atap",
              persentase: 60,
              deskripsi: "Pasangan hebel, plester aci, dan baja ringan selesai.",
              tanggal: new Date("2026-07-26"),
              reportedById: users.mandor1.id,
            },
            {
              progressProyekId: prog1.id,
              namaTahapan: "Finishing & Serah Terima",
              persentase: 100,
              deskripsi: "Pengecatan, pemasangan keramik, sanitair, dan instalasi listrik selesai 100%.",
              tanggal: new Date("2026-08-19"),
              reportedById: users.mandor1.id,
            },
          ],
        });
      }

      const prog2 = await tx.progressProyek.upsert({
        where: { spkId: spk2.id },
        create: {
          mandorId: users.mandor1.id,
          persentase: 55,
          penjualanId: trx3.id,
          kavlingId: kavlings[`${perumahan1.id}-A-03`].id,
          spkId: spk2.id,
        },
        update: {},
      });

      if ((await tx.tahapanProyek.count({ where: { progressProyekId: prog2.id } })) === 0) {
        await tx.tahapanProyek.createMany({
          data: [
            {
              progressProyekId: prog2.id,
              namaTahapan: "Pondasi & Sloof",
              persentase: 25,
              deskripsi: "Pondasi batu kali dan cakar ayam selesai.",
              tanggal: new Date("2026-09-10"),
              reportedById: users.mandor1.id,
            },
            {
              progressProyekId: prog2.id,
              namaTahapan: "Dinding & Dak Beton",
              persentase: 55,
              deskripsi: "Pasangan dinding bata ringan dan ring balok dalam tahap finishing.",
              tanggal: new Date("2026-11-12"),
              reportedById: users.mandor1.id,
            },
          ],
        });
      }

      const progInfra = await tx.progressProyek.upsert({
        where: { spkId: spkInfra.id },
        create: {
          mandorId: users.mandor2.id,
          persentase: 40,
          spkId: spkInfra.id,
        },
        update: {},
      });

      if ((await tx.tahapanProyek.count({ where: { progressProyekId: progInfra.id } })) === 0) {
        await tx.tahapanProyek.create({
          data: {
            progressProyekId: progInfra.id,
            namaTahapan: "Saluran & Sub-base Jalan",
            persentase: 40,
            deskripsi: "Pemasangan buis beton saluran utama dan pemadatan makadam selesai 40%.",
            tanggal: new Date("2026-10-18"),
            reportedById: users.mandor2.id,
          },
        });
      }

      // 15. Notifications & Audit Logs
      if ((await tx.notification.count()) === 0) {
        await tx.notification.createMany({
          data: [
            {
              userId: users.finance.id,
              type: NotificationType.UPLOAD_BUKTI,
              title: "Bukti Pembayaran DP Diunggah",
              message: "Andi Wijaya mengunggah bukti pembayaran DP Tahap 2 (INV-2026-003-DP2).",
              linkPath: "/tagihan",
              isRead: false,
            },
            {
              userId: users.finance.id,
              type: NotificationType.SPK_DISETUJUI,
              title: "Pengajuan Upah Tukang Siap Dibayar",
              message: "Upah Tukang Periode 1-14 Nov 2026 untuk SPK-RMH-2026-002 telah disetujui.",
              linkPath: "/spk",
              isRead: false,
            },
            {
              userId: users.admin.id,
              type: NotificationType.AGENT_PENCAIRAN,
              title: "Pengajuan Pencairan Fee Agent",
              message: "Pencairan tahap PPJB untuk TRX-2026-003 (Rizky Pratama) menunggu pembayaran.",
              linkPath: "/fee-agent",
              isRead: false,
            },
          ],
        });
      }

      if ((await tx.auditLog.count()) === 0) {
        await tx.auditLog.createMany({
          data: [
            {
              entityName: "Penjualan",
              entityId: String(trx1.id),
              action: ActionType.CREATE,
              changes: { noTransaksi: trx1.noTransaksi, status: PenjualanStatus.LUNAS },
              userId: users.marketing.id,
            },
            {
              entityName: "Spk",
              entityId: String(spk1.id),
              action: ActionType.UPDATE,
              changes: { noSpk: spk1.noSpk, statusApproval: ApprovalStatus.APPROVED },
              userId: users.admin.id,
            },
          ],
        });
      }

      return {
        usersCount: Object.keys(users).length,
        perumahanCount: 2,
        kavlingCount: kavlingSpecs.length,
        customerCount: customerSpecs.length,
        penjualanCount: 6,
        tagihanCount: tagihanSpecs.length,
        spkCount: 3,
      };
    },
    { maxWait: 10000, timeout: 60000 },
  );

  console.log("LokaKavling demo seed completed successfully:");
  console.log(`  - Demo Password (all accounts): ${DEMO_PASSWORD}`);
  console.log(`  - Users seeded: ${summary.usersCount} (Superadmin, Admin, Finance, Mandor, Pengawas, Marketing, Agent, Bank, Customer)`);
  console.log(`  - Master Data: ${summary.perumahanCount} Perumahan, ${summary.kavlingCount} Kavling, 2 Notaris, 3 Agent, 5 Tukang`);
  console.log(`  - Transactions: ${summary.customerCount} Customers, ${summary.penjualanCount} Penjualan, ${summary.tagihanCount} Tagihan, ${summary.spkCount} SPK`);
}

main()
  .catch((error) => {
    console.error("Seed failed:", error);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
