import { describe, expect, it } from "vitest";
import { removeBuktiSpkPembayaranSchema } from "./spkPembayaranSchema.js";

describe("tautan bukti pembayaran SPK", () => {
  it("menerima file dari penyimpanan lokal dan R2", () => {
    for (const buktiUrl of ["/uploads/user/spk/a.jpg", "/api/v1/files/r2/spk/a.jpg"]) {
      expect(removeBuktiSpkPembayaranSchema.body.safeParse({ buktiUrl }).success).toBe(true);
    }
  });

  it("menolak tautan di luar penyimpanan", () => {
    expect(removeBuktiSpkPembayaranSchema.body.safeParse({ buktiUrl: "/etc/passwd" }).success).toBe(false);
  });
});
