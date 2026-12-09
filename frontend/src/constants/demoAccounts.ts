export const DEMO_PASSWORD = 'Password123!';

export type DemoRole =
  | 'SUPERADMIN'
  | 'ADMIN'
  | 'FINANCE'
  | 'MARKETING'
  | 'MANDOR'
  | 'PENGAWAS'
  | 'AGENT'
  | 'BANK'
  | 'CUSTOMER';

export interface DemoAccount {
  id: string;
  role: DemoRole;
  label: string;
  name: string;
  email: string;
  password: string;
  scope: string;
}

export const DEMO_ACCOUNTS: DemoAccount[] = [
  {
    id: 'superadmin',
    role: 'SUPERADMIN',
    label: 'Super Admin',
    name: 'Super Admin',
    email: 'superadmin@lokakavling.example.com',
    password: DEMO_PASSWORD,
    scope: 'Akses penuh seluruh modul, user & role permission',
  },
  {
    id: 'admin',
    role: 'ADMIN',
    label: 'Admin',
    name: 'Arga Pratama',
    email: 'admin@lokakavling.example.com',
    password: DEMO_PASSWORD,
    scope: 'Manajemen kavling, penjualan, SPK, notaris & master data',
  },
  {
    id: 'finance',
    role: 'FINANCE',
    label: 'Finance',
    name: 'Sari Wijaya',
    email: 'finance@lokakavling.example.com',
    password: DEMO_PASSWORD,
    scope: 'Approval pembayaran, tagihan, pajak, termin SPK & fee agent',
  },
  {
    id: 'marketing',
    role: 'MARKETING',
    label: 'Marketing',
    name: 'Dina Marketing',
    email: 'marketing@lokakavling.example.com',
    password: DEMO_PASSWORD,
    scope: 'Penjualan, data customer, agent & laporan marketing',
  },
  {
    id: 'mandor',
    role: 'MANDOR',
    label: 'Mandor Proyek',
    name: 'H. Surya Mandor',
    email: 'mandor@lokakavling.example.com',
    password: DEMO_PASSWORD,
    scope: 'Input progress proyek, pengajuan kasbon & upah tukang',
  },
  {
    id: 'pengawas',
    role: 'PENGAWAS',
    label: 'Pengawas Proyek',
    name: 'Rudi Pengawas',
    email: 'pengawas@lokakavling.example.com',
    password: DEMO_PASSWORD,
    scope: 'Verifikasi progress lapangan & approval kasbon proyek',
  },
  {
    id: 'agent',
    role: 'AGENT',
    label: 'Agent',
    name: 'Rizky Pratama',
    email: 'agent@lokakavling.example.com',
    password: DEMO_PASSWORD,
    scope: 'Transaksi penjualan agent & monitoring komisi/fee',
  },
  {
    id: 'bank',
    role: 'BANK',
    label: 'Bank KPR',
    name: 'Andi KPR BRI',
    email: 'bank@lokakavling.example.com',
    password: DEMO_PASSWORD,
    scope: 'Monitoring berkas KPR, progress penjualan & pencairan bank',
  },
  {
    id: 'customer',
    role: 'CUSTOMER',
    label: 'Customer',
    name: 'Budi Hartono',
    email: 'customer@lokakavling.example.com',
    password: DEMO_PASSWORD,
    scope: 'Portal customer: status unit, tagihan & progress rumah',
  },
];

export const DEMO_AGENT_ACCOUNT = {
  name: 'Rizky Pratama',
  kodeSales: 'AGT-001',
  email: 'agent@lokakavling.example.com',
  password: DEMO_PASSWORD,
};

export const DEMO_CUSTOMER_ACCOUNT = {
  name: 'Budi Hartono',
  username: '081234567890',
  password: '3201010101900001',
  email: 'customer@lokakavling.example.com',
};

export function getRoleRedirectPath(role?: string, fallback = '/dashboard'): string {
  switch (role) {
    case 'MANDOR':
      return '/proyek/progress';
    case 'PENGAWAS':
      return '/proyek/approve-kasbon';
    case 'AGENT':
      return '/management/manajemen-transaksi';
    case 'CUSTOMER':
      return '/portal';
    default:
      return fallback === '/' ? '/dashboard' : fallback;
  }
}
