import { Router } from "express";
import rateLimit from "express-rate-limit";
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

  const authLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    max: 20,
    standardHeaders: true,
    legacyHeaders: false,
    skip: () => env.NODE_ENV === "test",
    message: {
      status: "error",
      message: "Terlalu banyak percobaan autentikasi. Coba lagi dalam 15 menit.",
    },
  });

  router.post(
    "/register",
    authLimiter,
    authenticate,
    requireRole([Role.SUPERADMIN]),
    validate(registerSchema),
    authController.register,
  );

  router.post("/login", authLimiter, validate(loginSchema), authController.login);
  router.post(
    "/login/customer",
    authLimiter,
    validate(customerLoginSchema),
    authController.loginCustomer,
  );
  router.post(
    "/login/agent",
    authLimiter,
    validate(loginSchema),
    authController.loginAgent,
  );

  router.post(
    "/register/agent",
    authLimiter,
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
