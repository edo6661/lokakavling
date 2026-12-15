import { getActiveLanguage, type AppLanguage } from '../i18n';
import { WIB_TIME_ZONE } from './wibDate';

const LOCALE_MAP: Record<AppLanguage, string> = {
  id: 'id-ID',
  en: 'en-US',
};

export function getIntlLocale(language?: AppLanguage): string {
  const lang = language ?? getActiveLanguage();
  return LOCALE_MAP[lang] ?? 'id-ID';
}

export function formatCurrencyIdr(angka: string | number): string {
  if (angka === '' || angka === null || angka === undefined) return 'Rp 0';

  const numberValue = typeof angka === 'string' ? parseFloat(angka) : angka;
  if (Number.isNaN(numberValue)) return 'Rp 0';

  const roundedValue = Math.round(numberValue);

  return new Intl.NumberFormat('id-ID', {
    style: 'currency',
    currency: 'IDR',
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  }).format(roundedValue);
}

export function formatDateLocale(
  dateInput: string | Date | number | null | undefined,
  options: Intl.DateTimeFormatOptions = {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  },
  language?: AppLanguage,
): string {
  if (dateInput === null || dateInput === undefined || dateInput === '') return '-';

  const date = dateInput instanceof Date ? dateInput : new Date(dateInput);
  if (Number.isNaN(date.getTime())) {
    return typeof dateInput === 'string' ? dateInput : '-';
  }

  return new Intl.DateTimeFormat(getIntlLocale(language), {
    timeZone: WIB_TIME_ZONE,
    ...options,
  }).format(date);
}

export function formatDateTimeLocale(
  dateInput: string | Date | number | null | undefined,
  language?: AppLanguage,
): string {
  return formatDateLocale(
    dateInput,
    {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
      hour12: false,
    },
    language,
  );
}

export function formatNumberLocale(
  angka: number | string | null | undefined,
  options: Intl.NumberFormatOptions = {
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  },
  language?: AppLanguage,
): string {
  const num = typeof angka === 'string' ? parseFloat(angka) : (angka ?? 0);
  const safeNum = Number.isNaN(num) ? 0 : num;
  return new Intl.NumberFormat(getIntlLocale(language), options).format(safeNum);
}
