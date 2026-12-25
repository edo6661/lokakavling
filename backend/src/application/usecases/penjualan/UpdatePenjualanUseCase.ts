import { Prisma } from "@prisma/client";
import { type PrismaClient } from "@prisma/client";
import { NotFoundError } from "../../../domain/errors/NotFoundError.js";
import { ConflictError } from "../../../domain/errors/ConflictError.js";
import type { CreatePenjualanDTO } from "../../../domain/dtos/PenjualanDTO.js";
import type { CloudinaryService } from "../../../infrastructure/external/CloudinaryService.js";
import type { GenerateSprPdfUseCase } from "./GenerateSprPdfUseCase.js";
import { syncBankKprPembayaranForPenjualan } from "../../../domain/kpr/bankKprPembayaranSync.js";
import { resolveCustomerNik } from "../../../domain/customer/customerNik.js";
import {
  syncCicilanTagihanForPenjualan,
  syncDpTagihanForPenjualan,
} from "../../../domain/tagihan/syncPenjualanTagihan.js";
import { hasPricingChange } from "../../../domain/penjualan/pricingChange.js";
import { isTagihanNominalLocked } from "../../../domain/tagihan/tagihanNominalLock.js";

interface IBiayaTambahan {
  nama: string;
  nominal: number;
}

export class UpdatePenjualanUseCase {
  constructor(
    private readonly db: PrismaClient,
    private readonly cloudinaryService: CloudinaryService,
    private readonly generateSprPdfUseCase: GenerateSprPdfUseCase,
  ) {}

