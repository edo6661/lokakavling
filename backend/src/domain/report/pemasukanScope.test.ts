import { describe, it, expect } from "vitest";
import {
  isPenjualanAktif,
  penjualanAktifWhere,
  tagihanMasukWhere,
  tanggalBayarEfektif,
  withinPeriode,
} from "./pemasukanScope.js";
import {
  formatWibDate,
  parseWibDateEnd,
  parseWibDateOnly,
  parseWibDateStart,
} from "../../utils/wibDate.js";

describe("isPenjualanAktif", () => {
  it("hanya BATAL yang dianggap tidak aktif", () => {
    expect(isPenjualanAktif("BATAL")).toBe(false);
    expect(isPenjualanAktif("batal")).toBe(false);
    expect(isPenjualanAktif("LUNAS")).toBe(true);
    expect(isPenjualanAktif(null)).toBe(true);
  });
});

describe("penjualanAktifWhere", () => {
  it("mengecualikan BATAL dan mendukung scope perumahan", () => {
    expect(penjualanAktifWhere()).toEqual({ status: { not: "BATAL" } });
    expect(penjualanAktifWhere(2)).toEqual({
      status: { not: "BATAL" },
      kavling: { perumahanId: 2 },
    });
  });
});

describe("tagihanMasukWhere", () => {
  it("mengandung status LUNAS, non-refund, dan penjualan non-BATAL", () => {
    const where = tagihanMasukWhere();
    expect(where.status).toBe("LUNAS");
    expect(where.isRefunded).toBe(false);
    expect(where.penjualan).toEqual({ status: { not: "BATAL" } });
    expect(where.OR).toBeUndefined();
  });

  it("memakai tanggal_bayar bertipe DATE (UTC-midnight) + fallback updatedAt", () => {
    const start = parseWibDateStart("2026-12-01");
    const end = parseWibDateEnd("2026-12-31");
    const where = tagihanMasukWhere({ start, end });
    const or = where.OR as Array<Record<string, unknown>>;

    expect(or).toHaveLength(2);
    expect(or[0]).toEqual({
      tanggalBayar: {
        gte: parseWibDateOnly("2026-12-01"),
        lte: parseWibDateOnly("2026-12-31"),
      },
    });
    expect(or[1]).toEqual({
      tanggalBayar: null,
      updatedAt: { gte: start, lte: end },
    });
  });

  it("meneruskan scope perumahan ke relasi penjualan", () => {
    const where = tagihanMasukWhere({ perumahanId: 1 });
    expect(where.penjualan).toEqual({
      status: { not: "BATAL" },
      kavling: { perumahanId: 1 },
    });
  });
});

describe("tanggalBayarEfektif", () => {
  it("memakai tanggalBayar bila ada, fallback updatedAt", () => {
    const bayar = new Date("2026-12-10T00:00:00.000Z");
    const updated = new Date("2026-12-12T03:00:00.000Z");
    expect(tanggalBayarEfektif({ tanggalBayar: bayar, updatedAt: updated })).toBe(
      bayar,
    );
    expect(
      tanggalBayarEfektif({ tanggalBayar: null, updatedAt: updated }),
    ).toBe(updated);
  });
});

describe("withinPeriode / formatWibDate", () => {
  it("membatasi rentang inklusif", () => {
    const periode = {
      start: parseWibDateStart("2026-12-01"),
      end: parseWibDateEnd("2026-12-31"),
    };
    expect(withinPeriode(parseWibDateOnly("2026-12-01"), periode)).toBe(true);
    expect(withinPeriode(parseWibDateOnly("2026-12-31"), periode)).toBe(true);
    expect(withinPeriode(parseWibDateOnly("2026-11-30"), periode)).toBe(false);
  });

  it("formatWibDate memakai kalender WIB, bukan UTC", () => {
    expect(formatWibDate(new Date("2026-12-31T17:00:00.000Z"))).toBe(
      "2027-01-01",
    );
  });
});
