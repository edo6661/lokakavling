import { useState, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import Modal from '../shared/Modal';
import { TableSkeleton } from '../shared/Skeleton';
import type {
  DashboardDrilldownMode,
  DrilldownItem,
  PenjualanBulanCaraPembayaran,
} from '../../services/dashboard.service';
import { PENJUALAN_BULAN_CARA_OPTIONS } from '../../services/dashboard.service';
import { ChevronDown, ChevronRight } from 'lucide-react';
import { formatDate } from '../../utils/formatters';
import BuktiFileThumbnail from '../shared/BuktiFileThumbnail';

interface DashboardDrilldownModalProps {
  isOpen: boolean;
  onClose: () => void;
  title: string;
  items: DrilldownItem[];
  isLoading: boolean;
  mode?: DashboardDrilldownMode;
  entityLabel?: string;
  emptyMessage?: string;
  onItemClick?: (item: DrilldownItem) => void;
  onViewAll?: () => void;
  viewAllLabel?: string;
  penjualanBulanCara?: PenjualanBulanCaraPembayaran;
  onPenjualanBulanCaraChange?: (cara: PenjualanBulanCaraPembayaran) => void;
}

export default function DashboardDrilldownModal({
  isOpen,
  onClose,
  title,
  items,
  isLoading,
  mode = 'default',
  entityLabel = 'item',
  emptyMessage = 'Tidak ada item untuk filter ini',
  onItemClick,
  onViewAll,
  viewAllLabel = 'Lihat semua',
  penjualanBulanCara,
  onPenjualanBulanCaraChange,
}: DashboardDrilldownModalProps) {
  const { t } = useTranslation('dashboard');
  const [previewImage, setPreviewImage] = useState<string | null>(null);
  const isPendapatan = mode === 'pendapatan';

  const handleClose = () => {
    setPreviewImage(null);
    onClose();
  };

  const isPenjualanTable =
    !isPendapatan &&
    (penjualanBulanCara !== undefined ||
      items.some((item) => item.tanggalBooking !== undefined));

  const pembayaranHeaderCell =
    penjualanBulanCara && onPenjualanBulanCaraChange ? (
      <th className="px-2 py-2 whitespace-nowrap">
        <div className="relative inline-flex items-center max-w-full">
          <select
            value={penjualanBulanCara}
            onChange={(event) =>
              onPenjualanBulanCaraChange(event.target.value as PenjualanBulanCaraPembayaran)
            }
            onClick={(event) => event.stopPropagation()}
            aria-label="Filter skema pembayaran"
            className="appearance-none w-full min-w-[108px] max-w-[140px] pl-2 pr-6 py-1 text-[10px] font-bold text-slate-600 uppercase tracking-wide bg-white border border-slate-200 rounded-lg cursor-pointer hover:border-blue-300 hover:text-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-400"
          >
            {PENJUALAN_BULAN_CARA_OPTIONS.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </select>
          <ChevronDown
            size={12}
            className="absolute right-1.5 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none"
            aria-hidden
          />
        </div>
      </th>
    ) : (
      <th className="px-3 py-2">Pembayaran</th>
    );

  const penjualanTableHead = (
    <thead>
      <tr className="bg-slate-50 border-b border-slate-100 text-[10px] font-bold text-slate-500 uppercase tracking-wide">
        <th className="px-3 py-2 w-8">#</th>
        <th className="px-3 py-2">Customer</th>
        <th className="px-3 py-2">Kavling</th>
        <th className="px-3 py-2 whitespace-nowrap">Booking Fee</th>
        {pembayaranHeaderCell}
        <th className="px-3 py-2">Agent</th>
        <th className="px-3 py-2 text-right">Harga</th>
        {onItemClick && <th className="px-2 py-2 w-8" aria-hidden />}
      </tr>
    </thead>
  );

  const penjualanTableShell = (body: ReactNode) => (
    <div className="overflow-x-auto border border-slate-100 rounded-xl">
      <table className="w-full text-left text-[12px]">
        {penjualanTableHead}
        {body}
      </table>
    </div>
  );

  const formatBookingFeeDate = (item: DrilldownItem) => {
    if (item.tanggalBayarBookingFee) return formatDate(item.tanggalBayarBookingFee);
    if (item.bookingFeeLunas === false) return 'Belum lunas';
    return '—';
  };

  const handleRowClick = (item: DrilldownItem) => {
    if (!isPendapatan && onItemClick) onItemClick(item);
  };

  const handleRowKeyDown = (event: React.KeyboardEvent, item: DrilldownItem) => {
    if (isPendapatan || !onItemClick) return;
    if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault();
      onItemClick(item);
    }
  };

  return (
    <>
      <Modal isOpen={isOpen} onClose={handleClose} title={title} size="lg">
        {isLoading ? (
          <div>
            {isPenjualanTable && penjualanBulanCara ? (
              <div className="mb-4">{penjualanTableShell(null)}</div>
            ) : null}
            <TableSkeleton rows={4} cols={4} />
          </div>
        ) : items.length > 0 ? (
          <div>
            <div className="flex items-center justify-between mb-4">
              <span className="text-[11px] text-[#52605C] font-semibold">
                {t('drilldown.foundCount', { count: items.length, entity: entityLabel })}
                {items.length >= 50 ? t('drilldown.top50') : ''}
              </span>
              {!isPendapatan && onItemClick && (
                <span className="text-[11px] text-[#14332D] font-bold px-2.5 py-1 bg-[#E6EFEA] rounded-full">
                  {t('drilldown.clickRowHint')}
                </span>
              )}
            </div>

            {isPenjualanTable ? (
              penjualanTableShell(
                <tbody>
                  {items.map((item, idx) => (
                    <tr
                      key={item.id}
                      role={onItemClick ? 'button' : undefined}
                      tabIndex={onItemClick ? 0 : undefined}
                      onClick={() => handleRowClick(item)}
                      onKeyDown={(event) => handleRowKeyDown(event, item)}
                      className={`border-b border-slate-50 last:border-0 transition-colors ${
                        onItemClick
                          ? 'hover:bg-blue-50/50 cursor-pointer group focus:outline-none focus-visible:bg-blue-50/60'
                          : ''
                      }`}
                    >
                      <td className="px-3 py-2 text-slate-300 font-black tabular-nums">{idx + 1}</td>
                      <td className="px-3 py-2 font-semibold text-slate-900 max-w-[140px] truncate">
                        {item.label}
                      </td>
                      <td className="px-3 py-2 text-slate-500 max-w-[120px] truncate">
                        {item.sublabel?.replace(/^Blok /, '') ?? '—'}
                      </td>
                      <td className="px-3 py-2 text-slate-600 whitespace-nowrap tabular-nums">
                        {formatBookingFeeDate(item)}
                      </td>
                      <td className="px-3 py-2 text-slate-700 font-medium whitespace-nowrap">
                        {item.caraPembayaranLabel ?? '—'}
                      </td>
                      <td className="px-3 py-2 text-blue-600 font-medium max-w-[100px] truncate">
                        {item.agentNama || '—'}
                      </td>
                      <td className="px-3 py-2 text-right font-bold text-slate-900 whitespace-nowrap tabular-nums">
                        {item.value ?? '—'}
                      </td>
                      {onItemClick && (
                        <td className="px-2 py-2">
                          <ChevronRight
                            size={14}
                            className="text-slate-300 group-hover:text-blue-500 transition-colors"
                          />
                        </td>
                      )}
                    </tr>
                  ))}
                </tbody>,
              )
            ) : (
            <div className="space-y-2">
              {items.map((item, idx) => (
                <div
                  key={item.id}
                  role={!isPendapatan && onItemClick ? 'button' : undefined}
                  tabIndex={!isPendapatan && onItemClick ? 0 : undefined}
                  onClick={() => !isPendapatan && onItemClick?.(item)}
                  onKeyDown={(event) => {
                    if (isPendapatan || !onItemClick) return;
                    if (event.key === 'Enter' || event.key === ' ') {
                      event.preventDefault();
                      onItemClick(item);
                    }
                  }}
                  className={`px-4 py-3 bg-white rounded-xl border border-slate-100 transition-all ${
                    isPendapatan
                      ? 'hover:border-emerald-200 hover:bg-emerald-50/20'
                      : onItemClick
                        ? 'hover:border-blue-200 hover:bg-blue-50/30 hover:shadow-sm cursor-pointer group focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-400/60'
                        : ''
                  }`}
                >
                  <div className="flex items-start gap-3">
                    <span className="text-[11px] font-black text-slate-300 w-5 text-center shrink-0 pt-0.5">
                      {idx + 1}
                    </span>

                    <div className="flex-1 min-w-0">
                      <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-2">
                        <div className="min-w-0">
                          <p className="font-bold text-slate-900 text-[13px] truncate">
                            {item.label}
                          </p>
                          {item.sublabel && (
                            <p className="text-[11px] text-slate-400 truncate mt-0.5 font-medium">
                              {item.sublabel}
                            </p>
                          )}
                          {isPendapatan && item.pembayaran && (
                            <p className="text-[11px] text-emerald-700 font-semibold mt-1">
                              {item.pembayaran}
                            </p>
                          )}
                          {isPendapatan && item.tanggalBayar && (
                            <p className="text-[10px] text-slate-500 mt-1 font-medium">
                              Tanggal bayar: {formatDate(item.tanggalBayar)}
                            </p>
                          )}
                        </div>

                        <div className="flex items-center gap-2 shrink-0">
                          {item.value && (
                            <p className="text-[13px] font-black text-slate-900 whitespace-nowrap">
                              {item.value}
                            </p>
                          )}
                          {!isPendapatan && item.status && (
                            <span className="text-[10px] font-bold text-slate-500 bg-slate-100 px-2 py-0.5 rounded-lg tracking-wide">
                              {item.status}
                            </span>
                          )}
                          {!isPendapatan && (
                            <ChevronRight
                              size={14}
                              className="text-slate-300 group-hover:text-blue-500 group-hover:translate-x-0.5 transition-all"
                            />
                          )}
                        </div>
                      </div>

                      {isPendapatan && (
                        <div className="mt-3 pt-3 border-t border-slate-100">
                          <p className="text-[9px] font-black text-slate-400 uppercase tracking-[0.15em] mb-2">
                            Bukti Pembayaran
                          </p>
                          {item.buktiUrls && item.buktiUrls.length > 0 ? (
                            <div className="flex flex-wrap gap-2">
                              {item.buktiUrls.map((url, buktiIdx) => (
                                <BuktiFileThumbnail
                                  key={`${item.id}-bukti-${buktiIdx}`}
                                  url={url}
                                  onClick={() => setPreviewImage(url)}
                                  className="w-16 h-12"
                                />
                              ))}
                            </div>
                          ) : (
                            <span className="text-[11px] text-slate-400 italic">
                              Tidak ada bukti diunggah
                            </span>
                          )}
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              ))}
            </div>
            )}

            {onViewAll && (
              <div className="mt-5 pt-4 border-t border-slate-100 flex justify-end">
                <button
                  type="button"
                  onClick={onViewAll}
                  className="px-4 py-2 text-[11px] font-bold text-blue-600 bg-blue-50 hover:bg-blue-100 rounded-xl transition-colors"
                >
                  {viewAllLabel} →
                </button>
              </div>
            )}
          </div>
        ) : (
          <div>
            <div className="flex items-center justify-between mb-4">
              <span className="text-[11px] text-slate-400 font-semibold">
                0 {entityLabel} ditemukan
              </span>
            </div>
            {isPenjualanTable && penjualanBulanCara ? (
              <div className="mb-4">{penjualanTableShell(null)}</div>
            ) : null}
            <div className="py-14 flex flex-col items-center justify-center text-center">
            <div className="w-14 h-14 rounded-2xl bg-slate-50 flex items-center justify-center mb-3">
              <span className="text-2xl">🔍</span>
            </div>
            <p className="text-slate-700 text-[14px] font-bold">Tidak ada data</p>
            <p className="text-slate-400 text-[12px] mt-1 font-medium">{emptyMessage}</p>
            {onViewAll && (
              <button
                type="button"
                onClick={onViewAll}
                className="mt-4 px-4 py-2 text-[11px] font-bold text-blue-600 bg-blue-50 hover:bg-blue-100 rounded-xl transition-colors"
              >
                {viewAllLabel} →
              </button>
            )}
          </div>
          </div>
        )}
      </Modal>

      <Modal
        isOpen={!!previewImage}
        onClose={() => setPreviewImage(null)}
        title="Bukti Transfer"
      >
        {previewImage && (
          <div className="flex flex-col items-center">
            <div className="relative w-full flex justify-center bg-slate-100 rounded-2xl p-2 border border-slate-200 shadow-inner">
              {previewImage.split('?')[0].toLowerCase().endsWith('.pdf') ||
              previewImage.includes('application/pdf') ? (
                <iframe
                  src={previewImage}
                  className="w-full h-[60vh] rounded-lg border-none"
                  title="PDF Preview"
                />
              ) : (
                <img
                  src={previewImage}
                  alt="Preview Bukti Transfer"
                  className="max-w-full max-h-[60vh] rounded-lg shadow-xl object-contain"
                />
              )}
            </div>
            <div className="mt-6 flex gap-3">
              <a
                href={previewImage}
                target="_blank"
                rel="noreferrer"
                className="px-6 py-2.5 bg-white border border-slate-200 text-slate-700 rounded-xl font-bold text-xs uppercase tracking-widest hover:bg-slate-50 transition-all"
              >
                Buka Tab Baru
              </a>
              <button
                type="button"
                onClick={() => setPreviewImage(null)}
                className="px-10 py-2.5 bg-black text-white rounded-xl font-bold text-xs uppercase tracking-widest hover:bg-slate-800 transition-all cursor-pointer shadow-md"
              >
                Tutup
              </button>
            </div>
          </div>
        )}
      </Modal>
    </>
  );
}
