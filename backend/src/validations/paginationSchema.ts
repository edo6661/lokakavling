// src/validations/paginationSchema.ts
import { z } from "zod";
import { emptyAsUndefined } from "./emptySchema.js";

export const baseFilterSchema = z.object({
  search: emptyAsUndefined(z.string().optional()),
  startDate: emptyAsUndefined(z.string().datetime().optional()),
  endDate: emptyAsUndefined(z.string().datetime().optional()),
  orderBy: emptyAsUndefined(
    z
      .union([
        z.object({
          field: z.string().min(1),
          direction: z.enum(["asc", "desc"]),
        }),
        z
          .string()
          .regex(
            /^[a-zA-Z0-9_]+:(asc|desc)$/,
            "Format harus field:asc atau field:desc",
          )
          .transform((val) => {
            const parts = val.split(":");
            return { field: parts[0], direction: parts[1] as "asc" | "desc" };
          }),
      ])
      .optional(),
  ),
});

export const cursorPaginationQuerySchema = baseFilterSchema.extend({
  limit: z.coerce.number().min(1).max(500).default(20),
  cursor: emptyAsUndefined(z.string().optional()),
});

export type CursorPaginationQuery = z.infer<typeof cursorPaginationQuerySchema>;

export const offsetPaginationQuerySchema = baseFilterSchema.extend({
  page: z.coerce.number().min(1).default(1),
  limit: z.coerce.number().min(1).max(500).default(10),
});

export type OffsetPaginationQuery = z.infer<typeof offsetPaginationQuerySchema>;
