import { StatusCodes } from "http-status-codes";
import { AppError } from "../../domain/errors/AppError.js";

export type DetectedUploadType = "jpeg" | "png" | "webp" | "pdf";

export const MAX_IMAGE_UPLOAD_BYTES = 5 * 1024 * 1024; // 5 MB
export const MAX_PDF_UPLOAD_BYTES = 15 * 1024 * 1024; // 15 MB

const MIME_BY_TYPE: Record<DetectedUploadType, string> = {
  jpeg: "image/jpeg",
  png: "image/png",
  webp: "image/webp",
  pdf: "application/pdf",
};

const EXT_BY_TYPE: Record<DetectedUploadType, string> = {
  jpeg: ".jpg",
  png: ".png",
  webp: ".webp",
  pdf: ".pdf",
};

/**
 * Inspects file magic bytes to identify safe image/PDF formats.
 * Rejects SVG, HTML, scripts, and disguised text files.
 */
export function detectMagicBytesType(buffer: Buffer): DetectedUploadType | null {
  if (!buffer || buffer.length < 4) {
    return null;
  }

  // PDF: %PDF- (or %PDF)
  if (
    buffer[0] === 0x25 &&
    buffer[1] === 0x50 &&
    buffer[2] === 0x44 &&
    buffer[3] === 0x46
  ) {
    return "pdf";
  }

  // JPEG: FF D8 FF
  if (buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) {
    return "jpeg";
  }

  // PNG: 89 50 4E 47 0D 0A 1A 0A
  if (
    buffer.length >= 8 &&
    buffer[0] === 0x89 &&
    buffer[1] === 0x50 &&
    buffer[2] === 0x4e &&
    buffer[3] === 0x47 &&
    buffer[4] === 0x0d &&
    buffer[5] === 0x0a &&
    buffer[6] === 0x1a &&
    buffer[7] === 0x0a
  ) {
    return "png";
  }

  // WebP: RIFF....WEBP
  if (
    buffer.length >= 12 &&
    buffer[0] === 0x52 &&
    buffer[1] === 0x49 &&
    buffer[2] === 0x46 &&
    buffer[3] === 0x46 &&
    buffer[8] === 0x57 &&
    buffer[9] === 0x45 &&
    buffer[10] === 0x42 &&
    buffer[11] === 0x50
  ) {
    return "webp";
  }

  return null;
}

export interface ValidatedFileInfo {
  type: DetectedUploadType;
  mimeType: string;
  extension: string;
  isPdf: boolean;
}

/**
 * Validates upload buffer magic bytes and enforces per-type size limits.
 */
export function validateUploadBuffer(buffer: Buffer): ValidatedFileInfo {
  const detected = detectMagicBytesType(buffer);
  if (!detected) {
    throw new AppError(
      StatusCodes.BAD_REQUEST,
      "Format file tidak valid atau tidak didukung. Hanya gambar (JPG, PNG, WebP) dan PDF asli yang diperbolehkan.",
      true,
    );
  }

  const isPdf = detected === "pdf";
  const maxBytes = isPdf ? MAX_PDF_UPLOAD_BYTES : MAX_IMAGE_UPLOAD_BYTES;

  if (buffer.length > maxBytes) {
    const maxMb = maxBytes / (1024 * 1024);
    throw new AppError(
      StatusCodes.BAD_REQUEST,
      `Ukuran file ${isPdf ? "PDF" : "gambar"} melebihi batas maksimal ${maxMb} MB.`,
      true,
    );
  }

  return {
    type: detected,
    mimeType: MIME_BY_TYPE[detected],
    extension: EXT_BY_TYPE[detected],
    isPdf,
  };
}
