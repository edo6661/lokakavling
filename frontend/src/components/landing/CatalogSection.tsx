import { useMemo, useState } from 'react';
import { ArrowRight, Building2, Home, MapPin } from 'lucide-react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { useGetPerumahanCatalog } from '../../hooks/queries/usePerumahan';
import type { CatalogCluster, CatalogKavlingItem } from '../../services/perumahan.service';
import { formatCurrencyIdr } from '../../utils/i18nFormatters';

const STATUS_STYLE: Record<CatalogKavlingItem['status'], string> = {
  AVAILABLE: 'border-[#B8DFCA] bg-[#E8F5EE] text-[#1B6B4F]',
  BOOKING: 'border-[#F3D4A8] bg-[#FEF4E6] text-[#9E5810]',
  TERJUAL: 'border-[#BDD6EA] bg-[#EAF2F8] text-[#23537D]',
  HOLD: 'border-[#D7D2C7] bg-[#EFECE5] text-[#4E5753]',
};

const FALLBACK_CATALOG: CatalogCluster[] = [
  {
    id: 1,
    nama: 'LokaKavling Residence',
    alamat: 'Jl. Raya Cibubur Km. 8, Bogor',
    logo: '/uploads/seed/public/logo-residence.png',
    kavlings: [
      {
        id: 1,
        blok: 'A',
        nomorUnit: '01',
        status: 'TERJUAL',
        luasBangunan: 36,
        luasTanah: 60,
        namaTipe: 'Ansara 36/60',
        hargaDasar: 485_000_000,
        jenisKavling: 'PERUMAHAN',
        imageUrl: '/uploads/seed/public/kavling-ansara-36.jpg',
      },
      {
        id: 3,
        blok: 'A',
        nomorUnit: '03',
        status: 'BOOKING',
        luasBangunan: 48,
        luasTanah: 72,
        namaTipe: 'Asvara 48/72',
        hargaDasar: 635_000_000,
        jenisKavling: 'PERUMAHAN',
        imageUrl: '/uploads/seed/public/kavling-asvara-48.jpg',
      },
      {
        id: 4,
        blok: 'A',
        nomorUnit: '04',
        status: 'AVAILABLE',
        luasBangunan: 36,
        luasTanah: 60,
        namaTipe: 'Ansara 36/60',
        hargaDasar: 490_000_000,
        jenisKavling: 'PERUMAHAN',
        imageUrl: '/uploads/seed/public/kavling-ansara-36.jpg',
      },
      {
        id: 7,
        blok: 'B',
        nomorUnit: '03',
        status: 'AVAILABLE',
        luasBangunan: 73,
        luasTanah: 105,
        namaTipe: 'Aruna 73/105',
        hargaDasar: 980_000_000,
        jenisKavling: 'PERUMAHAN',
        imageUrl: '/uploads/seed/public/kavling-aruna-73.jpg',
      },
      {
        id: 9,
        blok: 'R',
        nomorUnit: '01',
        status: 'AVAILABLE',
        luasBangunan: 90,
        luasTanah: 60,
        namaTipe: 'Ruko Loka 90/60',
        hargaDasar: 1_250_000_000,
        jenisKavling: 'RUKO',
        imageUrl: '/uploads/seed/public/kavling-ruko-90.jpg',
      },
    ],
  },
];

