import { describe, it, expect, beforeEach, afterEach } from "vitest";
import * as fs from "fs";
import * as os from "os";
import * as path from "path";
import { LocalStorageService, sanitizeUploadFolder, resolveSafePath } from "./LocalStorageService.js";

describe("LocalStorageService", () => {
  let tmpRoot: string;
  let service: LocalStorageService;

  beforeEach(async () => {
    tmpRoot = await fs.promises.mkdtemp(path.join(os.tmpdir(), "lk-storage-"));
    service = new LocalStorageService(tmpRoot);
    await service.ensureBaseDirectories();
  });

  afterEach(async () => {
    await fs.promises.rm(tmpRoot, { recursive: true, force: true });
  });

  it("menyimpan file user ke uploads/user/<folder>/<uuid>.<ext>", async () => {
    const url = await service.saveUserFile(Buffer.from("hello"), "bukti-bayar", ".jpg");
    expect(url).toMatch(/^\/uploads\/user\/bukti-bayar\/[0-9a-f-]+\.jpg$/);

    const rel = url.slice("/uploads/".length);
    const fullPath = path.join(tmpRoot, rel);
    expect(fs.existsSync(fullPath)).toBe(true);
  });

  it("menghapus file user tetapi menolak menghapus file seed", async () => {
    const userUrl = await service.saveUserFile(Buffer.from("u"), "ktp", ".jpg");
    const userPath = path.join(tmpRoot, userUrl.slice("/uploads/".length));
    expect(fs.existsSync(userPath)).toBe(true);

    await service.deleteUserFileByUrl(userUrl);
    expect(fs.existsSync(userPath)).toBe(false);

    const seedPath = path.join(tmpRoot, "seed", "public", "logo.png");
    await fs.promises.writeFile(seedPath, Buffer.from("seed-logo"));
    await service.deleteUserFileByUrl("/uploads/seed/public/logo.png");
    expect(fs.existsSync(seedPath)).toBe(true);
  });

  it("mencegah path traversal pada sanitizeUploadFolder dan resolveSafePath", () => {
    expect(sanitizeUploadFolder("../../etc/passwd")).toBe("etc/passwd");
    expect(resolveSafePath(tmpRoot, "../../etc/passwd")).toBeNull();
  });
});
