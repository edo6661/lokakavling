import { useEffect } from 'react';
import { useLocation } from 'react-router-dom';
import { useTranslation } from 'react-i18next';

const EXACT_ROUTE_TITLE_KEYS: Record<string, string> = {
  '/': 'titles.landing',
  '/login': 'titles.login',
  '/customer-login': 'titles.customerLogin',
  '/agent-login': 'titles.agentLogin',
  '/agent-register': 'titles.agentRegister',
  '/agent-register-success': 'titles.agentRegisterSuccess',
  '/portal': 'titles.portal',
  '/profile': 'titles.profile',
  '/dashboard': 'titles.dashboard',
  '/finance/approve-pembayaran': 'titles.approvePembayaran',
  '/finance/bayar-kode-billing-pph': 'titles.bayarPph',
  '/finance/bayar-spk': 'titles.bayarSpk',
  '/finance/bayar-agent': 'titles.bayarAgent',
  '/finance/bayar-notaris': 'titles.bayarNotaris',
  '/finance/bayar-kpr': 'titles.bayarKpr',
  '/management/manajemen-transaksi': 'titles.manajemenTransaksi',
  '/management/penjualan': 'titles.penjualan',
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
  '/marketing/agents/pribadi': 'titles.agentPribadi',
  '/marketing/agents/perusahaan': 'titles.agentPerusahaan',
  '/marketing/fee-agent': 'titles.feeAgent',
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

function resolveTitleKey(pathname: string): string {
  if (EXACT_ROUTE_TITLE_KEYS[pathname]) {
    return EXACT_ROUTE_TITLE_KEYS[pathname];
  }
  if (pathname.startsWith('/verify/')) {
    return 'titles.verifyDocument';
  }
  if (pathname.startsWith('/customer-detail/')) {
    return 'titles.customerDetail';
  }
  return 'titles.notFound';
}

export function RouteTitleSync() {
  const { pathname } = useLocation();
  const { t, i18n } = useTranslation('nav');

  useEffect(() => {
    const key = resolveTitleKey(pathname);
    const pageTitle = t(key);
    document.title = pathname === '/' ? pageTitle : `${pageTitle} — LokaKavling`;
  }, [pathname, t, i18n.resolvedLanguage]);

  return null;
}

export default RouteTitleSync;
