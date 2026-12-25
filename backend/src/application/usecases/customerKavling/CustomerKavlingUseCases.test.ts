import { describe, expect, it, vi } from "vitest";
import type { PrismaClient } from "@prisma/client";
import { GetCustomerKavlingsPaginatedUseCase } from "./CustomerKavlingUseCases.js";

describe("GetCustomerKavlingsPaginatedUseCase", () => {
  it.each([
    ["CUSTOMER", { userId: 7 }],
    ["ADMIN", undefined],
  ])("membatasi unit sesuai peran %s", async (role, expected) => {
    const findMany = vi.fn().mockResolvedValue([]);
    const useCase = new GetCustomerKavlingsPaginatedUseCase({
      penjualan: { findMany, count: vi.fn().mockResolvedValue(0) },
      $transaction: (queries: Promise<unknown>[]) => Promise.all(queries),
    } as unknown as PrismaClient);

    await useCase.execute(1, 10, { search: "budi" }, { userId: 7, role });

    expect(findMany.mock.calls[0]![0].where.customer).toEqual(expected);
  });
});
