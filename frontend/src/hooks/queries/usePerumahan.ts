import { useQuery } from "@tanstack/react-query";
import { perumahanService } from "../../services/perumahan.service";

export const PERUMAHAN_KEYS = {
  all: ["perumahan"] as const,
  catalog: ["perumahan", "catalog"] as const,
};

export const useGetPerumahan = () => {
  return useQuery({
    queryKey: PERUMAHAN_KEYS.all,
    queryFn: perumahanService.getAll,
  });
};

export const useGetPerumahanCatalog = () => {
  return useQuery({
    queryKey: PERUMAHAN_KEYS.catalog,
    queryFn: perumahanService.getCatalog,
    staleTime: 60_000,
  });
};
