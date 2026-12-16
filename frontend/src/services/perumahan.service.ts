import api from "../lib/axios";
import type { Perumahan } from "../types/models/perumahan";

export interface CatalogKavlingItem {
  id: number;
  blok: string;
  nomorUnit: string;
  status: 'AVAILABLE' | 'BOOKING' | 'TERJUAL' | 'HOLD';
  luasBangunan: number;
  luasTanah: number;
  namaTipe: string | null;
  hargaDasar: number;
  jenisKavling: 'PERUMAHAN' | 'RUKO';
  imageUrl: string;
}

export interface CatalogCluster {
  id: number;
  nama: string;
  alamat: string;
  logo: string;
  kavlings: CatalogKavlingItem[];
}

export const perumahanService = {
  getAll: async (): Promise<Perumahan[]> => {
    const response = await api.get("/perumahan?limit=100");
    return response.data.data.items;
  },
  getCatalog: async (): Promise<CatalogCluster[]> => {
    const response = await api.get("/perumahan/catalog");
    return response.data.data ?? [];
  },
};
