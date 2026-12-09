import { Link } from 'react-router-dom';

export function LandingFooter() {
  const year = new Date().getFullYear();

  return (
    <footer className="border-t border-slate-200 bg-white">
      <div className="mx-auto grid max-w-6xl gap-8 px-4 py-10 sm:px-6 md:grid-cols-[1.5fr_1fr_1fr]">
        <div>
          <div className="flex items-center gap-2.5">
            <span className="flex size-7 items-center justify-center rounded-lg bg-slate-900 text-xs font-bold text-white">
              LK
            </span>
            <p className="text-base font-bold tracking-tight text-slate-900">LokaKavling</p>
          </div>
          <p className="mt-2 max-w-sm text-sm leading-relaxed text-slate-500">
            Sistem manajemen properti, kavling, konstruksi SPK, dan keuangan terpadu — PT Loka
            Properti Nusantara (Portfolio Demo).
          </p>
          <p className="mt-4 text-xs text-slate-400">
            &copy; {year} LokaKavling. Seluruh data pada demo ini bersifat fiktif untuk keperluan portofolio.
          </p>
        </div>

        <nav aria-label="Navigasi bagian halaman" className="flex flex-col items-start gap-2.5">
          <p className="text-xs font-bold uppercase tracking-wider text-slate-900">Halaman</p>
          <a href="#fitur" className="text-sm text-slate-600 transition-colors hover:text-slate-950">
            Ringkasan Fitur
          </a>
          <a href="#portal" className="text-sm text-slate-600 transition-colors hover:text-slate-950">
            Portal &amp; Role
          </a>
          <a href="#tech-stack" className="text-sm text-slate-600 transition-colors hover:text-slate-950">
            Tech Stack
          </a>
        </nav>

        <nav aria-label="Akses portal" className="flex flex-col items-start gap-2.5">
          <p className="text-xs font-bold uppercase tracking-wider text-slate-900">Akses Portal</p>
          <Link to="/login" className="text-sm text-slate-600 transition-colors hover:text-slate-950">
            Login Internal &amp; Demo
          </Link>
          <Link to="/customer-login" className="text-sm text-slate-600 transition-colors hover:text-slate-950">
            Portal Customer
          </Link>
          <Link to="/agent-login" className="text-sm text-slate-600 transition-colors hover:text-slate-950">
            Portal Agent
          </Link>
          <Link to="/agent-register" className="text-sm text-slate-600 transition-colors hover:text-slate-950">
            Registrasi Agent Baru
          </Link>
        </nav>
      </div>
    </footer>
  );
}
