import { useCallback } from 'react';
import { useTranslation } from 'react-i18next';
import i18n from '../i18n';

export type EnumCategory =
  | 'kavlingStatus'
  | 'penjualanStatus'
  | 'metodeBayar'
  | 'tagihanStatus'
  | 'spkStatus'
  | 'role'
  | 'auditAction'
  | 'notificationType';

function humanizeFallback(value: string): string {
  return value.replace(/_/g, ' ').trim();
}

export function getEnumLabel(
  category: EnumCategory,
  value: string | null | undefined,
  fallback = '-',
): string {
  if (!value) return fallback;
  const normalized = value.trim().toUpperCase();
  const key = `enums:${category}.${normalized}`;
  const translated = i18n.t(key, { defaultValue: '' });
  return translated || humanizeFallback(value);
}

export function useEnumLabel() {
  const { t } = useTranslation('enums');

  return useCallback(
    (category: EnumCategory, value: string | null | undefined, fallback = '-'): string => {
      if (!value) return fallback;
      const normalized = value.trim().toUpperCase();
      const key = `${category}.${normalized}`;
      const translated = t(key, { defaultValue: '' });
      return translated || humanizeFallback(value);
    },
    [t],
  );
}
