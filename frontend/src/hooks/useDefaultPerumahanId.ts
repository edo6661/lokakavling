import { useMemo } from 'react';
import { useAuth } from '../context/AuthContext';
import { useGetPerumahan } from './queries/usePerumahan';
import { resolveDefaultPerumahanId } from '../constants/perumahan';

export function useDefaultPerumahanId() {
  const { selectedPerumahan } = useAuth();
  const { data: perumahanList = [], isLoading } = useGetPerumahan();
  const perumahanId = useMemo(() => {
    if (selectedPerumahan?.id != null) {
      const parsed = Number(selectedPerumahan.id);
      if (Number.isFinite(parsed) && parsed > 0) return parsed;
    }
    return resolveDefaultPerumahanId(perumahanList);
  }, [selectedPerumahan?.id, perumahanList]);

  return {
    perumahanId,
    isLoading: isLoading && perumahanList.length === 0 && !selectedPerumahan,
  };
}
