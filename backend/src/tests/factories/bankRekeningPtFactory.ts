import type { Prisma } from "@prisma/client";
import { PrismaClient } from "@prisma/client";
import { faker } from "@faker-js/faker/locale/id_ID";

const prisma = new PrismaClient();

export const BankRekeningPtFactory = {
  async create(
    overrides: Partial<Prisma.BankRekeningPtUncheckedCreateInput> = {},
  ) {
    const perumahanId = overrides.perumahanId ?? 1;
    const existing = await prisma.perumahan.findUnique({
      where: { id: perumahanId },
    });
    if (!existing) {
      await prisma.perumahan.create({
        data: {
          id: perumahanId,
          nama: `Perumahan Test ${perumahanId}`,
          alamat: `Alamat Test ${perumahanId}`,
          logo: `/uploads/seed/public/logo-test-${perumahanId}.png`,
        },
      });
    }

    const data = {
      perumahanId,
      namaBank: "BCA",
      noRekening: faker.finance.accountNumber(),
      atasNama: "PT LokaKavling Sejahtera",
      ...overrides,
    } as Prisma.BankRekeningPtUncheckedCreateInput;

    Object.keys(data).forEach((key) => {
      if (data[key as keyof typeof data] === undefined) {
        delete data[key as keyof typeof data];
      }
    });

    return await prisma.bankRekeningPt.create({ data });
  },
};
