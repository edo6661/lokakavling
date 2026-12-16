import api from '../lib/axios';
import type {
  SpkKasbonTargetTermin,
  SpkPembayaranJenis,
  SpkPembayaranStatus,
  SpkTerminPembayaranJenis,
} from '../utils/spkPembayaran';

export interface SpkPembayaranKasbonBarisData {
  id: number;
  spkPembayaranId: number;
  namaSupplier: string;
  keterangan: string;
  tanggalPo: string;
  nominal: number;
  fotoBon: string | null;
}

export interface SpkPembayaranUpahBarisData {
  id: number;
  spkPembayaranId: number;
  tukangId: number | null;
  nik: string;
  nama: string;
  nominal: number;
  sudahMenikah?: boolean | null;
  jumlahAnak?: number | null;
}

export interface SpkPembayaranData {
  id: number;
  spkId: number;
  jenis: SpkPembayaranJenis;
  nominal: number;
  keterangan: string | null;
  tanggalPo: string | null;
  tanggalDari: string | null;
  tanggalSampai: string | null;
  mengurangiTermin: SpkKasbonTargetTermin | null;
  upahBaris?: SpkPembayaranUpahBarisData[];
  kasbonBaris?: SpkPembayaranKasbonBarisData[];
  status: SpkPembayaranStatus;
  buktiPembayaran: string | null;
  buktiPembayaranList?: string[] | null;
  dokumenInvoice: string | null;
  dokumenMaterial: string | null;
  dokumenBeritaAcara: string | null;
  dokumenProgressSpk: string | null;
  tanggalPembayaran: string | null;
  bsiCmsDilaporkan: boolean;
  bsiCmsDilaporkanAt: string | null;
  diajukanOlehId: number;
  disetujuiOlehId: number | null;
  tanggalDisetujui: string | null;
  dibayarOlehId: number | null;
  diajukanOleh: { id: number; username: string };
  disetujuiOleh: { id: number; username: string } | null;
  dibayarOleh: { id: number; username: string } | null;
  createdAt: string;
  updatedAt: string;
  isMandorSendiri?: boolean;
  mandorRekeningId?: number | null;
  mandorRekening?: {
    id: number;
    label?: string | null;
    namaBank: string;
    noRekening: string;
    atasNamaRekening: string;
    isDefault?: boolean;
  } | null;
  spk?: {
    id: number;
    noSpk: string;
    judulPekerjaan: string;
    nilaiKontrak: number;
    bankRekeningPt: {
      id: number;
      namaBank: string;
      noRekening: string;
      atasNama: string;
    } | null;
    mandor: {
      id: number;
      username: string;
      namaBank: string;
      noRekening: string;
      atasNamaRekening: string;
    };
  };
}

export interface SpkPembayaranListParams {
  page?: number;
  limit?: number;
  status?: SpkPembayaranStatus | 'ALL';
  jenis?: 'UPAH' | 'KASBON';
  search?: string;
  bankRekeningPtId?: number;
  bulan?: number;
  tahun?: number;
}

export interface SpkPembayaranUpahBarisBody {
  tukangId?: number | null;
  nik: string;
  nama: string;
  sudahMenikah: boolean;
  jumlahAnak: number;
}

export interface SpkPembayaranKasbonBarisBody {
  namaSupplier: string;
  keterangan: string;
  tanggalPo: string;
  nominal: number;
  fotoBon?: string | null;
}

export interface SpkPembayaranDokumenBody {
  dokumenInvoice?: string;
  dokumenMaterial?: string;
  dokumenBeritaAcara?: string;
  dokumenProgressSpk?: string;
}

export type CreateSpkPembayaranBody =
  | ({ jenis: SpkTerminPembayaranJenis; mandorRekeningId?: number } & SpkPembayaranDokumenBody)
  | ({ jenis: 'KASBON'; kasbonBaris: SpkPembayaranKasbonBarisBody[]; mandorRekeningId?: number; isMandorSendiri?: boolean } & SpkPembayaranDokumenBody)
  | ({
      jenis: 'KASBON';
      keterangan: string;
      nominal: number;
      tanggalPo: string;
      mandorRekeningId?: number;
      isMandorSendiri?: boolean;
    } & SpkPembayaranDokumenBody)
  | ({
      jenis: 'UPAH';
      tanggalDari: string;
      tanggalSampai: string;
      baris: SpkPembayaranUpahBarisBody[];
      upahNominal: number;
      mandorRekeningId?: number;
    } & SpkPembayaranDokumenBody);

export type UpdateSpkKasbonBody =
  | { kasbonBaris: SpkPembayaranKasbonBarisBody[] }
  | { keterangan: string; nominal: number; tanggalPo: string };

export interface SaveSpkKasbonDraftBody {
  kasbonBaris: SpkPembayaranKasbonBarisBody[];
}

