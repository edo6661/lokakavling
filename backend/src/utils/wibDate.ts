const WIB_TIME_ZONE = "Asia/Jakarta";

const wibDateFormatter = new Intl.DateTimeFormat("en-CA", {
  timeZone: WIB_TIME_ZONE,
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
});

function assertValidDate(date: Date, value: string): Date {
  if (Number.isNaN(date.getTime())) {
    throw new RangeError(`Tanggal WIB tidak valid: ${value}`);
  }
  return date;
}

export function formatWibDate(date: Date): string {
  return wibDateFormatter.format(date);
}

export function parseWibDateStart(value: string): Date {
  return assertValidDate(new Date(`${value}T00:00:00.000+07:00`), value);
}

export function parseWibDateEnd(value: string): Date {
  return assertValidDate(new Date(`${value}T23:59:59.999+07:00`), value);
}

/**
 * Tanggal kalender WIB sebagai `Date` UTC-midnight.
 * Dipakai untuk kolom `@db.Date` (Prisma mengirim literal UTC sehingga tersimpan
 * sebagai tanggal yang sama, bukan bergeser satu hari).
 */
export function parseWibDateOnly(value: string): Date {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  if (!match) {
    throw new RangeError(`Tanggal WIB tidak valid: ${value}`);
  }
  const [, year, month, day] = match;
  const date = new Date(
    Date.UTC(Number(year), Number(month) - 1, Number(day)),
  );
  return assertValidDate(date, value);
}

export function getTodayWibRange(now: Date = new Date()): {
  start: Date;
  end: Date;
} {
  const today = formatWibDate(now);
  return {
    start: parseWibDateStart(today),
    end: parseWibDateEnd(today),
  };
}

/** Tanggal hari ini (WIB) sebagai `Date` UTC-midnight untuk kolom `@db.Date`. */
export function getTodayWibDateOnly(now: Date = new Date()): Date {
  return parseWibDateOnly(formatWibDate(now));
}

/** Kunci bulan WIB `YYYY-MM` dari sebuah Date. */
export function formatWibMonth(date: Date): string {
  return formatWibDate(date).slice(0, 7);
}

/** Rentang penuh satu bulan kalender WIB (dipakai filter laporan). */
export function getWibMonthRange(
  year: number,
  monthIndex: number,
): { start: Date; end: Date } {
  const firstDay = new Date(Date.UTC(year, monthIndex, 1));
  const lastDay = new Date(Date.UTC(year, monthIndex + 1, 0));
  return {
    start: parseWibDateStart(formatWibDate(firstDay)),
    end: parseWibDateEnd(formatWibDate(lastDay)),
  };
}
