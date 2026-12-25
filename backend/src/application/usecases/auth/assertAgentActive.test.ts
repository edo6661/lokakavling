import { describe, expect, it, vi } from "vitest";
import type { PrismaClient } from "@prisma/client";
import { assertAgentActive } from "./assertAgentActive.js";

const dbWith = (agent: { status: string } | null) =>
  ({ agent: { findFirst: vi.fn().mockResolvedValue(agent) } }) as unknown as PrismaClient;

describe("assertAgentActive", () => {
  it.each(["PENDING", "NONAKTIF"])("menolak agent berstatus %s", async (status) => {
    await expect(
      assertAgentActive(dbWith({ status }), { id: 1, role: "AGENT" }),
    ).rejects.toMatchObject({ statusCode: 403 });
  });

  it("mengizinkan agent aktif, akun tanpa profil, dan role lain", async () => {
    await assertAgentActive(dbWith({ status: "AKTIF" }), { id: 1, role: "AGENT" });
    await assertAgentActive(dbWith(null), { id: 1, role: "AGENT" });
    await assertAgentActive(dbWith({ status: "PENDING" }), { id: 1, role: "ADMIN" });
  });
});
