import type { Request, Response } from "express";
import { StatusCodes } from "http-status-codes";
import { sendResponse } from "../../utils/response.js";
import type { GetBiayaProyekReportUseCase } from "../../application/usecases/report/GetBiayaProyekReportUseCase.js";
import type { GetProgressProyekReportUseCase } from "../../application/usecases/report/GetProgressProyekReportUseCase.js";
import type { GetPenjualanReportUseCase } from "../../application/usecases/report/GetPenjualanReportUseCase.js";
import type { GetRekapPembayaranReportUseCase } from "../../application/usecases/report/GetRekapPembayaranReportUseCase.js";
import type { GetPemasukanPenjualanReportUseCase } from "../../application/usecases/report/GetPemasukanPenjualanReportUseCase.js";
import type { GetRekapPemasukanReportUseCase } from "../../application/usecases/report/GetRekapPemasukanReportUseCase.js";
import type { GetKeuanganReportUseCase } from "../../application/usecases/report/GetKeuanganReportUseCase.js";
import type { GetMarketingReportUseCase } from "../../application/usecases/report/GetMarketingReportUseCase.js";
import type { ExportMarketingReportUseCase } from "../../application/usecases/report/ExportMarketingReportUseCase.js";
import type { ExportPenjualanReportUseCase } from "../../application/usecases/report/ExportPenjualanReportUseCase.js";
import type { ExportRekapPembayaranReportUseCase } from "../../application/usecases/report/ExportRekapPembayaranReportUseCase.js";
import type { ExportPemasukanPenjualanReportUseCase } from "../../application/usecases/report/ExportPemasukanPenjualanReportUseCase.js";
import type { ExportRekapPemasukanReportUseCase } from "../../application/usecases/report/ExportRekapPemasukanReportUseCase.js";
import type { ExportKeuanganReportUseCase } from "../../application/usecases/report/ExportKeuanganReportUseCase.js";
import type { ExportProgressProyekReportUseCase } from "../../application/usecases/report/ExportProgressProyekReportUseCase.js";
import type { BiayaProyekReportFilterDTO } from "../../domain/dtos/BiayaProyekReportDTO.js";
import type { ProgressProyekReportFilterDTO } from "../../domain/dtos/ProgressProyekReportDTO.js";
import type { PenjualanReportFilterDTO } from "../../domain/dtos/PenjualanReportDTO.js";
import type { RekapPembayaranReportFilterDTO } from "../../domain/dtos/RekapPembayaranReportDTO.js";
import type { PemasukanPenjualanReportFilterDTO } from "../../domain/dtos/PemasukanPenjualanReportDTO.js";
import type { RekapPemasukanReportFilterDTO } from "../../domain/dtos/RekapPemasukanReportDTO.js";
import {
  getPemasukanPenjualanReportSchema,
  getRekapPemasukanReportSchema,
  getRekapPembayaranReportSchema,
} from "../../validations/reportSchema.js";
import type { KeuanganReportFilterDTO } from "../../domain/dtos/KeuanganReportDTO.js";
import type { MarketingReportFilterDTO } from "../../domain/dtos/MarketingReportDTO.js";
import { withPerumahanFilter } from "../utils/perumahanScope.js";

export class ReportController {
  constructor(
    private readonly getBiayaProyekReportUseCase: GetBiayaProyekReportUseCase,
    private readonly getProgressProyekReportUseCase: GetProgressProyekReportUseCase,
    private readonly getPenjualanReportUseCase: GetPenjualanReportUseCase,
    private readonly getRekapPembayaranReportUseCase: GetRekapPembayaranReportUseCase,
    private readonly getPemasukanPenjualanReportUseCase: GetPemasukanPenjualanReportUseCase,
    private readonly getRekapPemasukanReportUseCase: GetRekapPemasukanReportUseCase,
    private readonly getKeuanganReportUseCase: GetKeuanganReportUseCase,
    private readonly getMarketingReportUseCase: GetMarketingReportUseCase,
    private readonly exportMarketingReportUseCase: ExportMarketingReportUseCase,
    private readonly exportPenjualanReportUseCase: ExportPenjualanReportUseCase,
    private readonly exportRekapPembayaranReportUseCase: ExportRekapPembayaranReportUseCase,
    private readonly exportPemasukanPenjualanReportUseCase: ExportPemasukanPenjualanReportUseCase,
    private readonly exportRekapPemasukanReportUseCase: ExportRekapPemasukanReportUseCase,
    private readonly exportKeuanganReportUseCase: ExportKeuanganReportUseCase,
    private readonly exportProgressProyekReportUseCase: ExportProgressProyekReportUseCase,
  ) {}

