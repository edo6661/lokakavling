import { PrismaClient } from "@prisma/client";

export async function seedPerumahan(prisma: PrismaClient) {
  await prisma.perumahan.createMany({
    data: [
      {
        nama: "LokaKavling",
        alamat: "Test Alamat",
        logo: "",
      },
    ],
  });
}
