import { describe, expect, it } from "vitest";
import { isStoredFileUrl } from "./storedFileUrl.js";

describe("isStoredFileUrl", () => {
  it.each([
    "/uploads/user/lokakavling/spk/a.pdf",
    "/api/v1/files/r2/lokakavling/spk/a.pdf",
    "https://res.cloudinary.com/demo/raw/upload/a.pdf",
  ])("menerima %s", (url) => expect(isStoredFileUrl(url)).toBe(true));

  it.each([
    "",
    "a.pdf",
    "/uploads/",
    "/api/v1/users",
    "/uploads/user/../../.env",
    "javascript:alert(1)",
    "//evil.example.com/a.pdf",
  ])("menolak %s", (url) => expect(isStoredFileUrl(url)).toBe(false));
});
