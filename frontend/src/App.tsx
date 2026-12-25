import { Suspense, lazy } from 'react';
import { BrowserRouter, Routes, Route, Navigate, useLocation } from 'react-router-dom';
import PageLoader from './pages/PageLoader';
import RootLayout from './components/layouts/RootLayout';
import { useAuth } from './context/AuthContext';
import { SESSION_EXPIRED_KEY } from './lib/axios';
import { AuthProvider } from './providers/AuthProvider';
import { QueryProvider } from './providers/QueryProvider';
import PermissionGuard from './components/layouts/PermissionGuard';
import AdministrasiProgressGuard from './components/layouts/AdministrasiProgressGuard';
import RouteTitleSync from './components/shared/RouteTitleSync';
import ErrorBoundary from './components/shared/ErrorBoundary';
import { ToastProvider } from './components/shared/ToastProvider';
import { ConfirmProvider } from './components/shared/ConfirmDialog';

const NotFound = lazy(() => import('./pages/Public/NotFound'));
const LandingPage = lazy(() => import('./pages/Public/LandingPage'));
const Login = lazy(() => import('./pages/Login'));
const Dashboard = lazy(() => import('./pages/Dashboard'));
const Penjualan = lazy(() => import('./pages/Management/Penjualan'));
const Kavling = lazy(() => import('./pages/Management/Kavling'));
const Notaris = lazy(() => import('./pages/Management/Notaris'));
const Bank = lazy(() => import('./pages/Management/Bank'));
const AdministrasiProgress = lazy(() => import('./pages/Customer/AdministrasiProgress'));
const CustomerKavling = lazy(() => import('./pages/Customer/Kavling'));
const Tagihan = lazy(() => import('./pages/Customer/Tagihan'));
const AgentPribadi = lazy(() => import('./pages/Marketing/AgentPribadi'));
const AgentPerusahaan = lazy(() => import('./pages/Marketing/AgentPerusahaan'));
const AgentRegisterSuccess = lazy(() => import('./pages/Public/AgentRegisterSuccess'));
const FeeAgent = lazy(() => import('./pages/Marketing/FeeAgent'));
const SPK = lazy(() => import('./pages/Proyek/SPK'));
const ApproveSpkKasbon = lazy(() => import('./pages/Proyek/ApproveSpkKasbon'));
const ApproveSpkKasbonAdmin = lazy(() => import('./pages/Proyek/ApproveSpkKasbonAdmin'));
const ApproveSpk = lazy(() => import('./pages/Proyek/ApproveSpk'));
const Tukang = lazy(() => import('./pages/Proyek/Tukang'));
const VerifyDocument = lazy(() => import('./pages/Public/VerifyDocument'));
const GantiKavling = lazy(() => import('./pages/Management/GantiKavling'));
const BatalTransaksi = lazy(() => import('./pages/Management/BatalTransaksi'));
const AuditLog = lazy(() => import('./pages/Management/AuditLog'));
const UpahTukang = lazy(() => import('./pages/Proyek/UpahTukang'));
const Progress = lazy(() => import('./pages/Proyek/Progress'));
const UserManagement = lazy(() => import('./pages/Management/User'));
const RolePermission = lazy(() => import('./pages/Management/RolePermission'));

const CustomerLogin = lazy(() => import('./pages/Public/CustomerLogin'));
const PortalDashboard = lazy(() => import('./pages/CustomerPortal/PortalDashboard'));
const CustomerDetail = lazy(() => import('./pages/Bank/CustomerDetail'));

