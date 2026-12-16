/** Palet warna Architectural Warm Editorial untuk seluruh dashboard */
export const DASHBOARD_COLORS = {
  primary: '#14332D',
  accent: '#C87D32',
  success: '#1B6B4F',
  warning: '#9E5810',
  danger: '#B43C32',
  info: '#23537D',
  neutral: '#4E5753',
  chart: ['#14332D', '#1B6B4F', '#C87D32', '#23537D', '#9E5810', '#B43C32'],
} as const;

export const STATUS_COLORS: Record<string, string> = {
  // Kavling
  AVAILABLE: '#1B6B4F',
  BOOKING: '#9E5810',
  TERJUAL: '#23537D',
  HOLD: '#4E5753',
  // Penjualan
  BOOKED: '#9E5810',
  PROSES: '#23537D',
  LUNAS: '#1B6B4F',
  BATAL: '#B43C32',
  // Tagihan
  BELUM_BAYAR: '#B43C32',
  MENUNGGU_KONFIRMASI: '#9E5810',
};

export const CHART_TOOLTIP_STYLE = {
  backgroundColor: '#FFFFFF',
  border: '1px solid #E2DDD3',
  borderRadius: '10px',
  fontSize: '12px',
  color: '#16221F',
  boxShadow: '0 12px 28px -10px rgba(20, 51, 45, 0.16)',
};

export const CHART_AXIS_STYLE = {
  fontSize: 11,
  fill: '#6E7B77',
};
