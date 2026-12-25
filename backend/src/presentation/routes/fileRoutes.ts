import { Router, type Request, type Response } from "express";
import * as fs from "fs";
import * as path from "path";
import jwt from "jsonwebtoken";
import { StatusCodes } from "http-status-codes";
import { env } from "../../config/env.js";
import type { JwtUserPayload } from "../../domain/dtos/UserDTO.js";
import {
  getUploadRoot,
  resolveSafePath,
} from "../../infrastructure/external/LocalStorageService.js";
import { isR2Configured } from "../../infrastructure/external/r2Config.js";
import { R2StorageService } from "../../infrastructure/external/R2StorageService.js";
import { sendResponse } from "../../utils/response.js";

const CONTENT_TYPE_BY_EXT: Record<string, string> = {
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".png": "image/png",
  ".webp": "image/webp",
  ".pdf": "application/pdf",
};

function extractToken(req: Request): string | null {
  const authHeader = req.headers.authorization;
  if (authHeader?.startsWith("Bearer ")) {
    const token = authHeader.split(" ").pop()?.trim();
    if (token) return token;
  }
  const queryToken = typeof req.query.token === "string" ? req.query.token.trim() : "";
  return queryToken || null;
}

function authenticateFileRequest(req: Request, res: Response): JwtUserPayload | null {
  const token = extractToken(req);
  if (!token) {
    sendResponse(
      res,
      StatusCodes.UNAUTHORIZED,
      "Access denied. Authentication required to view this file.",
    );
    return null;
  }

  try {
    return jwt.verify(token, env.JWT_SECRET) as JwtUserPayload;
  } catch (error) {
    const message =
      error instanceof jwt.TokenExpiredError ? "Token expired." : "Invalid token.";
    sendResponse(res, StatusCodes.UNAUTHORIZED, message);
    return null;
  }
}

async function serveLocalFile(
  req: Request,
  res: Response,
  relPath: string,
  requireAuth: boolean,
): Promise<void> {
  if (requireAuth) {
    const user = authenticateFileRequest(req, res);
    if (!user) return;
  }

  const uploadRoot = getUploadRoot();
  const targetPath = resolveSafePath(uploadRoot, relPath);
  if (!targetPath) {
    sendResponse(res, StatusCodes.BAD_REQUEST, "Path file tidak valid.");
    return;
  }

  const ext = path.extname(targetPath).toLowerCase();
  const contentType = CONTENT_TYPE_BY_EXT[ext];
  if (!contentType) {
    sendResponse(res, StatusCodes.FORBIDDEN, "Tipe file tidak diizinkan.");
    return;
  }

  try {
    const stat = await fs.promises.stat(targetPath);
    if (!stat.isFile()) {
      sendResponse(res, StatusCodes.NOT_FOUND, "File tidak ditemukan.");
      return;
    }
  } catch {
    sendResponse(res, StatusCodes.NOT_FOUND, "File tidak ditemukan.");
    return;
  }

  const safeFilename = path.basename(targetPath).replace(/[^a-zA-Z0-9._-]/g, "_");

  res.setHeader("Content-Type", contentType);
  res.setHeader("X-Content-Type-Options", "nosniff");
  res.setHeader("Cross-Origin-Resource-Policy", "cross-origin");
  res.setHeader("Content-Disposition", `inline; filename="${safeFilename}"`);
  if (ext === ".pdf") {
    res.setHeader("Content-Security-Policy", "sandbox");
  }
  res.setHeader(
    "Cache-Control",
    requireAuth ? "private, max-age=300" : "public, max-age=86400",
  );

  res.sendFile(targetPath);
}

// collapse ".." before any prefix check, or "seed/public/../docs" passes as public
export function toRelativePath(requestPath: string): string {
  const decoded = decodeURIComponent(requestPath || "").replace(/\\/g, "/");
  return path.posix.normalize(`/${decoded}`).replace(/^\/+/, "");
}

function contentTypeForKey(objectKey: string): string | null {
  const ext = path.extname(objectKey).toLowerCase();
  return CONTENT_TYPE_BY_EXT[ext] ?? null;
}

async function serveR2File(
  req: Request,
  res: Response,
  objectKey: string,
): Promise<void> {
  const user = authenticateFileRequest(req, res);
  if (!user) return;

  if (!isR2Configured()) {
    sendResponse(res, StatusCodes.NOT_FOUND, "File tidak ditemukan.");
    return;
  }

  if (
    !objectKey ||
    objectKey.includes("..") ||
    objectKey.startsWith("/") ||
    objectKey.includes("\\")
  ) {
    sendResponse(res, StatusCodes.BAD_REQUEST, "Path file tidak valid.");
    return;
  }

  const contentType = contentTypeForKey(objectKey);
  if (!contentType) {
    sendResponse(res, StatusCodes.FORBIDDEN, "Tipe file tidak diizinkan.");
    return;
  }

  const object = await new R2StorageService().getObject(objectKey);
  if (!object) {
    sendResponse(res, StatusCodes.NOT_FOUND, "File tidak ditemukan.");
    return;
  }

  const safeFilename = path.basename(objectKey).replace(/[^a-zA-Z0-9._-]/g, "_");
  res.setHeader("Content-Type", object.contentType || contentType);
  res.setHeader("X-Content-Type-Options", "nosniff");
  res.setHeader("Cross-Origin-Resource-Policy", "cross-origin");
  res.setHeader("Content-Disposition", `inline; filename="${safeFilename}"`);
  if (path.extname(objectKey).toLowerCase() === ".pdf") {
    res.setHeader("Content-Security-Policy", "sandbox");
  }
  res.setHeader("Cache-Control", "private, max-age=300");
  res.send(object.body);
}

/**
 * Router mounted at `/uploads`:
 * - `/uploads/seed/public/*` -> public catalog/brand assets
 * - `/uploads/user/*`, `/uploads/seed/docs/*`, `/uploads/demo/*` -> authenticated only
 */
export function createUploadsRouter(): Router {
  const router = Router();

  router.get("/*splat", async (req: Request, res: Response) => {
    const rawPath = toRelativePath(req.path);
    if (!rawPath) {
      sendResponse(res, StatusCodes.NOT_FOUND, "File tidak ditemukan.");
      return;
    }

    const isPublicSeed = rawPath.startsWith("seed/public/");
    await serveLocalFile(req, res, rawPath, !isPublicSeed);
  });

  return router;
}

/**
 * Router mounted at `/api/v1/files`:
 * Authenticated endpoint for serving stored files.
 * `/api/v1/files/r2/*` streams private R2 objects after JWT auth.
 */
export function createFilesRouter(): Router {
  const router = Router();

  router.get("/*splat", async (req: Request, res: Response) => {
    const rawPath = toRelativePath(req.path);
    if (!rawPath) {
      sendResponse(res, StatusCodes.NOT_FOUND, "File tidak ditemukan.");
      return;
    }

    if (rawPath.startsWith("r2/")) {
      await serveR2File(req, res, rawPath.slice("r2/".length));
      return;
    }

    const isPublicSeed = rawPath.startsWith("seed/public/");
    await serveLocalFile(req, res, rawPath, !isPublicSeed);
  });

  return router;
}
