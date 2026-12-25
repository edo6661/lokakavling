import { useState, type ReactNode } from 'react';
import { NavLink, useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import {
  LayoutDashboard,
  Briefcase,
  Users,
  UserCircle,
  FolderKanban,
  ChevronDown,
  X,
  ShoppingCart,
  LogOut,
  Banknote,
  ChevronLeft,
  ChevronRight,
  FileBarChart,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { canReadResource } from '../utils/permissions';
import { useSidebarBadges } from '../hooks/queries/useSidebarBadges';
import SidebarBadge from './ui/SidebarBadge';
import BrandLogo from './shared/BrandLogo';

const FINANCE_STAFF_ROLES = ['FINANCE', 'ADMIN', 'SUPERADMIN'] as const;
const ADMIN_STAFF_ROLES = ['ADMIN', 'SUPERADMIN'] as const;

type SubmenuChild = {
  titleKey: string;
  badgeTitle: string;
  path: string;
  resource?: string;
  pengawasOnly?: boolean;
  rolesOnly?: readonly string[];
};

type SubmenuItem =
  | {
      titleKey: string;
      badgeTitle: string;
      path: string;
      resource?: string;
      resources?: string[];
      pengawasOnly?: boolean;
      rolesOnly?: readonly string[];
    }
  | {
      titleKey: string;
      badgeTitle: string;
      resource?: string;
      resources?: string[];
      rolesOnly?: readonly string[];
      children: SubmenuChild[];
    };

type MenuItem = {
  id: string;
  titleKey: string;
  badgeTitle: string;
  icon: ReactNode;
  path?: string;
  submenus?: SubmenuItem[];
  agentOnly?: boolean;
};

const menuItems: MenuItem[] = [
  {
    id: 'dashboard',
    titleKey: 'sidebar.dashboard',
    badgeTitle: 'Dashboard',
    path: '/dashboard',
    icon: <LayoutDashboard size={18} strokeWidth={1.75} />,
  },
  {
    id: 'agent-profile',
    titleKey: 'sidebar.profile',
    badgeTitle: 'Profil Agent',
    path: '/profile',
    icon: <UserCircle size={18} strokeWidth={1.75} />,
    agentOnly: true,
  },
  {
    id: 'penjualan',
    titleKey: 'sidebar.sales',
    badgeTitle: 'Penjualan',
    icon: <ShoppingCart size={18} strokeWidth={1.75} />,
    submenus: [
      { titleKey: 'sidebar.manajemenTransaksi', badgeTitle: 'Manajemen Transaksi', path: '/management/manajemen-transaksi', resource: 'PENJUALAN' },
      { titleKey: 'sidebar.gantiKavling', badgeTitle: 'Ganti Kavling', path: '/management/ganti-kavling', resource: 'GANTI_KAVLING' },
      { titleKey: 'sidebar.batalTransaksi', badgeTitle: 'Batal Transaksi', path: '/management/batal-transaksi', resource: 'BATAL_TRANSAKSI' },
    ],
  },
  {
    id: 'management',
    titleKey: 'sidebar.management',
    badgeTitle: 'Management',
    icon: <Briefcase size={18} strokeWidth={1.75} />,
    submenus: [
      { titleKey: 'sidebar.kavling', badgeTitle: 'Kavling', path: '/management/kavling', resource: 'KAVLING' },
      { titleKey: 'sidebar.notaris', badgeTitle: 'Notaris', path: '/management/notaris', resource: 'NOTARIS' },
      { titleKey: 'sidebar.bank', badgeTitle: 'Bank', path: '/management/bank', resource: 'BANK' },
      { titleKey: 'sidebar.users', badgeTitle: 'User', path: '/management/users', resource: 'USER' },
      { titleKey: 'sidebar.rolePermission', badgeTitle: 'Akses & Role', path: '/management/role-permission', resource: 'ROLE_PERMISSION' },
      { titleKey: 'sidebar.auditLog', badgeTitle: 'Audit Log', path: '/management/audit-log', resource: 'AUDIT_LOG' },
    ],
  },
  {
    id: 'customer',
    titleKey: 'sidebar.customer',
    badgeTitle: 'Customer',
    icon: <Users size={18} strokeWidth={1.75} />,
    submenus: [
      { titleKey: 'sidebar.administrasi', badgeTitle: 'Administrasi', path: '/customer/administrasi', resources: ['CUSTOMER', 'PROGRESS_PENJUALAN'] },
    ],
  },
  {
    id: 'marketing',
    titleKey: 'sidebar.marketing',
    badgeTitle: 'Marketing',
    icon: <UserCircle size={18} strokeWidth={1.75} />,
    submenus: [
      {
        titleKey: 'sidebar.agents',
        badgeTitle: 'Agents',
        resource: 'AGENT',
        children: [
          { titleKey: 'sidebar.agentPribadi', badgeTitle: 'Agent Pribadi', path: '/marketing/agents/pribadi' },
          { titleKey: 'sidebar.agentPerusahaan', badgeTitle: 'Agent Perusahaan', path: '/marketing/agents/perusahaan' },
        ],
      },
      { titleKey: 'sidebar.feeAgent', badgeTitle: 'Riwayat Pencairan', path: '/marketing/fee-agent', resource: 'FEE_AGENT' },
    ],
  },
  {
    id: 'finance',
    titleKey: 'sidebar.finance',
    badgeTitle: 'Finance',
    icon: <Banknote size={18} strokeWidth={1.75} />,
    submenus: [
      { titleKey: 'sidebar.approvePembayaran', badgeTitle: 'Approve Pembayaran', path: '/finance/approve-pembayaran', resource: 'TAGIHAN', rolesOnly: FINANCE_STAFF_ROLES },
      { titleKey: 'sidebar.bayarPph', badgeTitle: 'Kode Billing PPh', path: '/finance/bayar-kode-billing-pph', resource: 'TAGIHAN', rolesOnly: FINANCE_STAFF_ROLES },
      { titleKey: 'sidebar.bayarSpk', badgeTitle: 'Bayar SPK', path: '/finance/bayar-spk', resource: 'TAGIHAN', rolesOnly: FINANCE_STAFF_ROLES },
      { titleKey: 'sidebar.bayarAgent', badgeTitle: 'Bayar Agent', path: '/finance/bayar-agent', resource: 'TAGIHAN', rolesOnly: FINANCE_STAFF_ROLES },
      { titleKey: 'sidebar.bayarNotaris', badgeTitle: 'Bayar Notaris', path: '/finance/bayar-notaris', resource: 'TAGIHAN', rolesOnly: FINANCE_STAFF_ROLES },
      { titleKey: 'sidebar.bayarKpr', badgeTitle: 'Bayar Bank KPR', path: '/finance/bayar-kpr', resource: 'TAGIHAN', rolesOnly: FINANCE_STAFF_ROLES },
    ],
  },
  {
    id: 'proyek',
    titleKey: 'sidebar.proyek',
    badgeTitle: 'Proyek',
    icon: <FolderKanban size={18} strokeWidth={1.75} />,
    submenus: [
      { titleKey: 'sidebar.spk', badgeTitle: 'SPK', path: '/proyek/spk', resource: 'SPK' },
      {
        titleKey: 'sidebar.approve',
        badgeTitle: 'Approve',
        resource: 'SPK',
        children: [
          { titleKey: 'sidebar.approveSpk', badgeTitle: 'Approve SPK', path: '/proyek/approve-spk', resource: 'SPK', rolesOnly: ADMIN_STAFF_ROLES },
          { titleKey: 'sidebar.approveKasbon', badgeTitle: 'Approve Pembayaran SPK', path: '/proyek/approve-kasbon', resource: 'SPK', pengawasOnly: true },
          { titleKey: 'sidebar.approveKasbonAdmin', badgeTitle: 'Approve Pembayaran SPK (PM)', path: '/proyek/approve-kasbon-admin', resource: 'SPK', rolesOnly: ADMIN_STAFF_ROLES },
        ],
      },
      {
        titleKey: 'sidebar.pembayaran',
        badgeTitle: 'Pembayaran',
        rolesOnly: FINANCE_STAFF_ROLES,
        children: [
          { titleKey: 'sidebar.upahTukang', badgeTitle: 'Upah Tukang', path: '/proyek/pembayaran/upah-tukang' },
        ],
      },
      { titleKey: 'sidebar.tukang', badgeTitle: 'Tukang', path: '/proyek/tukang', resource: 'SPK' },
      { titleKey: 'sidebar.progressProyek', badgeTitle: 'Progress Proyek', path: '/proyek/progress', resource: 'PROGRESS_PROYEK' },
    ],
  },
  {
    id: 'laporan',
    titleKey: 'sidebar.laporan',
    badgeTitle: 'Laporan',
    icon: <FileBarChart size={18} strokeWidth={1.75} />,
    submenus: [
      { titleKey: 'sidebar.laporanEksekutif', badgeTitle: 'Eksekutif', path: '/laporan/eksekutif', resource: 'LAPORAN' },
      { titleKey: 'sidebar.laporanPenjualan', badgeTitle: 'Penjualan & Koleksi', path: '/laporan/penjualan', resource: 'LAPORAN' },
      { titleKey: 'sidebar.laporanRekapPembayaran', badgeTitle: 'Rekap Pembayaran', path: '/laporan/rekap-pembayaran', resource: 'LAPORAN' },
      { titleKey: 'sidebar.laporanPemasukanPenjualan', badgeTitle: 'Pemasukan Penjualan', path: '/laporan/pemasukan-penjualan', resource: 'LAPORAN' },
      { titleKey: 'sidebar.laporanRekapPemasukan', badgeTitle: 'Rekap Pemasukan', path: '/laporan/rekap-pemasukan', resource: 'LAPORAN' },
      { titleKey: 'sidebar.laporanProgressProyek', badgeTitle: 'Progress Proyek', path: '/laporan/progress-proyek', resource: 'LAPORAN' },
      { titleKey: 'sidebar.laporanBiayaProyek', badgeTitle: 'Biaya Proyek', path: '/laporan/biaya-proyek', resource: 'LAPORAN' },
      { titleKey: 'sidebar.laporanKeuangan', badgeTitle: 'Keuangan', path: '/laporan/keuangan', resource: 'LAPORAN', rolesOnly: FINANCE_STAFF_ROLES },
      { titleKey: 'sidebar.laporanMarketing', badgeTitle: 'Marketing', path: '/laporan/marketing', resource: 'LAPORAN' },
    ],
  },
];

interface SidebarProps {
  isOpen: boolean;
  setIsOpen: (isOpen: boolean) => void;
}

const isSpkRumahPath = (pathname: string, search: string) =>
  pathname === '/proyek/spk' && !search.includes('tab=infra');

const isSpkInfraPath = (pathname: string, search: string) =>
  pathname === '/proyek/spk' && search.includes('tab=infra');

const isMenuPathActive = (path: string, pathname: string, search: string) => {
  const [pathWithoutSearch, pathSearch = ''] = path.split('?');
  if (pathSearch.includes('tab=infra')) return isSpkInfraPath(pathname, search);
  if (pathWithoutSearch === '/proyek/spk') return isSpkRumahPath(pathname, search);
  return pathname === pathWithoutSearch || pathname.startsWith(`${pathWithoutSearch}/`);
};

const Sidebar = ({ isOpen, setIsOpen }: SidebarProps) => {
  const { t } = useTranslation('nav');
  const location = useLocation();
  const [searchParams] = useSearchParams();
  const locationSearch = location.search || (searchParams.toString() ? `?${searchParams.toString()}` : '');
  const navigate = useNavigate();
  const { user, logout } = useAuth();
  const [isCollapsed, setIsCollapsed] = useState(false);
  const { getBadgeForPath, getSectionBadge } = useSidebarBadges();

  const canAccessSubmenuChild = (child: SubmenuChild) => {
    if (child.rolesOnly && (!user?.role || !child.rolesOnly.includes(user.role))) {
      return false;
    }
    if (child.pengawasOnly) {
      return user?.role === 'PENGAWAS' || user?.role === 'SUPERADMIN';
    }
    if (!child.resource) return true;
    return canReadResource(user, child.resource);
  };

  const canAccessSubmenu = (sub: SubmenuItem) => {
    if ('rolesOnly' in sub && sub.rolesOnly && (!user?.role || !sub.rolesOnly.includes(user.role))) {
      return false;
    }
    if ('pengawasOnly' in sub && sub.pengawasOnly) {
      return user?.role === 'PENGAWAS' || user?.role === 'SUPERADMIN';
    }
    if ('resources' in sub && sub.resources) {
      return sub.resources.some((resource) => canReadResource(user, resource));
    }
    if (!sub.resource) return true;
    return canReadResource(user, sub.resource);
  };

  const filteredMenuItems = menuItems
    .map((item) => {
      if (item.agentOnly && user?.role !== 'AGENT') return null;
      if (!item.agentOnly && user?.role === 'AGENT' && item.path === '/dashboard') return null;
      if (user?.role === 'AGENT' && item.id === 'management') return null;
      if (user?.role === 'MANDOR' && item.id === 'penjualan') return null;
      if (!item.submenus) {
        if (item.path === '/dashboard' && (user?.role === 'MANDOR' || user?.role === 'PENGAWAS')) {
          return null;
        }
        return item;
      }
      const filteredSubmenus = item.submenus
        .filter(canAccessSubmenu)
        .map((sub) => {
          if ('children' in sub && sub.children) {
            return { ...sub, children: sub.children.filter(canAccessSubmenuChild) };
          }
          if (user?.role === 'SUPERADMIN' && 'path' in sub && sub.path === '/proyek/spk') {
            return {
              titleKey: 'sidebar.spk',
              badgeTitle: 'SPK',
              resource: 'SPK',
              children: [
                { titleKey: 'sidebar.spkRumah', badgeTitle: 'SPK Rumah', path: '/proyek/spk' },
                { titleKey: 'sidebar.spkInfra', badgeTitle: 'SPK Infrastruktur', path: '/proyek/spk?tab=infra' },
              ],
            };
          }
          return sub;
        })
        .filter((sub) => {
          if ('children' in sub && sub.children) return sub.children.length > 0;
          return true;
        });
      return { ...item, submenus: filteredSubmenus };
    })
    .filter((item): item is MenuItem => {
      if (!item) return false;
      return item.submenus ? item.submenus.length > 0 : true;
    });

  const isSubmenuPathActive = (sub: SubmenuItem) => {
    if ('path' in sub && sub.path) {
      if (sub.path === '/proyek/spk') {
        return location.pathname === '/proyek/spk';
      }
      return location.pathname === sub.path || location.pathname.startsWith(`${sub.path}/`);
    }
    if ('children' in sub && sub.children) {
      return sub.children.some((child) =>
        isMenuPathActive(child.path, location.pathname, locationSearch),
      );
    }
    return false;
  };

  const [openMenus, setOpenMenus] = useState<Record<string, boolean>>(() => {
    const initialOpenMenus: Record<string, boolean> = {};
    menuItems.forEach((item) => {
      if (item.submenus?.some(isSubmenuPathActive)) {
        initialOpenMenus[item.id] = true;
      }
    });
    return initialOpenMenus;
  });

  const [openSubMenus, setOpenSubMenus] = useState<Record<string, boolean>>(() => {
    const initialOpenSubMenus: Record<string, boolean> = {};
    menuItems.forEach((item) => {
      item.submenus?.forEach((sub) => {
        if (
          'children' in sub &&
          sub.children?.some((child) =>
            isMenuPathActive(child.path, location.pathname, locationSearch),
          )
        ) {
          initialOpenSubMenus[`${item.id}::${sub.titleKey}`] = true;
        }
      });
    });
    return initialOpenSubMenus;
  });

  const handleMenuClick = (id: string) => {
    if (isCollapsed) {
      setIsCollapsed(false);
      setOpenMenus((prev) => ({ ...prev, [id]: true }));
    } else {
      setOpenMenus((prev) => ({ ...prev, [id]: !prev[id] }));
    }
  };

  const checkActive = (path?: string, submenus?: SubmenuItem[]) => {
    if (path && location.pathname === path) return true;
    if (submenus && submenus.some(isSubmenuPathActive)) return true;
    return false;
  };

  const handleSubMenuClick = (parentId: string, subKeyName: string) => {
    const key = `${parentId}::${subKeyName}`;
    if (isCollapsed) {
      setIsCollapsed(false);
      setOpenMenus((prev) => ({ ...prev, [parentId]: true }));
      setOpenSubMenus((prev) => ({ ...prev, [key]: true }));
    } else {
      setOpenSubMenus((prev) => ({ ...prev, [key]: !prev[key] }));
    }
  };

  const handleLogout = () => {
    const isAgent = user?.role === 'AGENT';
    setIsOpen(false);
    logout();
    navigate(isAgent ? '/agent-login' : '/login', { replace: true });
  };

  const handleMobileLinkClick = () => {
    setIsOpen(false);
  };

  const sidebarWidth = isCollapsed ? 'md:w-[72px]' : 'md:w-[260px]';

  return (
    <>
      {isOpen && (
        <div
          aria-hidden="true"
          className="no-print fixed inset-0 z-40 bg-[#0F2420]/60 backdrop-blur-[2px] md:hidden"
          onClick={() => setIsOpen(false)}
        />
      )}

      <aside
        className={`
          no-print fixed inset-y-0 left-0 z-50 flex flex-col
          bg-[#0F2420] text-[#CBD7D3] border-r border-white/10
          transition-all duration-200 ease-out shrink-0
          md:static md:translate-x-0
          ${isOpen ? 'translate-x-0 w-[260px] shadow-2xl' : '-translate-x-full w-[260px] shadow-none'}
          ${sidebarWidth}
        `}
      >
        <button
          type="button"
          onClick={() => setIsCollapsed(!isCollapsed)}
          aria-label={isCollapsed ? t('sidebar.expandSidebar') : t('sidebar.collapseSidebar')}
          className="hidden md:flex absolute -right-3.5 top-7 z-50 w-7 h-7 bg-[#0F2420] border border-white/15 text-[#CBD7D3] hover:text-white shadow-md rounded-full items-center justify-center cursor-pointer transition-colors"
        >
          {isCollapsed ? <ChevronRight size={14} aria-hidden="true" /> : <ChevronLeft size={14} aria-hidden="true" />}
        </button>

        <div className={`h-[64px] flex items-center shrink-0 px-4 border-b border-white/10 ${isCollapsed ? 'md:px-0 md:justify-center' : ''}`}>
          <BrandLogo variant={isCollapsed ? 'mark' : 'full'} theme="dark" size="sm" />
          <button
            type="button"
            onClick={() => setIsOpen(false)}
            aria-label={t('sidebar.closeSidebar')}
            className="md:hidden ml-auto p-2 text-[#CBD7D3] hover:text-white hover:bg-white/10 rounded-[10px] transition-colors cursor-pointer"
          >
            <X size={18} aria-hidden="true" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto overflow-x-hidden py-4 custom-scrollbar">
          <nav className="px-3 space-y-0.5">
            {filteredMenuItems.map((item) => {
              const title = t(item.titleKey);
              const hasSubmenus = !!item.submenus;
              const isActive = checkActive(item.path, item.submenus);
              const isOpenMenu = openMenus[item.id];
              const sectionBadge = getSectionBadge(item.badgeTitle);

              return (
                <div key={item.id}>
                  {hasSubmenus ? (
                    <>
                      <button
                        type="button"
                        onClick={() => handleMenuClick(item.id)}
                        title={isCollapsed ? title : undefined}
                        className={`
                          w-full flex items-center py-2.5 rounded-[10px] transition-colors group cursor-pointer
                          ${isCollapsed ? 'md:px-0 md:justify-center px-3' : 'px-3 justify-between'}
                          ${isActive
                            ? 'bg-white/10 text-white'
                            : 'text-[#CBD7D3] hover:bg-white/[0.06] hover:text-white'
                          }
                        `}
                      >
                        <div className={`flex items-center gap-3 min-w-0 ${isCollapsed ? 'md:gap-0' : ''}`}>
                          <span className={`relative shrink-0 transition-colors ${isActive ? 'text-[#F6C38A]' : 'text-[#8FA59E] group-hover:text-[#CBD7D3]'}`}>
                            {item.icon}
                            {isCollapsed && sectionBadge > 0 && (
                              <SidebarBadge count={sectionBadge} variant="compact" />
                            )}
                          </span>
                          <span className={`text-[13px] font-medium tracking-tight whitespace-nowrap transition-all duration-200 ${isCollapsed ? 'md:w-0 md:opacity-0 md:overflow-hidden' : 'w-auto opacity-100'}`}>
                            {title}
                          </span>
                        </div>
                        <div className={`flex items-center gap-2 shrink-0 ${isCollapsed ? 'md:hidden' : ''}`}>
                          {!isCollapsed && sectionBadge > 0 && (
                            <SidebarBadge count={sectionBadge} />
                          )}
                          <ChevronDown
                            size={13}
                            aria-hidden="true"
                            className={`transition-transform duration-200 text-[#8FA59E] ${isOpenMenu ? 'rotate-180 text-[#CBD7D3]' : ''}`}
                          />
                        </div>
                      </button>

                      <div className={`overflow-hidden transition-all duration-200 ease-out ${isOpenMenu && !isCollapsed ? 'max-h-[700px] opacity-100' : 'max-h-0 opacity-0'}`}>
                        <div className="ml-4 mt-0.5 mb-1 pl-3 border-l border-white/10 space-y-0.5">
                          {item.submenus!.map((sub) => {
                            const subTitle = t(sub.titleKey);
                            if ('children' in sub && sub.children) {
                              const subKey = `${item.id}::${sub.titleKey}`;
                              const isNestedOpen = openSubMenus[subKey];
                              const isNestedActive = isSubmenuPathActive(sub);
                              const nestedBadgeCount = sub.children.reduce(
                                (sum, child) => sum + getBadgeForPath(child.path),
                                0,
                              );

                              return (
                                <div key={sub.titleKey}>
                                  <button
                                    type="button"
                                    onClick={() => handleSubMenuClick(item.id, sub.titleKey)}
                                    className={`
                                      w-full flex items-center justify-between gap-2 px-3 py-2 rounded-[8px] text-[12px] font-medium transition-colors cursor-pointer
                                      ${isNestedActive
                                        ? 'bg-white/10 text-white'
                                        : 'text-[#9FB2AC] hover:text-white hover:bg-white/[0.06]'
                                      }
                                    `}
                                  >
                                    <span className="flex items-center gap-2 min-w-0">
                                      <span className="w-1 h-1 rounded-full bg-current opacity-60 shrink-0" />
                                      <span className="truncate">{subTitle}</span>
                                    </span>
                                    <span className="flex items-center gap-1.5 shrink-0">
                                      <SidebarBadge count={nestedBadgeCount} />
                                      <ChevronDown
                                        size={12}
                                        aria-hidden="true"
                                        className={`transition-transform duration-200 ${isNestedOpen ? 'rotate-180' : ''}`}
                                      />
                                    </span>
                                  </button>

                                  <div className={`overflow-hidden transition-all duration-200 ease-out ${isNestedOpen ? 'max-h-52 opacity-100' : 'max-h-0 opacity-0'}`}>
                                    <div className="ml-3 mt-0.5 pl-3 border-l border-white/10 space-y-0.5">
                                      {sub.children.map((child) => {
                                        const badgeCount = getBadgeForPath(child.path);
                                        const childLinkActive = isMenuPathActive(
                                          child.path,
                                          location.pathname,
                                          locationSearch,
                                        );
                                        return (
                                          <NavLink
                                            key={child.path}
                                            to={child.path}
                                            onClick={handleMobileLinkClick}
                                            className={`
                                              flex items-center gap-2 px-3 py-2 rounded-[8px] text-[11px] font-medium transition-colors
                                              ${childLinkActive
                                                ? 'bg-[#C87D32]/20 text-[#F6C38A] font-semibold'
                                                : 'text-[#9FB2AC] hover:text-white hover:bg-white/[0.06]'
                                              }
                                            `}
                                          >
                                            <span className="w-1 h-1 rounded-full bg-current opacity-60 shrink-0" />
                                            <span className="flex-1 truncate">{t(child.titleKey)}</span>
                                            <SidebarBadge count={badgeCount} />
                                          </NavLink>
                                        );
                                      })}
                                    </div>
                                  </div>
                                </div>
                              );
                            }

                            if (!('path' in sub)) return null;

                            const badgeCount = getBadgeForPath(sub.path);
                            return (
                              <NavLink
                                key={sub.path}
                                to={sub.path}
                                end
                                onClick={handleMobileLinkClick}
                                className={({ isActive: linkActive }) => `
                                  flex items-center gap-2 px-3 py-2 rounded-[8px] text-[12px] font-medium transition-colors
                                  ${linkActive
                                    ? 'bg-[#C87D32]/20 text-[#F6C38A] font-semibold'
                                    : 'text-[#9FB2AC] hover:text-white hover:bg-white/[0.06]'
                                  }
                                `}
                              >
                                <span className="w-1 h-1 rounded-full bg-current opacity-60 shrink-0" />
                                <span className="flex-1 truncate">{subTitle}</span>
                                <SidebarBadge count={badgeCount} />
                              </NavLink>
                            );
                          })}
                        </div>
                      </div>
                    </>
                  ) : (
                    <NavLink
                      to={item.path!}
                      title={isCollapsed ? title : undefined}
                      onClick={handleMobileLinkClick}
                      className={({ isActive: linkActive }) => `
                        w-full flex items-center py-2.5 rounded-[10px] transition-colors group cursor-pointer
                        ${isCollapsed ? 'md:px-0 md:justify-center px-3' : 'px-3'}
                        ${linkActive
                          ? 'bg-[#C87D32]/20 text-[#F6C38A]'
                          : 'text-[#CBD7D3] hover:bg-white/[0.06] hover:text-white'
                        }
                      `}
                    >
                      {({ isActive: linkActive }) => (
                        <div className={`flex items-center gap-3 ${isCollapsed ? 'md:gap-0' : ''}`}>
                          <span className={`shrink-0 transition-colors ${linkActive ? 'text-[#F6C38A]' : 'text-[#8FA59E] group-hover:text-white'}`}>
                            {item.icon}
                          </span>
                          <span className={`text-[13px] font-medium tracking-tight whitespace-nowrap transition-all duration-200 ${isCollapsed ? 'md:w-0 md:opacity-0 md:overflow-hidden' : 'w-auto opacity-100'}`}>
                            {title}
                          </span>
                        </div>
                      )}
                    </NavLink>
                  )}
                </div>
              );
            })}
          </nav>
        </div>

        <div className={`shrink-0 border-t border-white/10 p-3 ${isCollapsed ? 'md:flex md:flex-col md:items-center' : ''}`}>
          {!isCollapsed && (
            <div className="flex items-center gap-3 px-3 py-2 mb-2 rounded-[10px] bg-white/[0.06]">
              <div className="w-8 h-8 rounded-full bg-[#C87D32] flex items-center justify-center text-white font-bold text-xs shrink-0">
                {user?.username?.trim().slice(0, 2).toUpperCase() || 'U'}
              </div>
              <div className="flex-1 min-w-0">
                <p className="text-[13px] font-semibold text-white truncate">{user?.username}</p>
                <p className="text-[10px] text-[#9FB2AC] uppercase tracking-widest">{user?.role}</p>
              </div>
            </div>
          )}

          <button
            type="button"
            onClick={handleLogout}
            title={isCollapsed ? t('sidebar.logoutTitle') : undefined}
            aria-label={t('sidebar.logoutTitle')}
            className={`
              w-full flex items-center py-2.5 rounded-[10px] transition-colors group cursor-pointer
              text-[#9FB2AC] hover:bg-red-500/15 hover:text-red-300
              ${isCollapsed ? 'md:px-0 md:justify-center px-3' : 'px-3 gap-3'}
            `}
          >
            <LogOut size={18} strokeWidth={1.75} className="shrink-0" aria-hidden="true" />
            <span className={`text-[13px] font-medium transition-all duration-200 ${isCollapsed ? 'md:w-0 md:opacity-0 md:overflow-hidden' : 'w-auto opacity-100'}`}>
              {t('sidebar.logout')}
            </span>
          </button>
        </div>
      </aside>
    </>
  );
};

export default Sidebar;
