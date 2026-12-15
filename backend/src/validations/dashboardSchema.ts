import { z } from "zod";
import { emptyAsUndefined } from "./emptySchema.js";

const perumahanIdSchema = emptyAsUndefined(
  z.coerce.number().int().positive().optional(),
);

export const getDashboardSummarySchema = {
  query: z.object({
    months: emptyAsUndefined(z.coerce.number().int().min(3).max(12).optional()),
    period: emptyAsUndefined(z.enum(["month", "quarter", "year"]).optional()),
    perumahanId: perumahanIdSchema,
  }),
};

export const getDashboardDrilldownSchema = {
  query: z.object({
    category: z.enum(["kavling", "penjualan", "tagihan", "progress"]),
    filter: emptyAsUndefined(z.string().min(1).optional()),
    blok: emptyAsUndefined(z.string().min(1).optional()),
    perumahanId: perumahanIdSchema,
  }),
};

export const getPenjualanPeriodeSchema = {
  query: z.object({
    from: z
      .string()
      .regex(/^\d{4}-\d{2}-\d{2}$/, "Format tanggal harus YYYY-MM-DD"),
    to: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Format tanggal harus YYYY-MM-DD"),
    perumahanId: perumahanIdSchema,
  }),
};
