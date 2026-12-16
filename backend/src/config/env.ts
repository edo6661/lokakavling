import { z } from "zod";
import dotenv from "dotenv";

dotenv.config();

const DEFAULT_LOCAL_ORIGINS = [
  "http://localhost:5173",
  "http://localhost:3000",
];

const emptyToUndefined = (val: unknown): unknown =>
  typeof val === "string" && val.trim() === "" ? undefined : val;

const optionalString = () => z.preprocess(emptyToUndefined, z.string().optional());

const parseOrigins = (value?: string): string[] =>
  (value ?? "")
    .split(",")
    .map((origin) => origin.trim().replace(/\/+$/, ""))
    .filter(Boolean);

const envSchema = z.object({
  NODE_ENV: z
    .enum(["development", "production", "test"])
    .default("development"),
  PORT: z.coerce.number().default(3000),
  DATABASE_URL: z.string().url(),
  CORS_ORIGINS: optionalString(),
  ALLOWED_ORIGINS: optionalString(),
  JWT_SECRET: z.string().min(10, "JWT Secret minimal 10 karakter"),
  FRONTEND_BASE_URL: z.preprocess(
    emptyToUndefined,
    z.string().url().optional(),
  ),
  CLOUDINARY_CLOUD_NAME: optionalString(),
  CLOUDINARY_API_KEY: optionalString(),
  CLOUDINARY_API_SECRET: optionalString(),
  CLOUDINARY_URL: optionalString(),
  /** Cloudflare R2 (opsional) — fallback upload jika file melebihi limit Cloudinary */
  R2_ACCOUNT_ID: optionalString(),
  R2_ACCESS_KEY_ID: optionalString(),
  R2_SECRET_ACCESS_KEY: optionalString(),
  R2_BUCKET_NAME: optionalString(),
  R2_PUBLIC_BASE_URL: z.preprocess(emptyToUndefined, z.string().url().optional()),
  SENTRY_DSN: optionalString(),
  GEMINI_API_KEY: optionalString(),
  GEMINI_MODEL: optionalString(),
  TELEGRAM_BOT_TOKEN: optionalString(),
  /** Chat ID penerima notifikasi approval (pisahkan koma). User harus /start bot dulu. */
  TELEGRAM_NOTIFY_CHAT_IDS: optionalString(),
  SMTP_EMAIL: z.preprocess(emptyToUndefined, z.string().email().optional()),
  SMTP_PASSWORD: optionalString(),
  UPLOAD_ROOT: optionalString(),
});

const _env = envSchema.safeParse(process.env);

if (!_env.success) {
  console.error("❌ Invalid environment variables:", _env.error.format());
  process.exit(1);
}

const configuredOrigins = [
  ...parseOrigins(_env.data.ALLOWED_ORIGINS),
  ...parseOrigins(_env.data.CORS_ORIGINS),
];

const resolvedOrigins = Array.from(
  new Set(
    configuredOrigins.length === 0
      ? DEFAULT_LOCAL_ORIGINS
      : _env.data.NODE_ENV !== "production"
        ? [...configuredOrigins, ...DEFAULT_LOCAL_ORIGINS]
        : configuredOrigins,
  ),
);

const frontendBaseUrl = (
  _env.data.FRONTEND_BASE_URL ??
  (_env.data.NODE_ENV === "production" ? "" : "http://localhost:5173")
).replace(/\/+$/, "");

if (_env.data.NODE_ENV === "production" && !frontendBaseUrl) {
  console.error("❌ FRONTEND_BASE_URL wajib di production (contoh: https://kavling.edawg.my.id)");
  process.exit(1);
}

export const env = {
  ..._env.data,
  CORS_ORIGINS: resolvedOrigins,
  FRONTEND_BASE_URL: frontendBaseUrl,
};
