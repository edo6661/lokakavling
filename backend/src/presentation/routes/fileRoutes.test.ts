import { describe, expect, it } from "vitest";
import { toRelativePath } from "./fileRoutes.js";

describe("toRelativePath", () => {
  it.each([
    ["/seed/public/logo.png", "seed/public/logo.png"],
    ["/seed/public/../docs/ktp.png", "seed/docs/ktp.png"],
    ["/seed/public/%2e%2e/docs/ktp.png", "seed/docs/ktp.png"],
    ["/seed/public/..%5Cdocs/ktp.png", "seed/docs/ktp.png"],
    ["/../../etc/passwd", "etc/passwd"],
  ])("%s menjadi %s", (input, expected) => {
    expect(toRelativePath(input)).toBe(expected);
  });
});