  async execute(
    noTransaksi: string,
    data: Partial<CreatePenjualanDTO>,
    userId?: number,
  ) {
    const transactionResult = await this.db.$transaction(async (tx) => {
      const old = await tx.penjualan.findUnique({
        where: { noTransaksi },
        include: {
          customer: true,
          agent: true,
          kavling: { include: { perumahan: true } },
        },
      });

      if (!old) throw new NotFoundError("Data Penjualan tidak ditemukan");

      if (
        data.nama !== undefined ||
        data.noIdentitas !== undefined ||
        data.noTelepon !== undefined ||
        data.alamat !== undefined ||
        data.perusahaan !== undefined ||
        data.alamatKoresponden !== undefined
      ) {
        if (data.noIdentitas && data.noIdentitas !== old.customer.nikKtp) {
          const existingCustomer = await tx.customer.findUnique({
            where: { nikKtp: data.noIdentitas },
          });
          if (existingCustomer && existingCustomer.id !== old.customerId) {
            throw new ConflictError(
              `Gagal update! NIK KTP ${data.noIdentitas} sudah terdaftar untuk customer lain.`,
            );
          }
        }
        const updateCustomerData: Prisma.CustomerUpdateInput = {};
        if (data.nama !== undefined) updateCustomerData.nama = data.nama;
        if (data.noIdentitas !== undefined)
          updateCustomerData.nikKtp = resolveCustomerNik(data.noIdentitas);
        if (data.noTelepon !== undefined)
          updateCustomerData.noHp = data.noTelepon;
        if (data.alamat !== undefined)
          updateCustomerData.alamatKtp = data.alamat;
        if (data.perusahaan !== undefined)
          updateCustomerData.perusahaan = data.perusahaan ?? null;
        if (data.alamatKoresponden !== undefined)
          updateCustomerData.alamatKoresponden = data.alamatKoresponden ?? null;
        await tx.customer.update({
          where: { id: old.customerId },
          data: updateCustomerData,
        });
      }

      const updateData: Prisma.PenjualanUpdateInput = {};

      if (data.agent?.trim()) {
        const agentNama = data.agent.trim();
        const currentAgentNama = old.agent?.nama ?? null;

        if (agentNama !== currentAgentNama) {
          let agent = await tx.agent.findFirst({
            where: { nama: agentNama },
          });

          if (!agent) {
            const dummyNik = `MKT-${Date.now().toString().slice(-10)}`;
            agent = await tx.agent.create({
              data: {
                nik: dummyNik,
                nama: agentNama,
                noHp: "-",
                status: "AKTIF",
              },
            });
          }

          if (agent.id !== old.agentId) {
            updateData.agent = { connect: { id: agent.id } };

            const existingFeeAgent = await tx.feeAgent.findUnique({
              where: { penjualanId: old.id },
            });

            if (existingFeeAgent) {
              await tx.feeAgent.update({
                where: { id: existingFeeAgent.id },
                data: { agentId: agent.id },
              });
              await tx.agentPencairan.updateMany({
                where: { penjualanId: old.id },
                data: { agentId: agent.id },
              });
            } else {
              await tx.feeAgent.create({
                data: {
                  agentId: agent.id,
                  penjualanId: old.id,
                },
              });
            }
          }
        }
      }
      let formattedPayment = data.caraPembayaran as string | undefined;
      if (formattedPayment) {
        formattedPayment = formattedPayment.toUpperCase().replace(/\s+/g, "_");
        updateData.caraPembayaran = formattedPayment as any;
      }

      if (data.keteranganAngsuran !== undefined) {
        updateData.keteranganAngsuran = data.keteranganAngsuran ?? null;
      }

      let overrideHargaDasarDariKavlingBaru: number | undefined = undefined;
      if (
        data.blok &&
        data.nomorUnit &&
        (data.blok !== old.kavling.blok ||
          data.nomorUnit !== old.kavling.nomorUnit)
      ) {
        const newKavling = await tx.kavling.findFirst({
          where: {
            perumahanId: old.kavling.perumahanId,
            blok: data.blok,
            nomorUnit: data.nomorUnit,
          },
        });
        if (newKavling && newKavling.id !== old.kavlingId) {
          if (newKavling.status !== "AVAILABLE") {
            throw new ConflictError(
              `Kavling Blok ${data.blok} No ${data.nomorUnit} tidak tersedia (Status: ${newKavling.status})`,
            );
          }
          await tx.kavling.update({
            where: { id: old.kavlingId },
            data: { status: "AVAILABLE" },
          });
          await tx.kavling.update({
            where: { id: newKavling.id },
            data: {
              status: old.kavling.status,
              namaTipe: data.tipe ?? newKavling.namaTipe,
              luasBangunan: data.luasBangunan ?? newKavling.luasBangunan,
              luasTanah: data.luasTanah ?? newKavling.luasTanah,
              hargaDasar: data.hargaDasar ?? newKavling.hargaDasar,
            },
          });
          updateData.kavling = { connect: { id: newKavling.id } };
          overrideHargaDasarDariKavlingBaru =
            data.hargaDasar ?? Number(newKavling.hargaDasar);
        }
      }

      if (data.hargaPromosi !== undefined)
        updateData.hargaPromosi = data.hargaPromosi ?? null;
      if (data.bank !== undefined) updateData.bank = data.bank ?? null;
      if (data.bankKprNamaRekening !== undefined)
        updateData.bankKprNamaRekening = data.bankKprNamaRekening ?? null;
      if (data.bankKprAtasNamaRekening !== undefined)
        updateData.bankKprAtasNamaRekening = data.bankKprAtasNamaRekening ?? null;
      if (data.bankKprNoRekening !== undefined)
        updateData.bankKprNoRekening = data.bankKprNoRekening ?? null;

      const currentCaraPembayaran = formattedPayment ?? old.caraPembayaran;
      const currentHargaDasar =
        overrideHargaDasarDariKavlingBaru ??
        data.hargaDasar ??
        Number(old.hargaDasar);
      const currentDiskon =
        data.diskonPenjualan ?? Number(old.diskonPenjualan ?? 0);
      const currentBookingFee = data.bookingFee ?? Number(old.bookingFee ?? 0);
      const plafonAwal =
        data.plafonAwal ??
        currentHargaDasar - currentDiskon - currentBookingFee;

      const repriced =
        overrideHargaDasarDariKavlingBaru !== undefined ||
        hasPricingChange(old, { ...data, caraPembayaran: formattedPayment });

      const existingTambahan = await tx.tagihan.findMany({
        where: {
          penjualanId: old.id,
          noTagihan: { startsWith: "INV-ADD-" },
        },
      });
      const totalTambahanLama = existingTambahan.reduce(
        (sum, t) => sum + Number(t.nominal),
        0,
      );

      const listBiayaTambahan = data.biayaTambahan as
        | IBiayaTambahan[]
        | undefined;
      const totalTambahanBaru = Array.isArray(listBiayaTambahan)
        ? listBiayaTambahan.reduce(
            (sum, b) => sum + (Number(b.nominal) || 0),
            0,
          )
        : 0;

      const totalSemuaBiayaTambahan = totalTambahanLama + totalTambahanBaru;

      const listTambahanKpr = data.biayaTambahanKpr as
        | IBiayaTambahan[]
        | undefined;
      const totalTambahanKpr = Array.isArray(listTambahanKpr)
        ? listTambahanKpr.reduce((sum, b) => sum + (Number(b.nominal) || 0), 0)
        : 0;

      let biayaKpr = 0;
      let plafonKredit = 0;
      let nilaiPengajuanKpr = 0;
      let dp = 0;
      let dpTidakDibayar = 0;
      const dpDibayar = data.dpDibayar ?? Number(old.dpDibayar ?? 0);
      let hargaJual = 0;

      if (
        currentCaraPembayaran === "CASH_KERAS" ||
        currentCaraPembayaran === "CASH_BERTAHAP"
      ) {
        hargaJual = data.hargaJual ?? currentHargaDasar - currentDiskon;
        if (currentCaraPembayaran === "CASH_BERTAHAP") {
          dp = data.dp ?? Number(old.dp ?? 0);
        }
      } else if (currentCaraPembayaran === "KPR") {
        biayaKpr = data.biayaKpr ?? Math.round(plafonAwal * 0.06);
        plafonKredit = data.plafonKredit ?? plafonAwal + biayaKpr;
        const baseHargaJual = plafonKredit / 0.9;
        hargaJual =
          data.hargaJual ??
          Math.round(baseHargaJual + currentDiskon + totalTambahanKpr);

        dpTidakDibayar =
          data.dpTidakDibayar ??
          Math.round((hargaJual - currentDiskon) * 0.1 - currentBookingFee);
        const baseNilaiPengajuan =
          plafonKredit - totalSemuaBiayaTambahan + totalTambahanKpr;
        nilaiPengajuanKpr =
          data.nilaiPengajuanKpr ??
          Math.round(baseNilaiPengajuan - (dpDibayar > 0 ? dpDibayar : 0));
        dp = dpDibayar > 0 ? dpDibayar : dpTidakDibayar;
      }

      if (repriced) {
        updateData.hargaDasar = currentHargaDasar;
        updateData.plafonAwal = plafonAwal;
        updateData.biayaKpr = biayaKpr > 0 ? biayaKpr : null;
        updateData.plafonKredit = plafonKredit > 0 ? plafonKredit : null;
        updateData.dpTidakDibayar = dpTidakDibayar > 0 ? dpTidakDibayar : null;
        updateData.dpDibayar = dpDibayar > 0 ? dpDibayar : null;
        updateData.nilaiPengajuanKpr =
          nilaiPengajuanKpr > 0 ? nilaiPengajuanKpr : null;
        updateData.dp = dp > 0 ? dp : null;
        updateData.hargaJual = hargaJual;

        updateData.diskonPenjualan = currentDiskon > 0 ? currentDiskon : null;
        updateData.bookingFee = currentBookingFee > 0 ? currentBookingFee : null;
      } else {
        // the agreed price stays as signed; the bills below follow it
        hargaJual = Number(old.hargaJual);
        dp = Number(old.dp ?? 0);
      }

      if (data.plafonAcc !== undefined) {
        updateData.plafonAcc = data.plafonAcc ?? null;
      }

      if (data.biayaTambahanKpr !== undefined) {
        updateData.tambahanKpr = data.biayaTambahanKpr
          ? (data.biayaTambahanKpr as any)
          : Prisma.DbNull;
      }
      if (currentCaraPembayaran === "CASH_BERTAHAP") {
        if (data.termin !== undefined && data.termin !== null) {
          updateData.termin = data.termin;
        }
      } else {
        updateData.termin = null;
      }

      const updated = await tx.penjualan.update({
        where: { noTransaksi },
        data: updateData,
      });
      if (currentBookingFee > 0) {
        const existingBf = await tx.tagihan.findFirst({
          where: {
            penjualanId: old.id,
            OR: [
              { noTagihan: `INV-BF-${noTransaksi}` },
              { pembayaran: { contains: "Booking" } },
            ],
          },
        });

        if (!existingBf) {
          await tx.tagihan.create({
            data: {
              noTagihan: `INV-BF-${noTransaksi}`,
              customerId: old.customerId,
              penjualanId: old.id,
              pembayaran: "Booking Fee",
              tujuan: "BOOKING_FEE",
              nominal: currentBookingFee,
              jatuhTempo: new Date(old.tanggal),
              status: "BELUM_BAYAR",
            },
          });
        } else if (
          Number(existingBf.nominal) !== currentBookingFee &&
          !isTagihanNominalLocked(existingBf.status)
        ) {
          await tx.tagihan.update({
            where: { id: existingBf.id },
            data: { nominal: currentBookingFee, tujuan: "BOOKING_FEE" },
          });
        }
      }

      if (
        repriced &&
        dp > 0 &&
        (currentCaraPembayaran === "KPR" ||
          currentCaraPembayaran === "CASH_BERTAHAP")
      ) {
        await syncDpTagihanForPenjualan(tx, {
          penjualanId: old.id,
          noTransaksi,
          customerId: old.customerId,
          tanggal: old.tanggal,
          dp,
        });
      }

      if (
        currentCaraPembayaran === "CASH_BERTAHAP" &&
        data.termin &&
        data.termin > 0
      ) {
        await syncCicilanTagihanForPenjualan(tx, {
          penjualanId: old.id,
          noTransaksi,
          tanggal: old.tanggal,
          customerId: old.customerId,
          hargaJual,
          bookingFee: currentBookingFee,
          termin: data.termin,
          dp,
        });
      }

      if (Array.isArray(listBiayaTambahan) && listBiayaTambahan.length > 0) {
        const dueDate = new Date(old.tanggal);
        dueDate.setDate(dueDate.getDate() + 14);

        for (let i = 0; i < listBiayaTambahan.length; i++) {
          const biaya = listBiayaTambahan[i];
          if (typeof biaya !== "object" || biaya === null) continue;

          const namaBiaya = String(biaya.nama || "");
          const nominalBiaya = Number(biaya.nominal) || 0;

          if (!namaBiaya || nominalBiaya <= 0) continue;

          await tx.tagihan.create({
            data: {
              noTagihan: `INV-ADD-${noTransaksi}-${Date.now().toString().slice(-4)}-${i}-${Math.floor(Math.random() * 1000)}`,
              customerId: old.customerId,
              penjualanId: old.id,
              pembayaran: namaBiaya,
              tujuan: "LAINNYA",
              nominal: nominalBiaya,
              jatuhTempo: dueDate,
              status: "BELUM_BAYAR",
            },
          });
        }
      }

      await tx.auditLog.create({
        data: {
          entityName: "Penjualan",
          entityId: noTransaksi,
          action: "UPDATE",
          changes: {
            before: old,
            after: updated,
            input_raw: data,
          } as unknown as Prisma.InputJsonValue,
          userId: userId ?? null,
        },
      });

      const wasKpr = old.caraPembayaran === "KPR";
      const isKpr = currentCaraPembayaran === "KPR";
      const affectsKprNominal =
        data.caraPembayaran !== undefined ||
        data.biayaKpr !== undefined ||
        data.plafonAwal !== undefined ||
        data.hargaDasar !== undefined ||
        data.diskonPenjualan !== undefined ||
        data.bookingFee !== undefined ||
        overrideHargaDasarDariKavlingBaru !== undefined;

      if ((isKpr || wasKpr) && affectsKprNominal) {
        await syncBankKprPembayaranForPenjualan(tx, old.id);
      }

      return updated;
    });

    const triggerUpdateSpr =
      (data.caraPembayaran !== undefined ||
        data.bank !== undefined ||
        (data.biayaTambahan && data.biayaTambahan.length > 0)) ??
      data.keteranganUpdateSpr !== undefined;

    if (transactionResult && triggerUpdateSpr) {
      try {
        if (transactionResult.fileSpr) {
          await this.db.riwayatSpr.create({
            data: {
              penjualanId: transactionResult.id,
              fileSpr: transactionResult.fileSpr,
              keterangan:
                data.keteranganUpdateSpr ??
                "Update Skema / Bank / Biaya Tambahan",
            },
          });
        }

        const pdfBuffer = await this.generateSprPdfUseCase.execute(
          transactionResult.id,
        );
        const sprUrl = await this.cloudinaryService.uploadFile(
          pdfBuffer,
          "lokakavling/spr",
        );

        return await this.db.penjualan.update({
          where: { id: transactionResult.id },
          data: { fileSpr: sprUrl },
          include: {
            customer: true,
            kavling: { include: { perumahan: true, rekeningTujuan: true } },
            agent: true,
          },
        });
      } catch (error) {
        console.error(
          "Gagal auto-generate SPR setelah update skema atau bank:",
          error,
        );
      }
    }

    return transactionResult;
  }
}