const AgentLogin = lazy(() => import('./pages/Public/AgentLogin'));
const AgentRegister = lazy(() => import('./pages/Public/AgentRegister'));
const ProfilePage = lazy(() => import('./pages/ProfilePage'));
const ApprovePembayaran = lazy(() => import('./pages/Finance/ApprovePembayaran'));
const BayarKodeBillingPph = lazy(() => import('./pages/Finance/BayarKodeBillingPph'));
const BayarSpkPembayaran = lazy(() => import('./pages/Finance/BayarSpkPembayaran'));
const BayarNotarisPembayaran = lazy(() => import('./pages/Finance/BayarNotarisPembayaran'));
const BayarBankKprPembayaran = lazy(() => import('./pages/Finance/BayarBankKprPembayaran'));
const BayarAgent = lazy(() => import('./pages/Finance/BayarAgent'));
const LaporanEksekutif = lazy(() => import('./pages/Laporan/LaporanEksekutif'));
const LaporanPenjualan = lazy(() => import('./pages/Laporan/LaporanPenjualan'));
const LaporanProgressProyek = lazy(() => import('./pages/Laporan/LaporanProgressProyek'));
const LaporanBiayaProyek = lazy(() => import('./pages/Laporan/LaporanBiayaProyek'));
const LaporanKeuangan = lazy(() => import('./pages/Laporan/LaporanKeuangan'));
const LaporanMarketing = lazy(() => import('./pages/Laporan/LaporanMarketing'));
const LaporanRekapPembayaran = lazy(() => import('./pages/Laporan/LaporanRekapPembayaran'));
const LaporanPemasukanPenjualan = lazy(() => import('./pages/Laporan/LaporanPemasukanPenjualan'));
const LaporanRekapPemasukan = lazy(() => import('./pages/Laporan/LaporanRekapPemasukan'));
const ManajemenTransaksi = lazy(() => import('./pages/transaksi/ManajemenTransaksi'));

const PenjualanTagihanRedirect = () => {
  const { search } = useLocation();
  return <Navigate to={`/management/manajemen-transaksi${search}`} replace />;
};

const ProtectedRoute = ({ children }: { children: React.ReactNode }) => {
  const { isAuthenticated, user } = useAuth();
  const location = useLocation();

  if (!isAuthenticated) {
    let expiredRole: string | null = null;
    try {
      expiredRole = sessionStorage.getItem(SESSION_EXPIRED_KEY);
    } catch {
      // Ignore sessionStorage errors
    }
    if (expiredRole === 'AGENT') return <Navigate to="/agent-login" replace />;
    if (expiredRole === 'CUSTOMER') return <Navigate to="/customer-login" replace />;
    return <Navigate to="/login" state={{ from: location }} replace />;
  }
  if (user?.role === 'CUSTOMER') return <Navigate to="/portal" replace />;
  if (user?.role === 'AGENT' && (location.pathname === '/' || location.pathname === '/dashboard')) {
    return <Navigate to="/management/manajemen-transaksi" replace />;
  }
  if (user?.role === 'MANDOR' && (location.pathname === '/' || location.pathname === '/dashboard')) {
    return <Navigate to="/proyek/progress" replace />;
  }
  if (user?.role === 'PENGAWAS' && (location.pathname === '/' || location.pathname === '/dashboard')) {
    return <Navigate to="/proyek/approve-kasbon" replace />;
  }

  return <>{children}</>;
};

const CustomerPortalGuard = ({ children }: { children: React.ReactNode }) => {
  const { isAuthenticated, user } = useAuth();
  if (!isAuthenticated) return <Navigate to="/customer-login" replace />;
  if (user?.role !== 'CUSTOMER') return <Navigate to="/dashboard" replace />;
  return <>{children}</>;
};

const AgentPortalRedirect = () => {
  const { isAuthenticated, user } = useAuth();
  if (!isAuthenticated) return <Navigate to="/agent-login" replace />;
  if (user?.role !== 'AGENT') return <Navigate to="/dashboard" replace />;
  return <Navigate to="/profile" replace />;
};

