import { describe, it, expect, beforeEach, vi } from "vitest";
import { mock, type MockProxy } from "vitest-mock-extended";
import { CreateCustomerUseCase } from "./CreateCustomerUseCase";
import type { ICustomerRepository } from "../../../domain/repositories/ICustomerRepo";
import type { IUserRepository } from "../../../domain/repositories/IUserRepo";
import { Role } from "@prisma/client";

vi.mock("../../../utils/hashing", () => ({
  hashPassword: vi.fn().mockResolvedValue("hashed_nik"),
}));

describe("CreateCustomerUseCase", () => {
  let customerRepoMock: MockProxy<ICustomerRepository>;
  let userRepoMock: MockProxy<IUserRepository>;
  let createCustomerUseCase: CreateCustomerUseCase;

  beforeEach(() => {
    customerRepoMock = mock<ICustomerRepository>();
    userRepoMock = mock<IUserRepository>();
    createCustomerUseCase = new CreateCustomerUseCase(
      customerRepoMock,
      userRepoMock,
    );
    vi.clearAllMocks();
  });

  it("harus berhasil membuat customer baru dan mengembalikan DTO yang di-map", async () => {
    const payload = {
      nikKtp: "3201234567890123",
      nama: "Budi Santoso",
      noHp: "081234567890",
      alamatKtp: "Jl. Merdeka No. 1",
    };

    userRepoMock.create.mockResolvedValue({
      id: 9,
      username: payload.noHp,
      email: `${payload.noHp}@customer.local`,
      role: Role.CUSTOMER,
    } as any);

    const createdCustomer = {
      id: 1,
      ...payload,
      email: null,
      pekerjaan: null,
      perusahaan: null,
      bank: null,
      alamatKoresponden: null,
      alamatTinggal: null,
      fileKtp: null,
      fileKk: null,
      fileNpwp: null,
      dokumenLainnya: [],
      userId: 9,
      createdAt: new Date(),
      updatedAt: new Date(),
    };

    customerRepoMock.create.mockResolvedValue(createdCustomer as any);

    const result = await createCustomerUseCase.execute(payload);

    expect(userRepoMock.create).toHaveBeenCalled();
    expect(customerRepoMock.create).toHaveBeenCalledWith({
      ...payload,
      nikKtp: payload.nikKtp,
      userId: 9,
    });
    expect(result.id).toBe(createdCustomer.id);
    expect(result.nikKtp).toBe(createdCustomer.nikKtp);
    expect(result.hasAccount).toBe(true);
  });
});
