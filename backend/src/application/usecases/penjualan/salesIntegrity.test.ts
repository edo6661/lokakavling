import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { clearDatabase, disconnectDatabase, prismaTest } from "../../../tests/setup";
import { ensurePerumahan } from "../../../tests/helpers";
import { ApproveBatalUseCase } from "./ApproveBatalUseCase";
import { ApproveGantiKavlingUseCase } from "./ApproveGantiKavlingUseCase";
import { UpdatePenjualanUseCase } from "./UpdatePenjualanUseCase";

const NO = "TRX-UJI-001";
let userId: number;
let saleId: number;
let oldUnitId: number;
let newUnitId: number;

const unit = (nomorUnit: string, status: "BOOKING" | "HOLD") =>
  prismaTest.kavling.create({
    data: {
      perumahanId: 1,
      blok: "A",
      nomorUnit,
      status,
      luasBangunan: 36,
      luasTanah: 72,
      hargaDasar: 800_000_000,
    },
  });

const statusOf = async (id: number) =>
  (await prismaTest.kavling.findUniqueOrThrow({ where: { id } })).status;

const requestSwap = () =>
  prismaTest.riwayatGantiKavling.create({
    data: { penjualanId: saleId, kavlingLamaId: oldUnitId, kavlingBaruId: newUnitId },
  });

describe("Integrasi: harga dan stok penjualan", () => {
  const updateSale = (data: object) =>
    new UpdatePenjualanUseCase(prismaTest, {} as never, {} as never).execute(NO, data, userId);

  beforeEach(async () => {
    await clearDatabase();
    await ensurePerumahan(prismaTest);
    userId = (
      await prismaTest.user.create({
        data: { username: "admin-uji", email: "admin@uji.test", password: "x", role: "ADMIN" },
      })
    ).id;
    oldUnitId = (await unit("1", "BOOKING")).id;
    newUnitId = (await unit("2", "HOLD")).id;
    const customer = await prismaTest.customer.create({
      data: { nikKtp: "3201010101010001", nama: "Budi", noHp: "0812", alamatKtp: "Bandung" },
    });
    saleId = (
      await prismaTest.penjualan.create({
        data: {
          noTransaksi: NO,
          tanggal: new Date("2026-01-10"),
          customerId: customer.id,
          kavlingId: oldUnitId,
          caraPembayaran: "KPR",
          hargaDasar: 800_000_000,
          hargaJual: 760_000_000,
          dp: 76_000_000,
        },
      })
    ).id;
  });

  afterAll(disconnectDatabase);

  it("menyimpan data bank tanpa mengubah harga yang disepakati", async () => {
    await updateSale({ bank: "BTN" });

    const sale = await prismaTest.penjualan.findUniqueOrThrow({ where: { id: saleId } });
    expect(sale.bank).toBe("BTN");
    expect(Number(sale.hargaJual)).toBe(760_000_000);
    expect(Number(sale.dp)).toBe(76_000_000);
    expect(sale.plafonKredit).toBeNull();
  });

  it("tetap menghitung ulang saat diskon berubah", async () => {
    await updateSale({ diskonPenjualan: 10_000_000 });

    const sale = await prismaTest.penjualan.findUniqueOrThrow({ where: { id: saleId } });
    expect(Number(sale.hargaJual)).not.toBe(760_000_000);
  });

  it("melepas unit pengganti saat pembatalan disetujui", async () => {
    const swap = await requestSwap();
    const cancel = await prismaTest.pengajuanBatal.create({
      data: { penjualanId: saleId, alasan: "Batal beli" },
    });

    await new ApproveBatalUseCase(prismaTest).execute(cancel.id, userId, true);

    expect(await statusOf(oldUnitId)).toBe("AVAILABLE");
    expect(await statusOf(newUnitId)).toBe("AVAILABLE");
    const closed = await prismaTest.riwayatGantiKavling.findUniqueOrThrow({ where: { id: swap.id } });
    expect(closed.status).toBe("REJECTED");
  });

  it("menolak ganti kavling untuk penjualan yang sudah batal", async () => {
    const swap = await requestSwap();
    await prismaTest.penjualan.update({ where: { id: saleId }, data: { status: "BATAL" } });

    await expect(
      new ApproveGantiKavlingUseCase(prismaTest, {} as never, {} as never).execute(
        swap.id,
        userId,
        true,
      ),
    ).rejects.toThrow("Tolak pengajuan ini");
    expect(await statusOf(oldUnitId)).toBe("BOOKING");
  });
});
