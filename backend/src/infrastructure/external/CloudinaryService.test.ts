import { describe, it, expect, vi, beforeEach } from "vitest";
import { CloudinaryService } from "./CloudinaryService";
import { v2 as cloudinary } from "cloudinary";
import { AppError } from "../../domain/errors/AppError";
import sharp from "sharp";

vi.mock("cloudinary");
vi.mock("../utils/pdfUtils.js", () => ({
  isPdfBuffer: (buf: Buffer) =>
    buf.length > 4 &&
    buf[0] === 0x25 &&
    buf[1] === 0x50 &&
    buf[2] === 0x44 &&
    buf[3] === 0x46,
  unlockPdf: (buf: Buffer) => buf,
}));
vi.mock("sharp", () => ({
  default: () => ({
    resize: () => ({
      flatten: () => ({
        jpeg: () => ({
          toBuffer: vi.fn().mockResolvedValue(Buffer.from("resized-buffer")),
        }),
      }),
    }),
  }),
}));

const VALID_JPEG_BUFFER = Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10]);
const VALID_PNG_BUFFER = Buffer.from([
  0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00,
]);

describe("CloudinaryService", () => {
  let service: CloudinaryService;

  beforeEach(() => {
    service = new CloudinaryService();
    vi.clearAllMocks();
  });

  it("harus mengembalikan URL secure jika upload berhasil", async () => {
    const mockUploadStream = vi.fn((options, callback) => {
      callback(null, { secure_url: "https://cloudinary.com/image.jpg" });
      return { end: vi.fn() };
    });

    (cloudinary.uploader.upload_stream as any) = mockUploadStream;

    const result = await service.uploadImage(VALID_JPEG_BUFFER);

    expect(result).toBe("https://cloudinary.com/image.jpg");
    expect(mockUploadStream).toHaveBeenCalled();
  });

  it("harus melempar AppError dengan pesan ramah pengguna jika upload gagal (Error dari Cloudinary)", async () => {
    const mockUploadStream = vi.fn((options, callback) => {
      callback(new Error("Request Timeout"), null);
      return { end: vi.fn() };
    });

    (cloudinary.uploader.upload_stream as any) = mockUploadStream;

    await expect(service.uploadImage(VALID_JPEG_BUFFER)).rejects.toThrow(
      /koneksi terlalu lama/,
    );
  });

  it("harus melempar AppError jika result dari Cloudinary kosong/null", async () => {
    const mockUploadStream = vi.fn((options, callback) => {
      callback(null, null);
      return { end: vi.fn() };
    });

    (cloudinary.uploader.upload_stream as any) = mockUploadStream;

    await expect(service.uploadImage(VALID_JPEG_BUFFER)).rejects.toThrow(
      /penyimpanan cloud/,
    );
  });

  it("uploadFile non-PDF memakai resource_type auto (gambar kavling/progress)", async () => {
    const mockUploadStream = vi.fn((options, callback) => {
      expect(options.resource_type).toBe("auto");
      expect(options.format).toBeUndefined();
      callback(null, { secure_url: "https://cloudinary.com/kavling.jpg" });
      return { end: vi.fn() };
    });
    (cloudinary.uploader.upload_stream as any) = mockUploadStream;

    const result = await service.uploadFile(VALID_PNG_BUFFER);
    expect(result).toBe("https://cloudinary.com/kavling.jpg");
  });

  it("harus menolak file SVG dan file teks yang disamarkan sebagai gambar", async () => {
    const svgBuffer = Buffer.from('<svg xmlns="http://www.w3.org/2000/svg"></svg>');
    const textBuffer = Buffer.from("plain text disguised as jpg");

    await expect(service.uploadImage(svgBuffer)).rejects.toMatchObject({
      statusCode: 400,
    });
    await expect(service.uploadFile(textBuffer)).rejects.toMatchObject({
      statusCode: 400,
    });
  });

  it("uploadFile PDF di atas 10 MB tanpa R2 ditolak dengan pesan limit Cloudinary", async () => {
    const pdfHeader = Buffer.alloc(11 * 1024 * 1024, 0);
    pdfHeader.set(Buffer.from("%PDF"), 0);

    const mockUploadStream = vi.fn();
    (cloudinary.uploader.upload_stream as any) = mockUploadStream;

    await expect(service.uploadFile(pdfHeader)).rejects.toMatchObject({
      statusCode: 413,
      message: expect.stringMatching(/10 MB|Cloudinary|R2/i),
    });
    expect(mockUploadStream).not.toHaveBeenCalled();
  });

  it("harus melempar AppError jika upload PDF (raw) tidak mengembalikan secure_url", async () => {
    const pdfHeader = Buffer.from("%PDF-1.4 dummy");
    const mockUploadStream = vi.fn((options, callback) => {
      expect(options.resource_type).toBe("raw");
      expect(options.format).toBe("pdf");
      callback(null, { public_id: "lokakavling/kode-billing-pph/x" });
      return { end: vi.fn() };
    });

    (cloudinary.uploader.upload_stream as any) = mockUploadStream;

    await expect(service.uploadImage(pdfHeader)).rejects.toThrow(
      /penyimpanan cloud/,
    );
  });
});