  private sendExcel(res: Response, excelBuffer: Buffer, filename: string) {
    res.setHeader(
      "Content-Type",
      "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
    );
    res.setHeader("Content-Disposition", `attachment; filename=${filename}`);
    res.status(StatusCodes.OK).send(excelBuffer);
  }

  getBiayaProyek = async (req: Request, res: Response): Promise<void> => {
    const result = await this.getBiayaProyekReportUseCase.execute(
      withPerumahanFilter(req, req.query as BiayaProyekReportFilterDTO),
    );
    sendResponse(
      res,
      StatusCodes.OK,
      "Berhasil mengambil laporan biaya proyek",
      result,
    );
  };

  getProgressProyek = async (req: Request, res: Response): Promise<void> => {
    const result = await this.getProgressProyekReportUseCase.execute(
      withPerumahanFilter(req, req.query as ProgressProyekReportFilterDTO),
    );
    sendResponse(
      res,
      StatusCodes.OK,
      "Berhasil mengambil laporan progress proyek",
      result,
    );
  };

  getPenjualan = async (req: Request, res: Response): Promise<void> => {
    const result = await this.getPenjualanReportUseCase.execute(
      withPerumahanFilter(req, req.query as PenjualanReportFilterDTO),
    );
    sendResponse(
      res,
      StatusCodes.OK,
      "Berhasil mengambil laporan penjualan",
      result,
    );
  };

  getRekapPembayaran = async (req: Request, res: Response): Promise<void> => {
    const filters = withPerumahanFilter(
      req,
      getRekapPembayaranReportSchema.query.parse(
        req.query,
      ) as RekapPembayaranReportFilterDTO,
    );
    const result = await this.getRekapPembayaranReportUseCase.execute(filters);
    sendResponse(
      res,
      StatusCodes.OK,
      "Berhasil mengambil rekap pembayaran penjualan",
      result,
    );
  };

  getPemasukanPenjualan = async (req: Request, res: Response): Promise<void> => {
    const filters = withPerumahanFilter(
      req,
      getPemasukanPenjualanReportSchema.query.parse(
        req.query,
      ) as PemasukanPenjualanReportFilterDTO,
    );
    const result = await this.getPemasukanPenjualanReportUseCase.execute(filters);
    sendResponse(
      res,
      StatusCodes.OK,
      "Berhasil mengambil laporan pemasukan penjualan kavling",
      result,
    );
  };

  getRekapPemasukan = async (req: Request, res: Response): Promise<void> => {
    const filters = withPerumahanFilter(
      req,
      getRekapPemasukanReportSchema.query.parse(
        req.query,
      ) as RekapPemasukanReportFilterDTO,
    );
    const result = await this.getRekapPemasukanReportUseCase.execute(filters);
    sendResponse(
      res,
      StatusCodes.OK,
      "Berhasil mengambil rekap pemasukan",
      result,
    );
  };

  getKeuangan = async (req: Request, res: Response): Promise<void> => {
    const result = await this.getKeuanganReportUseCase.execute(
      withPerumahanFilter(req, req.query as KeuanganReportFilterDTO),
    );
    sendResponse(
      res,
      StatusCodes.OK,
      "Berhasil mengambil laporan keuangan",
      result,
    );
  };

