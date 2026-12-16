import * as fs from "fs";
import {
  getUploadRoot,
  isLocalUploadUrl,
  resolveSafePath,
} from "./LocalStorageService.js";
import { isR2Configured } from "./r2Config.js";
import {
  extractR2ObjectKey,
  isR2StorageUrl,
  R2StorageService,
} from "./R2StorageService.js";

const toLocalRelPath = (fileUrl: string): string | null => {
  const trimmed = fileUrl.trim();
  if (trimmed.startsWith("/uploads/")) {
    return trimmed.slice("/uploads/".length);
  }
  if (trimmed.startsWith("/api/v1/files/") && !trimmed.startsWith("/api/v1/files/r2/")) {
    return trimmed.slice("/api/v1/files/".length);
  }
  return null;
};

/** Load a stored asset for server-side PDF/QR generation. */
export async function readStoredFileBuffer(
  fileUrl: string | null | undefined,
): Promise<Buffer | null> {
  const trimmed = fileUrl?.trim();
  if (!trimmed) return null;

  if (isR2StorageUrl(trimmed) && isR2Configured()) {
    const key = extractR2ObjectKey(trimmed);
    if (!key) return null;
    const object = await new R2StorageService().getObject(key);
    return object?.body ?? null;
  }

  if (isLocalUploadUrl(trimmed)) {
    const relPath = toLocalRelPath(trimmed);
    if (!relPath) return null;
    const targetPath = resolveSafePath(getUploadRoot(), relPath);
    if (!targetPath) return null;
    try {
      return await fs.promises.readFile(targetPath);
    } catch {
      return null;
    }
  }

  if (trimmed.startsWith("http://") || trimmed.startsWith("https://")) {
    try {
      const response = await fetch(trimmed);
      if (!response.ok) return null;
      return Buffer.from(await response.arrayBuffer());
    } catch {
      return null;
    }
  }

  return null;
}
