import { describe, expect, it } from "vitest";
import { SpkPembayaranStatus } from "@prisma/client";
import { assertNoRaiseAfterApproval } from "./SpkPembayaranUseCases.js";

const attempt = (status: SpkPembayaranStatus, nominal: number, role: string) => () =>
  assertNoRaiseAfterApproval({ status, nominal: 1_000_000 } as never, nominal, role);

const { MENUNGGU_PERSETUJUAN, MENUNGGU_APPROVAL_ADMIN, MENUNGGU_PEMBAYARAN } = SpkPembayaranStatus;

describe("assertNoRaiseAfterApproval", () => {
  it.each([
    ["MANDOR", MENUNGGU_APPROVAL_ADMIN],
    ["MANDOR", MENUNGGU_PEMBAYARAN],
    ["PENGAWAS", MENUNGGU_PEMBAYARAN],
  ])("menolak %s menaikkan nominal pada status %s", (role, status) => {
    expect(attempt(status, 1_000_001, role)).toThrow("tidak dapat dinaikkan");
  });

  it("mengizinkan nominal turun, pengajuan baru, dan koreksi admin", () => {
    expect(attempt(MENUNGGU_PEMBAYARAN, 900_000, "MANDOR")).not.toThrow();
    expect(attempt(MENUNGGU_PERSETUJUAN, 2_000_000, "MANDOR")).not.toThrow();
    expect(attempt(MENUNGGU_APPROVAL_ADMIN, 2_000_000, "PENGAWAS")).not.toThrow();
    expect(attempt(MENUNGGU_PEMBAYARAN, 2_000_000, "ADMIN")).not.toThrow();
  });
});
