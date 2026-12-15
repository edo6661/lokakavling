import { isAxiosError } from "axios";
import i18n from "../i18n";
import type { ActionResult } from "../types/common";

const GENERIC_SERVER_MESSAGES = new Set(["internal server error"]);

function tError(key: string): string {
  return i18n.t(`common:errors.${key}`);
}

function isGenericServerMessage(message: string | undefined): boolean {
  if (!message?.trim()) return true;
  return GENERIC_SERVER_MESSAGES.has(message.toLowerCase().trim());
}

function extractDetailMessage(errorPayload: unknown): string | null {
  if (!errorPayload || typeof errorPayload !== "object") return null;

  if ("message" in errorPayload && typeof errorPayload.message === "string") {
    return errorPayload.message;
  }

  if ("detail" in errorPayload && typeof errorPayload.detail === "string") {
    return errorPayload.detail;
  }

  return null;
}

function mapKnownServerMessage(serverMessage: string | undefined): string | null {
  if (!serverMessage?.trim()) return null;
  const lower = serverMessage.toLowerCase().trim();

  if (
    lower.includes("access denied") ||
    lower.includes("token expired") ||
    lower.includes("invalid token") ||
    lower.includes("user not authenticated")
  ) {
    return tError("unauthorized");
  }

  if (
    lower.includes("do not have permission") ||
    lower.includes("tidak memiliki akses")
  ) {
    return tError("forbidden");
  }

  if (lower.includes("too many requests") || lower.includes("terlalu banyak permintaan")) {
    return tError("tooManyRequests");
  }

  if (lower === "validation error" || lower === "invalid json payload passed") {
    return tError("badRequest");
  }

  return null;
}

/** Pesan teknis dari server (dev) disederhanakan agar mudah ditindaklanjuti. */
function toDevServerErrorMessage(detail: string): string {
  const lower = detail.toLowerCase();

  if (
    lower.includes("does not exist in the current database") ||
    lower.includes("unknown column") ||
    lower.includes("p2022") ||
    lower.includes("p2021")
  ) {
    return tError("dbMigrationRequired");
  }

  return detail.length > 240 ? `${detail.slice(0, 240)}...` : detail;
}

/** Ubah pesan teknis upload menjadi teks yang ramah pengguna. */
export function toUploadFriendlyMessage(message: string | undefined): string {
  if (!message?.trim()) {
    return tError("uploadFailed");
  }

  const lower = message.toLowerCase();

  if (
    lower.includes("request timeout") ||
    /\btimeout\b/.test(lower) ||
    lower.includes("econnaborted") ||
    lower.includes("etimedout")
  ) {
    return tError("uploadTimeout");
  }

  if (
    lower.includes("econnreset") ||
    lower.includes("network error") ||
    lower.includes("err_network") ||
    lower.includes("gangguan jaringan")
  ) {
    return tError("uploadNetwork");
  }

  if (
    lower.includes("file too large") ||
    lower.includes("terlalu besar") ||
    lower.includes("limit_file_size") ||
    lower.includes("ukuran file") ||
    lower.includes("cloudinary") ||
    lower.includes("penyimpanan cloud")
  ) {
    return message;
  }

  if (lower.includes("unknown cloudinary")) {
    return tError("uploadFailed");
  }

  if (
    lower.startsWith("gagal upload file:") ||
    lower.startsWith("gagal memproses gambar:")
  ) {
    return tError("uploadInvalidFile");
  }

  return message;
}

/** @deprecated Gunakan `toUploadFriendlyMessage` untuk alur upload. */
export function toUserFriendlyMessage(message: string | undefined): string {
  return toUploadFriendlyMessage(message);
}

export const handleApiError = (error: unknown): ActionResult => {
  if (import.meta.env.DEV) {
    console.error("API Request failed:", error);
  }

  if (isAxiosError(error)) {
    if (!error.response) {
      if (error.code === "ERR_NETWORK") {
        return {
          success: false,
          message: tError("network"),
        };
      }
      if (error.code === "ECONNABORTED") {
        return {
          success: false,
          message: tError("timeout"),
        };
      }
      return {
        success: false,
        message: tError("unknownNetwork"),
      };
    }

    const status = error.response.status;
    const serverMessage = error.response.data?.message as string | undefined;
    const errorPayload = error.response.data?.error;
    const detailMessage = extractDetailMessage(errorPayload);

    let defaultMessage = tError("serverError");

    switch (status) {
      case 400:
        defaultMessage = tError("badRequest");
        break;
      case 401:
        defaultMessage = tError("unauthorized");
        break;
      case 403:
        defaultMessage = tError("forbidden");
        break;
      case 404:
        defaultMessage = tError("notFound");
        break;
      case 409:
        defaultMessage = tError("conflict");
        break;
      case 413:
        defaultMessage = tError("payloadTooLarge");
        break;
      case 429:
        defaultMessage = tError("tooManyRequests");
        break;
      case 500:
        defaultMessage = tError("internalServer");
        break;
      case 502:
      case 503:
      case 504:
        defaultMessage = tError("serviceUnavailable");
        break;
    }

    const isGenericServerFailure =
      status >= 500 && isGenericServerMessage(serverMessage);

    let message: string;
    if (isGenericServerFailure) {
      if (import.meta.env.DEV && detailMessage) {
        message = toDevServerErrorMessage(detailMessage);
      } else {
        message = defaultMessage;
      }
    } else if (status === 413) {
      message = toUploadFriendlyMessage(serverMessage || defaultMessage);
    } else {
      message = mapKnownServerMessage(serverMessage) || serverMessage || defaultMessage;
    }

    const fieldErrors = Array.isArray(errorPayload) ? errorPayload : undefined;

    return {
      success: false,
      message,
      errors: fieldErrors,
    };
  }

  return {
    success: false,
    message: error instanceof Error ? error.message : tError("unexpected"),
  };
};
