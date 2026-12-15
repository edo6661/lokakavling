export const WIB_TIME_ZONE = 'Asia/Jakarta';

const wibDateFormatter = new Intl.DateTimeFormat('en-CA', {
  timeZone: WIB_TIME_ZONE,
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
});

/**
 * Formats a Date (or date-like input) into a YYYY-MM-DD string anchored to Asia/Jakarta (WIB).
 * Returns an empty string for null/undefined/invalid inputs.
 */
export function toWibDateString(input: Date | string | number | null | undefined): string {
  if (input === null || input === undefined || input === '') {
    return '';
  }
  const date = input instanceof Date ? input : new Date(input);
  if (Number.isNaN(date.getTime())) {
    return '';
  }
  return wibDateFormatter.format(date);
}

/**
 * Returns today's date as YYYY-MM-DD in Asia/Jakarta (WIB).
 */
export function getTodayWibString(now: Date = new Date()): string {
  return wibDateFormatter.format(now);
}

/**
 * Returns the first day of the current WIB month and today's WIB date as YYYY-MM-DD strings.
 */
export function getCurrentWibMonthRange(now: Date = new Date()): {
  start: string;
  end: string;
} {
  const end = getTodayWibString(now);
  const start = `${end.slice(0, 7)}-01`;
  return { start, end };
}
