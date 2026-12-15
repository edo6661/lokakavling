import {
  formatCurrencyIdr,
  formatDateLocale,
  formatDateTimeLocale,
  formatNumberLocale,
} from './i18nFormatters';

export const formatRupiah = (angka: string | number): string => {
  return formatCurrencyIdr(angka);
};

export const formatDate = (dateString: string): string => {
  return formatDateLocale(dateString);
};

export const formatDateTime = (dateString: string): string => {
  return formatDateTimeLocale(dateString);
};

export const formatTanpaDesimal = (angka: number) => {
  return formatNumberLocale(Math.round(angka || 0), {
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  });
};
