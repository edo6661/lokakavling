import { describe, expect, it } from "vitest";
import { resolveSpkProgressPercent } from "./spkProgress.js";

describe("resolveSpkProgressPercent (P-019)", () => {
  it("memakai progressOverride jika tersedia dan di-clamp 0..100", () => {
    expect(
      resolveSpkProgressPercent(
        { id: 1, progressOverride: 85, kavlingIds: [10] },
        [{ id: 1, spkId: 1, kavlingId: 10, persentase: 55, persentaseOverride: null }],
      ),
    ).toBe(85);

    expect(
      resolveSpkProgressPercent(
        { id: 1, progressOverride: 120, kavlingIds: [10] },
        [],
      ),
    ).toBe(100);
  });

  it("mengambil rata-rata progress_proyek berdasarkan spkId atau kavlingId", () => {
    const pct = resolveSpkProgressPercent(
      { id: 2, progressOverride: null, kavlingIds: [10, 11] },
      [
        { id: 1, spkId: 2, kavlingId: null, persentase: 100, persentaseOverride: null },
        { id: 2, spkId: null, kavlingId: 11, persentase: 55, persentaseOverride: null },
        { id: 3, spkId: 99, kavlingId: 99, persentase: 10, persentaseOverride: null },
      ],
    );

    expect(pct).toBe(77.5);
  });

  it("memprioritaskan persentaseOverride di progress_proyek jika ada", () => {
    const pct = resolveSpkProgressPercent(
      { id: 3, progressOverride: null, kavlingIds: [12] },
      [
        { id: 4, spkId: 3, kavlingId: 12, persentase: 40, persentaseOverride: 60 },
      ],
    );

    expect(pct).toBe(60);
  });
});
