import multer from "multer";
import { AppError } from "../domain/errors/AppError";
import { StatusCodes } from "http-status-codes";

/** Batas transport (Multer). Disesuaikan dengan limit Nginx (25M) & batas PDF (15M). */
export const MAX_UPLOAD_FILE_SIZE_BYTES = 15 * 1024 * 1024;
export const MAX_UPLOAD_FILE_SIZE_MB = MAX_UPLOAD_FILE_SIZE_BYTES / (1024 * 1024);

const ALLOWED_CLIENT_MIMES = new Set([
  "image/jpeg",
  "image/jpg",
  "image/png",
  "image/webp",
  "application/pdf",
]);

const storage = multer.memoryStorage();
export const upload = multer({
  storage: storage,
  limits: {
    fileSize: MAX_UPLOAD_FILE_SIZE_BYTES,
  },
  fileFilter: (_req, file, cb) => {
    const mime = (file.mimetype || "").toLowerCase();
    if (ALLOWED_CLIENT_MIMES.has(mime)) {
      cb(null, true);
    } else {
      cb(
        new AppError(
          StatusCodes.BAD_REQUEST,
          "Hanya file gambar (JPG, PNG, WebP) dan PDF yang diperbolehkan!",
          true,
        ),
      );
    }
  },
});
