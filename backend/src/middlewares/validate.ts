import type { Request, Response, NextFunction } from "express";
import type { z } from "zod";

interface ValidationSchemas {
  body?: z.ZodTypeAny;
  query?: z.ZodTypeAny;
  params?: z.ZodTypeAny;
}

export const validate = (schemas: ValidationSchemas) => {
  return (req: Request, res: Response, next: NextFunction): void => {
    try {
      if (schemas.body) {
        req.body = schemas.body.parse(req.body);
      }

      if (schemas.params) {
        const validatedParams = schemas.params.parse(req.params);
        Object.keys(req.params).forEach((key) => delete req.params[key]);
        Object.assign(req.params, validatedParams);
      }

      if (schemas.query) {
        const validatedQuery = schemas.query.parse(req.query);

        // Express 5: `req.query` adalah getter yang menghitung ulang setiap akses,
        // sehingga mutasi tidak bertahan. Timpa dengan properti own agar hasil
        // parse (angka/enum/default) benar-benar dipakai controller.
        Object.defineProperty(req, "query", {
          value: validatedQuery,
          writable: true,
          configurable: true,
          enumerable: true,
        });
      }

      next();
    } catch (error: unknown) {
      next(error);
    }
  };
};