const App = () => {
  return (
    <ErrorBoundary>
      <QueryProvider>
        <AuthProvider>
          <ToastProvider>
            <ConfirmProvider>
              <BrowserRouter>
                <RouteTitleSync />
                <Suspense fallback={<PageLoader />}>
            <Routes>
              <Route path="/" element={<LandingPage />} />
              <Route path="/login" element={<Login />} />

              {/* Routing Customer Portal */}
              <Route path="/customer-login" element={<CustomerLogin />} />
              <Route path="/verify/:id" element={<VerifyDocument />} />
              <Route path="/portal" element={
                <CustomerPortalGuard>
                  <PortalDashboard />
                </CustomerPortalGuard>
              } />

              {/* Routing Agent Portal */}
              <Route path="/agent-login" element={<AgentLogin />} />
              <Route path="/agent-register" element={<AgentRegister />} />
              <Route path="/agent-register-success" element={<AgentRegisterSuccess />} />
              <Route path="/agent-portal" element={<AgentPortalRedirect />} />

              <Route element={<ProtectedRoute><RootLayout /></ProtectedRoute>}>
                <Route path="profile" element={<ProfilePage />} />
                <Route path="dashboard" element={
                  <PermissionGuard resource="DASHBOARD"><Dashboard /></PermissionGuard>
                } />
                <Route path="finance/approve-pembayaran" element={<PermissionGuard resource="TAGIHAN"><ApprovePembayaran /></PermissionGuard>} />
                <Route path="finance/bayar-kode-billing-pph" element={<PermissionGuard resource="TAGIHAN"><BayarKodeBillingPph /></PermissionGuard>} />
                <Route path="finance/bayar-spk" element={<PermissionGuard resource="TAGIHAN"><BayarSpkPembayaran /></PermissionGuard>} />
                <Route path="finance/bayar-agent" element={<PermissionGuard resource="TAGIHAN"><BayarAgent /></PermissionGuard>} />
                <Route path="finance/bayar-notaris" element={<PermissionGuard resource="TAGIHAN"><BayarNotarisPembayaran /></PermissionGuard>} />
                <Route path="finance/bayar-kpr" element={<PermissionGuard resource="TAGIHAN"><BayarBankKprPembayaran /></PermissionGuard>} />
                <Route path="management/manajemen-transaksi" element={<PermissionGuard resource="PENJUALAN"><ManajemenTransaksi /></PermissionGuard>} />
                <Route path="management/penjualan" element={<PermissionGuard resource="PENJUALAN"><Penjualan /></PermissionGuard>} />
                <Route path="management/penjualan-tagihan" element={<PermissionGuard resource="PENJUALAN"><PenjualanTagihanRedirect /></PermissionGuard>} />
                <Route path="management/progress-penjualan" element={<Navigate to="/customer/administrasi?tab=progress-penjualan" replace />} />
                <Route path="management/ganti-kavling" element={<PermissionGuard resource="GANTI_KAVLING"><GantiKavling /></PermissionGuard>} />
                <Route path="management/batal-transaksi" element={<PermissionGuard resource="BATAL_TRANSAKSI"><BatalTransaksi /></PermissionGuard>} />
                <Route path="management/kavling" element={<PermissionGuard resource="KAVLING"><Kavling /></PermissionGuard>} />
                <Route path="management/notaris" element={<PermissionGuard resource="NOTARIS"><Notaris /></PermissionGuard>} />
                <Route path="management/bank" element={<PermissionGuard resource="BANK"><Bank /></PermissionGuard>} />
                <Route path="management/users" element={<PermissionGuard resource="USER"><UserManagement /></PermissionGuard>} />
                <Route path="management/role-permission" element={<PermissionGuard resource="ROLE_PERMISSION"><RolePermission /></PermissionGuard>} />
                <Route path="management/audit-log" element={<PermissionGuard resource="AUDIT_LOG"><AuditLog /></PermissionGuard>} />
                <Route path="customer/administrasi" element={<AdministrasiProgressGuard><AdministrasiProgress /></AdministrasiProgressGuard>} />
                <Route path="customer-detail/:id" element={
                  <PermissionGuard resource="CUSTOMER_DETAIL">
                    <CustomerDetail />
                  </PermissionGuard>
                } />
                <Route path="customer/kavling" element={<PermissionGuard resource="CUSTOMER_KAVLING"><CustomerKavling /></PermissionGuard>} />
                <Route path="customer/tagihan" element={<PermissionGuard resource="TAGIHAN"><Tagihan /></PermissionGuard>} />
                <Route path="marketing/agents" element={<Navigate to="/marketing/agents/pribadi" replace />} />
                <Route path="marketing/agents/pribadi" element={<PermissionGuard resource="AGENT"><AgentPribadi /></PermissionGuard>} />
                <Route path="marketing/agents/perusahaan" element={<PermissionGuard resource="AGENT"><AgentPerusahaan /></PermissionGuard>} />
                <Route path="marketing/fee-agent" element={<PermissionGuard resource="FEE_AGENT"><FeeAgent /></PermissionGuard>} />
                <Route path="marketing/perusahaan" element={<Navigate to="/marketing/agents/perusahaan?tab=perusahaan" replace />} />
                <Route path="proyek/spk" element={<PermissionGuard resource="SPK"><SPK /></PermissionGuard>} />
                <Route path="proyek/approve-spk" element={<PermissionGuard resource="SPK" roles={['ADMIN', 'SUPERADMIN']}><ApproveSpk /></PermissionGuard>} />
                <Route path="proyek/approve-kasbon" element={<PermissionGuard resource="SPK" roles={['PENGAWAS', 'SUPERADMIN']}><ApproveSpkKasbon /></PermissionGuard>} />
                <Route path="proyek/approve-kasbon-admin" element={<PermissionGuard resource="SPK" roles={['ADMIN', 'SUPERADMIN']}><ApproveSpkKasbonAdmin /></PermissionGuard>} />
                <Route path="proyek/tukang" element={<PermissionGuard resource="SPK"><Tukang /></PermissionGuard>} />
                <Route path="proyek/pembayaran/upah-tukang" element={<PermissionGuard roles={['FINANCE', 'ADMIN', 'SUPERADMIN']}><UpahTukang /></PermissionGuard>} />
                <Route path="proyek/progress" element={<PermissionGuard resource="PROGRESS_PROYEK"><Progress /></PermissionGuard>} />
                <Route path="laporan/eksekutif" element={<PermissionGuard resource="LAPORAN"><LaporanEksekutif /></PermissionGuard>} />
                <Route path="laporan/penjualan" element={<PermissionGuard resource="LAPORAN"><LaporanPenjualan /></PermissionGuard>} />
                <Route path="laporan/rekap-pembayaran" element={<PermissionGuard resource="LAPORAN"><LaporanRekapPembayaran /></PermissionGuard>} />
                <Route path="laporan/pemasukan-penjualan" element={<PermissionGuard resource="LAPORAN"><LaporanPemasukanPenjualan /></PermissionGuard>} />
                <Route path="laporan/rekap-pemasukan" element={<PermissionGuard resource="LAPORAN"><LaporanRekapPemasukan /></PermissionGuard>} />
                <Route path="laporan/progress-proyek" element={<PermissionGuard resource="LAPORAN"><LaporanProgressProyek /></PermissionGuard>} />
                <Route path="laporan/biaya-proyek" element={<PermissionGuard resource="LAPORAN"><LaporanBiayaProyek /></PermissionGuard>} />
                <Route path="laporan/keuangan" element={<PermissionGuard resource="LAPORAN" roles={['FINANCE', 'ADMIN', 'SUPERADMIN']}><LaporanKeuangan /></PermissionGuard>} />
                <Route path="laporan/marketing" element={<PermissionGuard resource="LAPORAN"><LaporanMarketing /></PermissionGuard>} />
              </Route>
              <Route path="*" element={<NotFound />} />
            </Routes>
                </Suspense>
              </BrowserRouter>
            </ConfirmProvider>
          </ToastProvider>
        </AuthProvider>
      </QueryProvider>
    </ErrorBoundary>
  );
};

export default App;