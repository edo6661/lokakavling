import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import Modal from '../shared/Modal';
import FilePreviewModal from '../shared/FilePreviewModal';
import BuktiFileThumbnail from '../shared/BuktiFileThumbnail';
import type { PemasukanTerbayarDetail } from '../../services/report.service';
import { formatDate, formatTanpaDesimal } from '../../utils/formatters';
import { getTagihanFileBuktiList } from '../../utils/tagihanBukti';

type DetailWithCustomer = PemasukanTerbayarDetail & {
  customerNama?: string;
  kavlingLabel?: string;
  noTransaksi?: string;
};

type PembayaranTerbayarModalProps = {
  isOpen: boolean;
  onClose: () => void;
  details: DetailWithCustomer[];
  customerNama?: string;
  kavlingLabel?: string;
  jenisPembayaran?: string;
  /** Tampilkan customer/kavling per baris (untuk ringkasan agregat). */
  showCustomerPerItem?: boolean;
};

const PembayaranTerbayarModal = ({
  isOpen,
  onClose,
  details,
  customerNama,
  kavlingLabel,
  jenisPembayaran,
  showCustomerPerItem = false,
}: PembayaranTerbayarModalProps) => {
  const { t } = useTranslation('laporan');
  const [previewImage, setPreviewImage] = useState<string | null>(null);

  if (!isOpen || details.length === 0) return null;

  const handleClose = () => {
    setPreviewImage(null);
    onClose();
  };

  const totalNominal = details.reduce((sum, item) => sum + item.nominal, 0);

  return (
    <>
      <Modal
        isOpen={isOpen}
        onClose={handleClose}
        title={`${t('modal.paymentDetailTitle')}${jenisPembayaran ? ` — ${jenisPembayaran}` : ''}`}
        size="lg"
      >
        <div className="space-y-3">
          {!showCustomerPerItem && (customerNama || kavlingLabel) && (
            <p className="text-xs text-[#52605C]">
              {customerNama && <span className="font-bold text-[#16221F]">{customerNama}</span>}
              {customerNama && kavlingLabel && ' · '}
              {kavlingLabel && <span>{t('common.plot')} {kavlingLabel}</span>}
            </p>
          )}

          <div className="overflow-auto custom-scrollbar max-h-[65vh] rounded-[12px] border border-[#E2DDD3]">
            <table className="w-full text-xs border-collapse min-w-[640px]">
              <thead>
                <tr className="border-b border-[#E2DDD3] bg-[#EFECE5]/60">
                  {showCustomerPerItem && (
                    <>
                      <th className="py-2.5 px-3 text-left font-bold text-[#52605C] text-[10px] uppercase tracking-wider">
                        {t('common.customer')}
                      </th>
                      <th className="py-2.5 px-3 text-left font-bold text-[#52605C] text-[10px] uppercase tracking-wider">
                        {t('common.plot')}
                      </th>
                    </>
                  )}
                  <th className="py-2.5 px-3 text-left font-bold text-[#52605C] text-[10px] uppercase tracking-wider">
                    {t('modal.payment')}
                  </th>
                  <th className="py-2.5 px-3 text-right font-bold text-[#52605C] text-[10px] uppercase tracking-wider">
                    {t('common.amount')}
                  </th>
                  <th className="py-2.5 px-3 text-left font-bold text-[#52605C] text-[10px] uppercase tracking-wider">
                    {t('modal.dueDate')}
                  </th>
                  <th className="py-2.5 px-3 text-left font-bold text-[#52605C] text-[10px] uppercase tracking-wider">
                    {t('modal.paidDate')}
                  </th>
                  <th className="py-2.5 px-3 text-left font-bold text-[#52605C] text-[10px] uppercase tracking-wider">
                    {t('modal.proof')}
                  </th>
                </tr>
              </thead>
              <tbody>
                {details.map((detail, index) => {
                  const buktiList = getTagihanFileBuktiList(detail);
                  return (
                    <tr
                      key={`${detail.tagihanId}-${index}`}
                      className="border-b border-slate-50 align-top hover:bg-slate-50/60"
                    >
                      {showCustomerPerItem && (
                        <>
                          <td className="py-2 px-3 font-semibold text-slate-800 whitespace-nowrap">
                            {detail.customerNama ?? '-'}
                          </td>
                          <td className="py-2 px-3 text-slate-600 whitespace-nowrap">
                            {detail.kavlingLabel ?? '-'}
                          </td>
                        </>
                      )}
                      <td className="py-2 px-3 text-slate-800">
                        <p className="font-semibold">{detail.pembayaran}</p>
                       
                      </td>
                      <td className="py-2 px-3 text-right font-semibold text-emerald-600 tabular-nums whitespace-nowrap">
                        {formatTanpaDesimal(detail.nominal)}
                      </td>
                      <td className="py-2 px-3 text-slate-700 whitespace-nowrap">
                        {formatDate(detail.jatuhTempo)}
                      </td>
                      <td className="py-2 px-3 text-slate-700 whitespace-nowrap">
                        {formatDate(detail.updatedAt)}
                      </td>
                      <td className="py-2 px-3">
                        {buktiList.length === 0 ? (
                          <span className="text-[11px] text-slate-400 italic">-</span>
                        ) : (
                          <div className="flex flex-wrap gap-1">
                            {buktiList.map((url, buktiIndex) => (
                              <BuktiFileThumbnail
                                key={`${detail.tagihanId}-bukti-${buktiIndex}`}
                                url={url}
                                onClick={() => setPreviewImage(url)}
                                className="w-12 h-8"
                              />
                            ))}
                          </div>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
              <tfoot>
                <tr className="bg-[#E8F5EE] border-t border-[#B8DFCA]">
                  <td
                    colSpan={showCustomerPerItem ? 3 : 1}
                    className="py-2.5 px-3 text-[11px] font-bold text-[#1B6B4F] uppercase tracking-wide"
                  >
                    {t('modal.totalPayments', { count: details.length })}
                  </td>
                  <td className="py-2.5 px-3 text-right font-black text-[#14332D] tabular-nums">
                    {formatTanpaDesimal(totalNominal)}
                  </td>
                  <td colSpan={3} />
                </tr>
              </tfoot>
            </table>
          </div>
        </div>
      </Modal>

      <FilePreviewModal
        isOpen={!!previewImage}
        url={previewImage}
        onClose={() => setPreviewImage(null)}
        title={t('modal.proofTitle')}
      />
    </>
  );
};

export default PembayaranTerbayarModal;