export function CatalogSection() {
  const { t } = useTranslation('landing');
  const { data: apiClusters, isLoading, isError } = useGetPerumahanCatalog();
  const clusters = apiClusters && apiClusters.length > 0 ? apiClusters : FALLBACK_CATALOG;
  const [selectedClusterId, setSelectedClusterId] = useState<number | null>(null);

  const activeCluster = useMemo(() => {
    if (selectedClusterId != null) {
      const match = clusters.find((c) => c.id === selectedClusterId);
      if (match) return match;
    }
    return clusters[0];
  }, [clusters, selectedClusterId]);

  const blocks = useMemo(() => {
    const grouped = new Map<string, CatalogKavlingItem[]>();
    for (const k of activeCluster?.kavlings ?? []) {
      const list = grouped.get(k.blok) ?? [];
      list.push(k);
      grouped.set(k.blok, list);
    }
    return Array.from(grouped.entries());
  }, [activeCluster]);

  const availableCount = useMemo(
    () => (activeCluster?.kavlings ?? []).filter((k) => k.status === 'AVAILABLE').length,
    [activeCluster],
  );

  const featuredUnits = useMemo(() => {
    const list = activeCluster?.kavlings ?? [];
    const sorted = [...list].sort((a, b) => {
      const order = { AVAILABLE: 0, BOOKING: 1, HOLD: 2, TERJUAL: 3 };
      return order[a.status] - order[b.status];
    });
    return sorted.slice(0, 6);
  }, [activeCluster]);

  return (
    <section id="katalog" className="border-b border-[#E2DDD3] bg-white py-16 sm:py-20">
      <div className="mx-auto max-w-6xl px-4 sm:px-6">
        <div className="flex flex-col justify-between gap-6 md:flex-row md:items-end">
          <div className="max-w-2xl">
            <h2
              className="text-2xl font-bold tracking-[-0.025em] text-[#16221F] sm:text-3xl"
              style={{ fontFamily: 'var(--font-heading)' }}
            >
              {t('catalog.title')}
            </h2>
            <p className="mt-3 text-base leading-relaxed text-[#52605C]">
              {t('catalog.subtitle')}
            </p>
          </div>

          <div
            role="group"
            aria-label={t('catalog.clusterLabel')}
            className="inline-flex flex-wrap gap-2"
          >
            {clusters.map((cluster) => {
              const isSelected = activeCluster?.id === cluster.id;
              return (
                <button
                  key={cluster.id}
                  type="button"
                  onClick={() => setSelectedClusterId(cluster.id)}
                  className={`inline-flex items-center gap-2 rounded-full border px-4 py-2 text-sm font-semibold transition-colors cursor-pointer ${
                    isSelected
                      ? 'border-[#14332D] bg-[#14332D] text-[#F6F4EF]'
                      : 'border-[#E2DDD3] bg-[#F6F4EF] text-[#16221F] hover:bg-[#EFECE5]'
                  }`}
                >
                  <Building2 className="size-4 shrink-0" aria-hidden="true" />
                  {cluster.nama}
                </button>
              );
            })}
          </div>
        </div>

        {isError && (
          <p className="mt-4 text-xs text-[#9E5810]">{t('catalog.error')}</p>
        )}

        {activeCluster && (
          <div className="mt-8 rounded-[14px] border border-[#E2DDD3] bg-[#F6F4EF] p-5 sm:p-6">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#E2DDD3] pb-4">
              <div>
                <h3 className="text-base font-bold text-[#16221F]">{t('catalog.sitePlanTitle')}</h3>
                <p className="mt-0.5 flex items-center gap-1.5 text-xs text-[#52605C]">
                  <MapPin className="size-3.5 shrink-0 text-[#C87D32]" aria-hidden="true" />
                  {activeCluster.alamat}
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <span className="rounded-full border border-[#B8DFCA] bg-[#E8F5EE] px-3 py-1 text-xs font-semibold text-[#1B6B4F] tabular-nums">
                  {t('catalog.unitsAvailable', { count: availableCount })}
                </span>
              </div>
            </div>

            {isLoading ? (
              <div className="mt-4 grid gap-3 sm:grid-cols-3">
                {[1, 2, 3].map((i) => (
                  <div key={i} className="h-20 animate-pulse rounded-[10px] bg-[#EFECE5]" />
                ))}
              </div>
            ) : blocks.length === 0 ? (
              <p className="mt-4 text-sm text-[#52605C]">{t('catalog.empty')}</p>
            ) : (
              <div className="mt-4 grid gap-4 md:grid-cols-3">
                {blocks.map(([blockName, units]) => (
                  <div
                    key={blockName}
                    className="rounded-[10px] border border-[#E2DDD3] bg-white p-3.5"
                  >
                    <p className="mb-2.5 text-xs font-bold uppercase tracking-wider text-[#52605C]">
                      {t('catalog.blockLabel', { block: blockName })}
                    </p>
                    <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
                      {units.map((unit) => (
                        <div
                          key={unit.id}
                          className={`rounded-[8px] border px-2.5 py-2 text-xs ${STATUS_STYLE[unit.status]}`}
                        >
                          <div className="flex items-center justify-between font-mono font-bold">
                            <span>{unit.blok}-{unit.nomorUnit}</span>
                          </div>
                          <div className="mt-0.5 truncate text-[11px] font-medium opacity-90">
                            {t(`catalog.status.${unit.status}`)}
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        <div className="mt-8 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {featuredUnits.map((unit) => (
            <article
              key={unit.id}
              className="flex flex-col overflow-hidden rounded-[14px] border border-[#E2DDD3] bg-white transition-colors hover:border-[#C9C2B4]"
            >
              <div className="relative aspect-[16/10] w-full overflow-hidden bg-[#EFECE5]">
                <img
                  src={unit.imageUrl}
                  alt={`${unit.namaTipe || `${unit.blok}-${unit.nomorUnit}`}`}
                  loading="lazy"
                  onError={(e) => {
                    e.currentTarget.style.display = 'none';
                  }}
                  className="h-full w-full object-cover"
                />
                <span
                  className={`absolute top-3 left-3 inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-semibold ${STATUS_STYLE[unit.status]}`}
                >
                  {t(`catalog.status.${unit.status}`)}
                </span>
                <span className="absolute top-3 right-3 inline-flex items-center gap-1 rounded-full border border-[#E2DDD3] bg-white/95 px-2.5 py-0.5 font-mono text-xs font-semibold text-[#16221F]">
                  <Home className="size-3 text-[#C87D32]" aria-hidden="true" />
                  {unit.blok}-{unit.nomorUnit}
                </span>
              </div>

              <div className="flex flex-1 flex-col justify-between p-5">
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="text-base font-bold text-[#16221F]">
                      {unit.namaTipe || `Unit ${unit.blok}-${unit.nomorUnit}`}
                    </h3>
                    <span className="text-xs font-medium text-[#52605C]">
                      {t(`catalog.type.${unit.jenisKavling}`)}
                    </span>
                  </div>
                  <p className="mt-1.5 text-xs text-[#52605C] tabular-nums">
                    {t('catalog.buildingArea', { area: unit.luasBangunan })} &bull;{' '}
                    {t('catalog.landArea', { area: unit.luasTanah })}
                  </p>
                </div>

                <div className="mt-4 flex items-end justify-between border-t border-[#EFECE5] pt-4">
                  <div>
                    <p className="text-[11px] font-medium text-[#52605C]">
                      {t('catalog.startingFrom')}
                    </p>
                    <p className="text-base font-bold text-[#14332D] tabular-nums">
                      {formatCurrencyIdr(unit.hargaDasar)}
                    </p>
                  </div>
                  <Link
                    to="/login"
                    className="inline-flex items-center gap-1 text-xs font-semibold text-[#14332D] hover:text-[#C87D32]"
                  >
                    {t('catalog.viewAllUnits')}
                    <ArrowRight className="size-3.5" aria-hidden="true" />
                  </Link>
                </div>
              </div>
            </article>
          ))}
        </div>
      </div>
    </section>
  );
}
