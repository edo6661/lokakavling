import { describe, expect, it } from 'vitest';
import { formatDateLocale, formatDateTimeLocale, formatNumberLocale } from './i18nFormatters';

describe('i18nFormatters', () => {
  it('formats dates in Asia/Jakarta timezone for id and en locales', () => {
    // 2026-12-15T18:00:00Z = 2026-12-16 01:00:00 WIB
    const idFormatted = formatDateLocale('2026-12-15T18:00:00.000Z', undefined, 'id');
    const enFormatted = formatDateLocale('2026-12-15T18:00:00.000Z', undefined, 'en');

    expect(idFormatted).toContain('16');
    expect(idFormatted).toContain('2026');
    expect(enFormatted).toContain('16');
    expect(enFormatted).toContain('2026');
  });

  it('formats date-time in WIB', () => {
    const formatted = formatDateTimeLocale('2026-12-15T18:30:00.000Z', 'en');
    expect(formatted).toContain('16');
    expect(formatted).toContain('01');
    expect(formatted).toContain('30');
  });

  it('formats numbers according to active locale', () => {
    expect(formatNumberLocale(1250000, undefined, 'id')).toBe('1.250.000');
    expect(formatNumberLocale(1250000, undefined, 'en')).toBe('1,250,000');
  });
});
