import { describe, expect, it } from 'vitest';
import { getCurrentWibMonthRange, getTodayWibString, toWibDateString } from './wibDate';

describe('wibDate', () => {
  it('formats UTC timestamps around midnight WIB (00:00-06:59 WIB) to the WIB calendar date', () => {
    // 2026-12-15T17:30:00Z = 2026-12-16 00:30:00 WIB
    expect(toWibDateString('2026-12-15T17:30:00.000Z')).toBe('2026-12-16');
    // 2026-12-15T16:59:59Z = 2026-12-15 23:59:59 WIB
    expect(toWibDateString('2026-12-15T16:59:59.000Z')).toBe('2026-12-15');
  });

  it('returns empty string for invalid or empty inputs', () => {
    expect(toWibDateString(null)).toBe('');
    expect(toWibDateString(undefined)).toBe('');
    expect(toWibDateString('')).toBe('');
    expect(toWibDateString('not-a-date')).toBe('');
  });

  it('computes today and current month range in WIB', () => {
    const sample = new Date('2026-03-31T18:00:00.000Z'); // 2026-04-01 01:00:00 WIB
    expect(getTodayWibString(sample)).toBe('2026-04-01');
    expect(getCurrentWibMonthRange(sample)).toEqual({
      start: '2026-04-01',
      end: '2026-04-01',
    });
  });
});
