import {
  Building2,
  FileBarChart2,
  HardHat,
  Landmark,
  Megaphone,
  QrCode,
  type LucideIcon,
} from 'lucide-react';

interface FeatureItem {
  title: string;
  badge: string;
  description: string;
  highlights: string[];
  icon: LucideIcon;
}

const FEATURES: readonly FeatureItem[] = [
  {
    title: 'Management & Kavling',
    badge: 'Operasional Inti',
    description:
      'Kendalikan inventaris unit perumahan lintas tipe dan status, proses ganti/batal kavling, serta relasi notaris dan bank KPR.',
    highlights: ['Master Kavling & Zona', 'Ganti & Batal Transaksi', 'Role Permission & Audit Log'],
    icon: Building2,
  },
  {
    title: 'Proyek & SPK Konstruksi',
    badge: 'Lapangan & Mandor',
    description:
      'Terbitkan SPK rumah dan infrastruktur dengan pantauan progres bertahap, manajemen tukang, serta approval kasbon berjenjang.',
    highlights: ['SPK Rumah & Infrastruktur', 'Approval Kasbon Pengawas/Admin', 'Upah Tukang & Progress Foto'],
    icon: HardHat,
  },
  {
    title: 'Finance & Perpajakan',
    badge: 'Keuangan & Kepatuhan',
    description:
      'Verifikasi pembayaran tagihan customer, pencairan termin SPK, pembayaran notaris & bank KPR, hingga pengelolaan PPh/PPN CoreTax.',
    highlights: ['Approve Pembayaran & Tagihan', 'Kode Billing PPh & CoreTax', 'Bayar SPK, Notaris & KPR'],
    icon: Landmark,
  },
  {
    title: 'Marketing & Agent Portal',
    badge: 'Penjualan & Komisi',
    description:
      'Kelola jaringan agent pribadi dan perusahaan, pendaftaran mandiri agent, serta perhitungan dan pencairan komisi penjualan.',
    highlights: ['Agent Pribadi & Perusahaan', 'Tracking & Pencairan Fee Agent', 'Registrasi Mandiri Agent'],
    icon: Megaphone,
  },
  {
    title: 'Customer Portal & Verifikasi QR',
    badge: 'Transparansi Pembeli',
    description:
      'Berikan akses portal khusus bagi pembeli untuk memantau progres pembangunan unit, jadwal tagihan, dan verifikasi keaslian dokumen.',
    highlights: ['Portal Pembeli (/portal)', 'Status Tagihan & Progres Rumah', 'Verifikasi Dokumen QR (/verify/:id)'],
    icon: QrCode,
  },
  {
    title: 'Laporan Eksekutif & Analitik',
    badge: 'Pengambilan Keputusan',
    description:
      'Ringkasan performa penjualan, arus pemasukan, biaya konstruksi, progres proyek, dan laporan keuangan siap cetak untuk manajemen.',
    highlights: ['Laporan Eksekutif & Penjualan', 'Biaya & Progress Proyek', 'Rekap Pemasukan & Keuangan'],
    icon: FileBarChart2,
  },
];

export function FeaturesSection() {
  return (
    <section id="fitur" className="scroll-mt-16 border-b border-slate-200 bg-slate-50/70">
      <div className="mx-auto max-w-6xl px-4 py-16 sm:px-6 md:py-24">
        <div className="max-w-2xl">
          <p className="text-xs font-bold uppercase tracking-widest text-blue-600">
            Modul Terintegrasi
          </p>
          <h2 className="mt-2 text-3xl font-bold tracking-tight text-slate-950 sm:text-4xl">
            Satu Ekosistem untuk Seluruh Siklus Bisnis Properti
          </h2>
          <p className="mt-4 text-base leading-relaxed text-slate-600">
            Dirancang untuk menghubungkan tim kantor, pengawas lapangan, finance, agent pemasaran,
            bank rekanan, dan pembeli rumah secara real-time.
          </p>
        </div>

        <div className="mt-12 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {FEATURES.map(({ title, badge, description, highlights, icon: Icon }) => (
            <article
              key={title}
              className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-6 shadow-sm transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md"
            >
              <div>
                <div className="flex items-center justify-between gap-3">
                  <div className="flex size-10 items-center justify-center rounded-xl bg-slate-900 text-white">
                    <Icon className="size-5" aria-hidden="true" strokeWidth={1.75} />
                  </div>
                  <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-semibold text-slate-600">
                    {badge}
                  </span>
                </div>
                <h3 className="mt-5 text-lg font-bold text-slate-900">{title}</h3>
                <p className="mt-2 text-sm leading-relaxed text-slate-600">{description}</p>
              </div>

              <ul className="mt-5 space-y-1.5 border-t border-slate-100 pt-4">
                {highlights.map((item) => (
                  <li key={item} className="flex items-center gap-2 text-xs font-medium text-slate-700">
                    <span className="size-1.5 shrink-0 rounded-full bg-blue-600" aria-hidden="true" />
                    {item}
                  </li>
                ))}
              </ul>
            </article>
          ))}
        </div>
      </div>
    </section>
  );
}
