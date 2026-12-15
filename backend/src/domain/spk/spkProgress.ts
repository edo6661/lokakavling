/**
 * Progress SPK rumah diambil dari `progress_proyek` (via kavling / penjualan),
 * bukan dari override saja. Sebelumnya SPK berjenis RUMAH selalu tampil 0%.
 */
export interface ProgressProyekLite {
  id?: number | null;
  spkId?: number | null;
  kavlingId?: number | null;
  persentase: unknown;
  persentaseOverride: unknown;
}

export interface SpkProgressSource {
  id: number;
  progressOverride: number | null;
  kavlingIds: number[];
}

export function clampProgress(value: number): number {
  if (!Number.isFinite(value)) return 0;
  return Math.min(100, Math.max(0, value));
}

export function effectiveProgressPersentase(row: ProgressProyekLite): number {
  const raw = row.persentaseOverride ?? row.persentase;
  const value = Number(raw ?? 0);
  return clampProgress(value);
}

export function averageProgress(rows: ProgressProyekLite[]): number {
  if (rows.length === 0) return 0;
  const total = rows.reduce(
    (sum, row) => sum + effectiveProgressPersentase(row),
    0,
  );
  return Math.round((total / rows.length) * 100) / 100;
}

export function resolveSpkProgressPercent(
  source: SpkProgressSource,
  progressRows: ProgressProyekLite[],
): number {
  if (source.progressOverride != null) {
    return clampProgress(Number(source.progressOverride));
  }

  const kavlingIds = new Set(source.kavlingIds);
  const relevant = progressRows.filter(
    (row) =>
      row.spkId === source.id ||
      (row.kavlingId != null && kavlingIds.has(row.kavlingId)),
  );

  return averageProgress(relevant);
}
