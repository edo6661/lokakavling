import * as crypto from "crypto";
import * as fs from "fs";
import * as path from "path";
import { env } from "../../config/env.js";
import { AppError } from "../../domain/errors/AppError.js";
import { StatusCodes } from "http-status-codes";

export function getUploadRoot(): string {
  return path.resolve(env.UPLOAD_ROOT || path.join(process.cwd(), "uploads"));
}

export function sanitizeUploadFolder(folder?: string): string {
  const raw = (folder || "general").trim();
  const segments = raw
    .replace(/\\/g, "/")
    .split("/")
    .map((seg) => seg.trim().replace(/[^a-zA-Z0-9_-]/g, ""))
    .filter((seg) => seg.length > 0 && seg !== "." && seg !== "..");

  return segments.length > 0 ? segments.join("/") : "general";
}

export function isLocalUploadUrl(url: string): boolean {
  const trimmed = url.trim();
  if (trimmed.startsWith("/api/v1/files/r2/")) return false;
  return trimmed.startsWith("/uploads/") || trimmed.startsWith("/api/v1/files/");
}

/**
 * Ensures the resolved target path stays strictly within the expected base directory.
 */
export function resolveSafePath(baseDir: string, relativePath: string): string | null {
  const resolvedBase = path.resolve(baseDir);
  const cleaned = relativePath.replace(/^\/+/, "").replace(/\\/g, "/");
  if (!cleaned || cleaned.includes("\0")) {
    return null;
  }
  const target = path.resolve(resolvedBase, cleaned);
  if (target !== resolvedBase && !target.startsWith(resolvedBase + path.sep)) {
    return null;
  }
  return target;
}

export class LocalStorageService {
  private readonly uploadRoot: string;

  constructor(uploadRoot = getUploadRoot()) {
    this.uploadRoot = path.resolve(uploadRoot);
  }

  async ensureBaseDirectories(): Promise<void> {
    await Promise.all([
      fs.promises.mkdir(path.join(this.uploadRoot, "seed", "public"), { recursive: true }),
      fs.promises.mkdir(path.join(this.uploadRoot, "seed", "docs"), { recursive: true }),
      fs.promises.mkdir(path.join(this.uploadRoot, "user"), { recursive: true }),
    ]);
  }

  async saveUserFile(
    buffer: Buffer,
    folder: string,
    extension: string,
  ): Promise<string> {
    const safeFolder = sanitizeUploadFolder(folder);
    const cleanExt = extension.startsWith(".") ? extension.toLowerCase() : `.${extension.toLowerCase()}`;
    const filename = `${crypto.randomUUID()}${cleanExt}`;

    const userRoot = path.resolve(this.uploadRoot, "user");
    const targetPath = resolveSafePath(userRoot, path.join(safeFolder, filename));

    if (!targetPath) {
      throw new AppError(
        StatusCodes.BAD_REQUEST,
        "Path penyimpanan tidak valid.",
        true,
      );
    }

    await fs.promises.mkdir(path.dirname(targetPath), { recursive: true });
    await fs.promises.writeFile(targetPath, buffer);

    return `/uploads/user/${safeFolder}/${filename}`;
  }

  async deleteUserFileByUrl(fileUrl: string): Promise<void> {
    const trimmed = fileUrl?.trim();
    if (!trimmed) return;

    let relPath = "";
    if (trimmed.startsWith("/uploads/")) {
      relPath = trimmed.slice("/uploads/".length);
    } else if (trimmed.startsWith("/api/v1/files/")) {
      relPath = trimmed.slice("/api/v1/files/".length);
    } else {
      return;
    }

    // Never delete seed/demo assets
    if (relPath.startsWith("seed/") || relPath.startsWith("demo/")) {
      return;
    }

    if (!relPath.startsWith("user/")) {
      return;
    }

    const userSubPath = relPath.slice("user/".length);
    const userRoot = path.resolve(this.uploadRoot, "user");
    const targetPath = resolveSafePath(userRoot, userSubPath);
    if (!targetPath) return;

    try {
      await fs.promises.unlink(targetPath);
    } catch (error) {
      const code = (error as NodeJS.ErrnoException)?.code;
      if (code !== "ENOENT") {
        console.error("Gagal menghapus file lokal:", error);
      }
    }
  }
}
