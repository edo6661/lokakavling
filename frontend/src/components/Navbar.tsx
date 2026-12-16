import { Menu, Building, ChevronDown } from 'lucide-react';
import { useLocation, useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { useAuth } from '../context/AuthContext';
import { useGetPerumahan } from '../hooks/queries/usePerumahan';
import NotificationBell from './NotificationBell';
import BrandLogo from './shared/BrandLogo';
import LanguageSwitcher from './shared/LanguageSwitcher';

interface NavbarProps {
  onMenuClick: () => void;
}

const ROUTE_TITLE_KEYS: Record<string, string> = {
  '/dashboard': 'titles.dashboard',
  '/profile': 'titles.profile',
  '/management/manajemen-transaksi': 'titles.manajemenTransaksi',
  '/management/penjualan': 'titles.penjualan',
  '/management/progress-penjualan': 'titles.administrasi',
  '/management/ganti-kavling': 'titles.gantiKavling',
  '/management/batal-transaksi': 'titles.batalTransaksi',
  '/management/kavling': 'titles.kavling',
  '/management/notaris': 'titles.notaris',
  '/management/bank': 'titles.bank',
  '/management/users': 'titles.users',
  '/management/role-permission': 'titles.rolePermission',
  '/management/audit-log': 'titles.auditLog',
  '/customer/administrasi': 'titles.administrasi',
  '/customer/kavling': 'titles.customerKavling',
  '/customer/tagihan': 'titles.customerTagihan',
  '/marketing/agents': 'titles.agentPribadi',
  '/marketing/agents/pribadi': 'titles.agentPribadi',
  '/marketing/agents/perusahaan': 'titles.agentPerusahaan',
  '/marketing/fee-agent': 'titles.feeAgent',
  '/finance/approve-pembayaran': 'titles.approvePembayaran',
  '/finance/bayar-kode-billing-pph': 'titles.bayarPph',
  '/finance/bayar-spk': 'titles.bayarSpk',
  '/finance/bayar-agent': 'titles.bayarAgent',
  '/finance/bayar-notaris': 'titles.bayarNotaris',
  '/finance/bayar-kpr': 'titles.bayarKpr',
  '/proyek/spk': 'titles.spk',
  '/proyek/approve-spk': 'titles.approveSpk',
  '/proyek/approve-kasbon': 'titles.approveKasbon',
  '/proyek/approve-kasbon-admin': 'titles.approveKasbonAdmin',
  '/proyek/tukang': 'titles.tukang',
  '/proyek/pembayaran/upah-tukang': 'titles.upahTukang',
  '/proyek/progress': 'titles.progressProyek',
  '/laporan/eksekutif': 'titles.laporanEksekutif',
  '/laporan/penjualan': 'titles.laporanPenjualan',
  '/laporan/rekap-pembayaran': 'titles.laporanRekapPembayaran',
  '/laporan/pemasukan-penjualan': 'titles.laporanPemasukanPenjualan',
  '/laporan/rekap-pemasukan': 'titles.laporanRekapPemasukan',
  '/laporan/progress-proyek': 'titles.laporanProgressProyek',
  '/laporan/biaya-proyek': 'titles.laporanBiayaProyek',
  '/laporan/keuangan': 'titles.laporanKeuangan',
  '/laporan/marketing': 'titles.laporanMarketing',
};

const NOTIFICATION_ROLES = new Set([
  'SUPERADMIN',
  'ADMIN',
  'FINANCE',
  'PENGAWAS',
  'MARKETING',
  'MANDOR',
]);

const Navbar = ({ onMenuClick }: NavbarProps) => {
  const { t } = useTranslation('nav');
  const location = useLocation();
  const navigate = useNavigate();
  const { user, selectedPerumahan, setSelectedPerumahan } = useAuth();

  const profileInitials = user?.username?.trim().slice(0, 2).toUpperCase() || 'U';
  const { data: perumahanList } = useGetPerumahan();
  const showNotifications = !!user && NOTIFICATION_ROLES.has(user.role);

  const getPageTitle = () => {
    const path = location.pathname;
    if (path === '/profile' && user?.role === 'AGENT') return t('sidebar.profile');
    if (ROUTE_TITLE_KEYS[path]) return t(ROUTE_TITLE_KEYS[path]);
    if (path.startsWith('/customer-detail')) return t('titles.customerDetail');
    const paths = path.split('/').filter(Boolean);
    let lastPath = paths[paths.length - 1] ?? '';
    if (!isNaN(Number(lastPath)) && paths.length > 1) lastPath = paths[paths.length - 2];
    return lastPath.charAt(0).toUpperCase() + lastPath.slice(1).replace(/-/g, ' ');
  };

  const getBreadcrumb = () => {
    const path = location.pathname;
    if (path === '/' || path === '/dashboard') return null;
    const parts = path.split('/').filter(Boolean);
    if (parts.length < 2) return null;
    return parts[0].charAt(0).toUpperCase() + parts[0].slice(1);
  };

  const breadcrumb = getBreadcrumb();

  const handleClusterChange = (e: React.ChangeEvent<HTMLSelectElement>) => {
    if (!perumahanList) return;
    const selected = perumahanList.find((p) => String(p.id) === e.target.value);
    if (selected) setSelectedPerumahan(selected);
  };

  return (
    <header className="no-print h-[64px] flex items-center justify-between gap-2 px-3 sm:px-4 md:px-6 bg-white border-b border-[#E2DDD3] sticky top-0 z-30 shrink-0">
      <div className="flex items-center gap-2 sm:gap-3 min-w-0">
        <button
          type="button"
          onClick={onMenuClick}
          aria-label={t('sidebar.openMenu')}
          className="md:hidden p-2 -ml-1 text-[#52605C] hover:text-[#16221F] hover:bg-[#EFECE5] rounded-[10px] cursor-pointer transition-colors shrink-0"
        >
          <Menu size={20} aria-hidden="true" />
        </button>

        <div className="flex items-center gap-2 md:hidden min-w-0">
          <BrandLogo variant="mark" size="sm" />
          {selectedPerumahan && perumahanList ? (
            <div className="relative flex items-center min-w-0 max-w-[140px]">
              <select
                aria-label={t('sidebar.selectCluster')}
                className="w-full appearance-none bg-[#F6F4EF] border border-[#E2DDD3] rounded-[8px] pl-2 pr-6 py-1 text-xs font-semibold text-[#16221F] outline-none truncate cursor-pointer"
                value={selectedPerumahan.id}
                onChange={handleClusterChange}
              >
                {perumahanList.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.nama}
                  </option>
                ))}
              </select>
              <ChevronDown size={12} className="pointer-events-none absolute right-1.5 text-[#52605C]" aria-hidden="true" />
            </div>
          ) : (
            <span className="font-bold text-[#16221F] text-sm truncate">LokaKavling</span>
          )}
        </div>

        <div className="hidden md:flex flex-col justify-center min-w-0">
          {breadcrumb && (
            <p className="text-[10px] font-semibold text-[#6E7B77] uppercase tracking-widest leading-none mb-0.5">
              {breadcrumb}
            </p>
          )}
          <h1
            className="text-[17px] font-bold text-[#16221F] tracking-tight leading-tight truncate"
            style={{ fontFamily: 'var(--font-heading)' }}
          >
            {getPageTitle()}
          </h1>
        </div>
      </div>

      <div className="flex items-center gap-2 shrink-0">
        {selectedPerumahan && perumahanList && (
          <div className="hidden md:flex items-center gap-2 bg-[#F6F4EF] border border-[#E2DDD3] rounded-[10px] px-3 py-1.5 hover:border-[#C9C2B4] transition-colors group">
            <Building size={14} className="text-[#C87D32] shrink-0" aria-hidden="true" />
            <select
              aria-label={t('sidebar.selectCluster')}
              className="bg-transparent border-none text-[13px] font-semibold text-[#16221F] focus:ring-0 cursor-pointer outline-none pr-1"
              value={selectedPerumahan.id}
              onChange={handleClusterChange}
            >
              {perumahanList.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.nama}
                </option>
              ))}
            </select>
            <ChevronDown size={12} className="text-[#52605C] shrink-0" aria-hidden="true" />
          </div>
        )}

        <LanguageSwitcher size="sm" />

        {showNotifications && <NotificationBell />}

        <button
          type="button"
          onClick={() => navigate('/profile')}
          title={t('sidebar.myProfile')}
          aria-label={t('sidebar.myProfile')}
          className="w-9 h-9 bg-[#14332D] hover:bg-[#1D473F] rounded-[10px] flex items-center justify-center text-[#F6F4EF] font-bold text-xs cursor-pointer transition-colors"
        >
          {profileInitials}
        </button>
      </div>
    </header>
  );
};

export default Navbar;
