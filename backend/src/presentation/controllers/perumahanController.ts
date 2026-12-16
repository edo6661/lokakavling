import type { Request, Response } from "express";
import { StatusCodes } from "http-status-codes";
import { sendResponse } from "../../utils/response.js";
import { prisma } from "../../infrastructure/database/prisma.js";
import type { TypedRequest } from "../../types/request.js";
import type {
  CreatePerumahanUseCase,
  UpdatePerumahanUseCase,
  GetPerumahanByIdUseCase,
  GetPerumahanPaginatedUseCase,
  DeletePerumahanUseCase,
} from "../../application/usecases/perumahan/PerumahanUseCases.js";
import type {
  createPerumahanSchema,
  updatePerumahanSchema,
} from "../../validations/perumahanSchema.js";
import { getPerumahanPaginatedSchema } from "../../validations/perumahanSchema.js";
import type { PerumahanFilterDTO } from "../../domain/dtos/PerumahanDTO.js";

const resolveKavlingImageUrl = (namaTipe: string | null, jenisKavling: string): string => {
  const tipe = (namaTipe ?? "").toLowerCase();
  if (tipe.includes("ansara")) return "/uploads/seed/public/kavling-ansara-36.jpg";
  if (tipe.includes("asvara")) return "/uploads/seed/public/kavling-asvara-48.jpg";
  if (tipe.includes("adara")) return "/uploads/seed/public/kavling-adara-52.jpg";
  if (tipe.includes("aruna")) return "/uploads/seed/public/kavling-aruna-73.jpg";
  if (tipe.includes("ruko gardenia")) return "/uploads/seed/public/kavling-ruko-gardenia.jpg";
  if (tipe.includes("ruko")) return "/uploads/seed/public/kavling-ruko-90.jpg";
  if (tipe.includes("gardenia 45")) return "/uploads/seed/public/kavling-gardenia-45.jpg";
  if (tipe.includes("gardenia 60") || tipe.includes("gardenia")) {
    return "/uploads/seed/public/kavling-gardenia-60.jpg";
  }
  return jenisKavling === "RUKO"
    ? "/uploads/seed/public/kavling-ruko-90.jpg"
    : "/uploads/seed/public/kavling-adara-52.jpg";
};

export class PerumahanController {
  constructor(
    private readonly createUseCase: CreatePerumahanUseCase,
    private readonly updateUseCase: UpdatePerumahanUseCase,
    private readonly getByIdUseCase: GetPerumahanByIdUseCase,
    private readonly getPaginatedUseCase: GetPerumahanPaginatedUseCase,
    private readonly deleteUseCase: DeletePerumahanUseCase,
  ) {}

  create = async (
    req: TypedRequest<typeof createPerumahanSchema.body>,
    res: Response,
  ): Promise<void> => {
    const result = await this.createUseCase.execute(req.body);
    sendResponse(
      res,
      StatusCodes.CREATED,
      "Perumahan berhasil ditambahkan",
      result,
    );
  };

  update = async (
    req: TypedRequest<
      typeof updatePerumahanSchema.body,
      any,
      typeof updatePerumahanSchema.params
    >,
    res: Response,
  ): Promise<void> => {
    const id = parseInt(req.params.id, 10);
    const result = await this.updateUseCase.execute(id, req.body);
    sendResponse(res, StatusCodes.OK, "Perumahan berhasil diperbarui", result);
  };

  getById = async (
    req: TypedRequest<any, any, typeof updatePerumahanSchema.params>,
    res: Response,
  ): Promise<void> => {
    const id = parseInt(req.params.id, 10);
    const result = await this.getByIdUseCase.execute(id);
    sendResponse(
      res,
      StatusCodes.OK,
      "Data perumahan berhasil diambil",
      result,
    );
  };

  getPaginated = async (req: Request, res: Response): Promise<void> => {
    const { limit, cursor, ...filters } =
      getPerumahanPaginatedSchema.query.parse(req.query);
    const parsedCursor = cursor ? Number(cursor) : undefined;
    const result = await this.getPaginatedUseCase.execute(
      limit,
      parsedCursor,
      filters as PerumahanFilterDTO,
    );
    sendResponse(
      res,
      StatusCodes.OK,
      "Daftar perumahan berhasil diambil",
      result,
    );
  };

  delete = async (
    req: TypedRequest<any, any, typeof updatePerumahanSchema.params>,
    res: Response,
  ): Promise<void> => {
    const id = parseInt(req.params.id, 10);
    await this.deleteUseCase.execute(id);
    sendResponse(res, StatusCodes.OK, "Perumahan berhasil dihapus");
  };

  getCatalog = async (_req: Request, res: Response): Promise<void> => {
    const clusters = await prisma.perumahan.findMany({
      orderBy: { id: "asc" },
      select: {
        id: true,
        nama: true,
        alamat: true,
        logo: true,
        kavlings: {
          orderBy: [{ blok: "asc" }, { nomorUnit: "asc" }],
          select: {
            id: true,
            blok: true,
            nomorUnit: true,
            status: true,
            luasBangunan: true,
            luasTanah: true,
            namaTipe: true,
            hargaDasar: true,
            jenisKavling: true,
          },
        },
      },
    });

    const data = clusters.map((cluster) => ({
      id: cluster.id,
      nama: cluster.nama,
      alamat: cluster.alamat,
      logo: cluster.logo,
      kavlings: cluster.kavlings.map((k) => ({
        id: k.id,
        blok: k.blok,
        nomorUnit: k.nomorUnit,
        status: k.status,
        luasBangunan: Number(k.luasBangunan),
        luasTanah: Number(k.luasTanah),
        namaTipe: k.namaTipe,
        hargaDasar: Number(k.hargaDasar),
        jenisKavling: k.jenisKavling,
        imageUrl: resolveKavlingImageUrl(k.namaTipe, k.jenisKavling),
      })),
    }));

    sendResponse(
      res,
      StatusCodes.OK,
      "Katalog perumahan & kavling berhasil diambil",
      data,
    );
  };
}
