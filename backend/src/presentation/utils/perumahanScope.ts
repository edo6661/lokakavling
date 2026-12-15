import type { Request } from "express";

/** Angka positif dari query/header; selain itu `undefined` (tanpa scope). */
export function parsePerumahanId(value: unknown): number | undefined {
  if (value === undefined || value === null || value === "") return undefined;
  const raw = Array.isArray(value) ? value[0] : value;
  const n = Number(raw);
  if (!Number.isFinite(n) || n <= 0) return undefined;
  return Math.trunc(n);
}

/**
 * ID perumahan aktif dari query `perumahanId` atau header `x-perumahan-id`.
 * Dipakai semua endpoint dashboard/laporan supaya scope cluster konsisten.
 */
export function resolvePerumahanId(req: Request): number | undefined {
  const fromQuery = parsePerumahanId(
    (req.query as Record<string, unknown> | undefined)?.perumahanId,
  );
  if (fromQuery) return fromQuery;
  return parsePerumahanId(req.header("x-perumahan-id"));
}

/** Gabungkan filter query dengan fallback header `x-perumahan-id`. */
export function withPerumahanFilter<T extends { perumahanId?: number }>(
  req: Request,
  filters: T,
): T {
  const perumahanId = resolvePerumahanId(req) ?? parsePerumahanId(filters.perumahanId);
  if (!perumahanId) return filters;
  return { ...filters, perumahanId };
}
