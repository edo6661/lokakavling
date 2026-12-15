export const DEFAULT_I18N_NAMESPACE = 'common' as const;

export const I18N_NAMESPACES = [
  'common',
  'enums',
  'nav',
  'landing',
  'auth',
  'dashboard',
  'management',
  'customer',
  'marketing',
  'finance',
  'proyek',
  'laporan',
  'portal',
  'profile',
] as const;

export type I18nNamespace = (typeof I18N_NAMESPACES)[number];