  getMarketing = async (req: Request, res: Response): Promise<void> => {
    const result = await this.getMarketingReportUseCase.execute(
      withPerumahanFilter(req, req.query as MarketingReportFilterDTO),
    );
    sendResponse(
      res,
      StatusCodes.OK,
      "Berhasil mengambil laporan marketing",
      result,
    );
  };

  exportMarketingExcel = async (req: Request, res: Response): Promise<void> => {
    const excelBuffer = await this.exportMarketingReportUseCase.execute(
      withPerumahanFilter(req, req.query as MarketingReportFilterDTO),
    );
    const timestamp = new Date().toISOString().slice(0, 10);
    this.sendExcel(
      res,
      excelBuffer,
      `Laporan_Marketing_${timestamp}.xlsx`,
    );
  };

  exportPenjualanExcel = async (req: Request, res: Response): Promise<void> => {
    const excelBuffer = await this.exportPenjualanReportUseCase.execute(
      withPerumahanFilter(req, req.query as PenjualanReportFilterDTO),
    );
    const timestamp = new Date().toISOString().slice(0, 10);
    this.sendExcel(res, excelBuffer, `Laporan_Penjualan_${timestamp}.xlsx`);
  };

  exportRekapPembayaranExcel = async (
    req: Request,
    res: Response,
  ): Promise<void> => {
    const filters = withPerumahanFilter(
      req,
      getRekapPembayaranReportSchema.query.parse(
        req.query,
      ) as RekapPembayaranReportFilterDTO,
    );
    const excelBuffer =
      await this.exportRekapPembayaranReportUseCase.execute(filters);
    const timestamp = new Date().toISOString().slice(0, 10);
    this.sendExcel(
      res,
      excelBuffer,
      `Laporan_Rekap_Pembayaran_${timestamp}.xlsx`,
    );
  };

  exportPemasukanPenjualanExcel = async (
    req: Request,
    res: Response,
  ): Promise<void> => {
    const filters = withPerumahanFilter(
      req,
      getPemasukanPenjualanReportSchema.query.parse(
        req.query,
      ) as PemasukanPenjualanReportFilterDTO,
    );
    const excelBuffer =
      await this.exportPemasukanPenjualanReportUseCase.execute(filters);
    const timestamp = new Date().toISOString().slice(0, 10);
    this.sendExcel(
      res,
      excelBuffer,
      `Laporan_Pemasukan_Penjualan_${timestamp}.xlsx`,
    );
  };

  exportRekapPemasukanExcel = async (
    req: Request,
    res: Response,
  ): Promise<void> => {
    const filters = withPerumahanFilter(
      req,
      getRekapPemasukanReportSchema.query.parse(
        req.query,
      ) as RekapPemasukanReportFilterDTO,
    );
    const excelBuffer =
      await this.exportRekapPemasukanReportUseCase.execute(filters);
    const timestamp = new Date().toISOString().slice(0, 10);
    this.sendExcel(
      res,
      excelBuffer,
      `Laporan_Rekap_Pemasukan_${timestamp}.xlsx`,
    );
  };

  exportKeuanganExcel = async (req: Request, res: Response): Promise<void> => {
    const excelBuffer = await this.exportKeuanganReportUseCase.execute(
      withPerumahanFilter(req, req.query as KeuanganReportFilterDTO),
    );
    const timestamp = new Date().toISOString().slice(0, 10);
    this.sendExcel(res, excelBuffer, `Laporan_Keuangan_${timestamp}.xlsx`);
  };

  exportProgressProyekExcel = async (
    req: Request,
    res: Response,
  ): Promise<void> => {
    const excelBuffer = await this.exportProgressProyekReportUseCase.execute(
      withPerumahanFilter(req, req.query as ProgressProyekReportFilterDTO),
    );
    const timestamp = new Date().toISOString().slice(0, 10);
    this.sendExcel(
      res,
      excelBuffer,
      `Laporan_Progress_Proyek_${timestamp}.xlsx`,
    );
  };
}
