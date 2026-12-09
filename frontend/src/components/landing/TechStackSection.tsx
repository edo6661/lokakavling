import { Code2, Database, FileCheck2, Layers } from 'lucide-react';

const STACK_GROUPS = [
  {
    category: 'Frontend Architecture',
    icon: Layers,
    items: [
      { name: 'React 19 + TypeScript', detail: 'Strict type-safety & lazy-loaded route splitting' },
      { name: 'Vite 7 + Tailwind CSS v4', detail: 'Build cepat dengan utilitas desain modern' },
      { name: 'TanStack Query & React Router v7', detail: 'Caching data API, guard role & navigasi terstruktur' },
      { name: 'Recharts & Framer Motion', detail: 'Visualisasi grafik keuangan & transisi antarmuka' },
    ],
  },
  {
    category: 'Backend & Keamanan',
    icon: Database,
    items: [
      { name: 'Node.js + Express 5', detail: 'REST API modular dengan validasi skema Zod' },
      { name: 'Prisma ORM + PostgreSQL', detail: 'Skema relasional multi-perumahan & seed idempotent' },
      { name: 'JWT Auth + RBAC Granular', detail: 'Kontrol akses per resource (read/create/update/delete)' },
      { name: 'Socket.IO & Rate Limiting', detail: 'Notifikasi real-time, Helmet, HPP & Pino logger' },
    ],
  },
  {
    category: 'Dokumen & Integrasi',
    icon: FileCheck2,
    items: [
      { name: 'PDFKit, pdf-lib & QRCode', detail: 'Generate SPR, kwitansi & verifikasi QR publik' },
      { name: 'ExcelJS & CoreTax Export', detail: 'Ekspor laporan keuangan & template perpajakan' },
      { name: 'Cloudinary / Cloudflare R2', detail: 'Penyimpanan aset media dengan fallback mode demo' },
      { name: 'Gemini AI & Telegram Bot', detail: 'Integrasi opsional yang aman tanpa kunci di lokal' },
    ],
  },
] as const;

export function TechStackSection() {
  return (
    <section id="tech-stack" className="scroll-mt-16 border-b border-slate-200 bg-slate-50/70">
      <div className="mx-auto max-w-6xl px-4 py-16 sm:px-6 md:py-24">
        <div className="flex flex-col justify-between gap-4 md:flex-row md:items-end">
          <div className="max-w-2xl">
            <p className="text-xs font-bold uppercase tracking-widest text-blue-600">
              Arsitektur &amp; Teknologi
            </p>
            <h2 className="mt-2 text-3xl font-bold tracking-tight text-slate-950 sm:text-4xl">
              Dibangun dengan Stack Full-Stack Modern
            </h2>
            <p className="mt-4 text-base leading-relaxed text-slate-600">
              Monorepo TypeScript terstruktur dengan pemisahan frontend dan backend yang siap dijalankan
              secara lokal maupun di lingkungan container Docker &amp; Nginx.
            </p>
          </div>
          <div className="inline-flex items-center gap-2 self-start rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-slate-700 shadow-sm">
            <Code2 className="size-4 text-blue-600" aria-hidden="true" />
            End-to-End TypeScript Monorepo
          </div>
        </div>

        <div className="mt-12 grid gap-6 lg:grid-cols-3">
          {STACK_GROUPS.map(({ category, icon: Icon, items }) => (
            <article
              key={category}
              className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm"
            >
              <div className="flex items-center gap-3 border-b border-slate-100 pb-4">
                <div className="flex size-9 items-center justify-center rounded-lg bg-blue-50 text-blue-700">
                  <Icon className="size-5" aria-hidden="true" />
                </div>
                <h3 className="text-base font-bold text-slate-900">{category}</h3>
              </div>

              <ul className="mt-4 space-y-3.5">
                {items.map((item) => (
                  <li key={item.name}>
                    <p className="text-sm font-semibold text-slate-900">{item.name}</p>
                    <p className="text-xs leading-relaxed text-slate-500">{item.detail}</p>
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