export interface UpdateSpkUpahBody {
  tanggalDari: string;
  tanggalSampai: string;
  baris: SpkPembayaranUpahBarisBody[];
  upahNominal: number;
}

export const spkPembayaranService = {
  getBySpkId: async (spkId: number): Promise<SpkPembayaranData[]> => {
    const response = await api.get(`/spk-pembayaran/spk/${spkId}`);
    return response.data.data;
  },

  getKasbonDraft: async (spkId: number): Promise<SpkPembayaranData | null> => {
    const response = await api.get(`/spk-pembayaran/spk/${spkId}/kasbon-draft`);
    return response.data.data as SpkPembayaranData | null;
  },

  saveKasbonDraft: async (spkId: number, body: SaveSpkKasbonDraftBody) => {
    const response = await api.put(`/spk-pembayaran/spk/${spkId}/kasbon-draft`, body);
    return response.data.data as SpkPembayaranData;
  },

  submitKasbonDraft: async (
    spkId: number,
    body?: { mandorRekeningId?: number; dokumenInvoice: string; dokumenMaterial: string },
  ) => {
    const response = await api.post(`/spk-pembayaran/spk/${spkId}/kasbon-draft/submit`, body ?? {});
    return response.data.data as SpkPembayaranData;
  },

  getPaginated: async (params: SpkPembayaranListParams = {}) => {
    const response = await api.get('/spk-pembayaran', { params });
    return response.data.data as {
      items: SpkPembayaranData[];
      meta: {
        page: number;
        limit: number;
        totalItems: number;
        totalPages: number;
        hasNextPage: boolean;
        hasPrevPage: boolean;
      };
    };
  },

  uploadFotoBon: async (file: File): Promise<string> => {
    const formData = new FormData();
    formData.append('foto_bon', file);
    const response = await api.post('/spk-pembayaran/upload-foto-bon', formData, {
      headers: { 'Content-Type': 'multipart/form-data' },
    });
    return (response.data.data as { fotoBon: string }).fotoBon;
  },

  uploadDokumenPengajuan: async (file: File): Promise<string> => {
    const formData = new FormData();
    formData.append('dokumen_pengajuan', file);
    const response = await api.post('/spk-pembayaran/upload-dokumen-pengajuan', formData, {
      headers: { 'Content-Type': 'multipart/form-data' },
    });
    return (response.data.data as { dokumenUrl: string }).dokumenUrl;
  },

  createRequest: async (spkId: number, body: CreateSpkPembayaranBody) => {
    const response = await api.post(`/spk-pembayaran/spk/${spkId}`, body);
    return response.data.data as SpkPembayaranData;
  },

  updateKasbon: async (id: number, body: UpdateSpkKasbonBody) => {
    const response = await api.patch(`/spk-pembayaran/${id}/kasbon`, body);
    return response.data.data as SpkPembayaranData;
  },

  updateUpah: async (id: number, body: UpdateSpkUpahBody) => {
    const response = await api.patch(`/spk-pembayaran/${id}/upah`, body);
    return response.data.data as SpkPembayaranData;
  },

  bayar: async (id: number, files: File[], tanggalPembayaran?: string) => {
    const formData = new FormData();
    files.forEach((file) => formData.append('buktiPembayaran', file));
    if (tanggalPembayaran) {
      formData.append('tanggalPembayaran', tanggalPembayaran);
    }
    const response = await api.patch(`/spk-pembayaran/${id}/bayar`, formData, {
      headers: { 'Content-Type': 'multipart/form-data' },
    });
    return response.data.data as SpkPembayaranData;
  },

  addBukti: async (id: number, files: File[]) => {
    const formData = new FormData();
    files.forEach((file) => formData.append('buktiPembayaran', file));
    const response = await api.patch(`/spk-pembayaran/${id}/bukti`, formData, {
      headers: { 'Content-Type': 'multipart/form-data' },
    });
    return response.data.data as SpkPembayaranData;
  },

  removeBukti: async (id: number, buktiUrl: string) => {
    const response = await api.delete(`/spk-pembayaran/${id}/bukti`, {
      data: { buktiUrl },
    });
    return response.data.data as SpkPembayaranData;
  },

  deletePengurangan: async (id: number) => {
    await api.delete(`/spk-pembayaran/${id}`);
  },

  setBsiCmsDilaporkan: async (ids: number[], dilaporkan: boolean) => {
    const response = await api.patch('/spk-pembayaran/bsi-cms-dilaporkan', {
      ids,
      dilaporkan,
    });
    return response.data.data as SpkPembayaranData[];
  },

  approve: async (id: number) => {
    const response = await api.patch(`/spk-pembayaran/${id}/approve`);
    return response.data.data as SpkPembayaranData;
  },

  reject: async (id: number, catatanPenolakan: string) => {
    await api.patch(`/spk-pembayaran/${id}/reject`, { catatanPenolakan });
  },
};
