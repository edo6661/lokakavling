import { Router } from "express";
import rateLimit, { ipKeyGenerator, type Options } from "express-rate-limit";
import { validate } from "../../middlewares/validate";
import { Role } from "@prisma/client";
import { env } from "../../config/env";
import { authenticate, requireRole } from "../../middlewares/authMiddleware";
import {
  registerSchema,
  loginSchema,
  updateSelfSchema,
  customerLoginSchema,
  registerAgentSchema,
} from "../../validations/authSchema";
import type { AuthController } from "../controllers/authController";

export const createAuthRoutes = (authController: AuthController): Router => {
  const router = Router();

  const limiterOptions: Partial<Options> = {
    windowMs: 15 * 60 * 1000,
    max: 20,
    standardHeaders: true,
    legacyHeaders: false,
    skip: () => env.NODE_ENV === "test",
    message: {
      success: false,
      message: "Terlalu banyak percobaan autentikasi. Coba lagi dalam 15 menit.",
    },
  };

  // only failed logins count, per ip and account, so demo visitors behind one proxy never block each other
  const loginLimiter = rateLimit({
    ...limiterOptions,
    skipSuccessfulRequests: true,
    keyGenerator: (req) =>
      `${ipKeyGenerator(req.ip ?? "")}|${String(req.body?.email ?? req.body?.username ?? "").trim().toLowerCase()}`,
  });
  const registerLimiter = rateLimit(limiterOptions);

  router.post(
    "/register",
    registerLimiter,
    authenticate,
    requireRole([Role.SUPERADMIN]),
    validate(registerSchema),
    authController.register,
  );

  router.post("/login", loginLimiter, validate(loginSchema), authController.login);
  router.post(
    "/login/customer",
    loginLimiter,
    validate(customerLoginSchema),
    authController.loginCustomer,
  );
  router.post(
    "/login/agent",
    loginLimiter,
    validate(loginSchema),
    authController.loginAgent,
  );

  router.post(
    "/register/agent",
    registerLimiter,
    validate(registerAgentSchema),
    authController.registerAgent,
  );

  router.get("/profile", authenticate, authController.getProfile);
  router.patch(
    "/update-me",
    authenticate,
    validate(updateSelfSchema),
    authController.updateSelf,
  );

  return router;
};
