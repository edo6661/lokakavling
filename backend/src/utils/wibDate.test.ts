import { describe, expect, it } from "vitest";
import {
  formatWibDate,
  getTodayWibRange,
  parseWibDateEnd,
  parseWibDateStart,
} from "./wibDate";

describe("wibDate", () => {
  it("memformat tanggal berdasarkan zona Asia/Jakarta", () => {
    expect(formatWibDate(new Date("2026-12-14T16:59:59.999Z"))).toBe(
      "2026-12-14",
    );
    expect(formatWibDate(new Date("2026-12-14T17:00:00.000Z"))).toBe(
      "2026-12-15",
    );
    expect(formatWibDate(new Date("2026-12-14T18:00:00.000Z"))).toBe(
      "2026-12-15",
    );
  });

  it("mem-parse awal dan akhir hari WIB", () => {
    expect(parseWibDateStart("2026-12-15").toISOString()).toBe(
      "2026-12-14T17:00:00.000Z",
    );
    expect(parseWibDateEnd("2026-12-15").toISOString()).toBe(
      "2026-12-15T16:59:59.999Z",
    );
  });

  it("menghasilkan rentang hari ini WIB", () => {
    const range = getTodayWibRange(new Date("2026-12-14T18:00:00.000Z"));
    expect(range.start.toISOString()).toBe("2026-12-14T17:00:00.000Z");
    expect(range.end.toISOString()).toBe("2026-12-15T16:59:59.999Z");
  });
});
