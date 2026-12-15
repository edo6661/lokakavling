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
