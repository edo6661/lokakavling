import { useTranslation } from 'react-i18next';
import { formatRupiah } from '../../utils/formatters';

type RekapPembayaranCellProps = {
  utama: number;
  terbayar?: number[];
  className?: string;
};

const RekapPembayaranCell = ({
  utama,
  terbayar = [],
  className = '',
}: RekapPembayaranCellProps) => {
  const { t } = useTranslation('laporan');
  return (
    <div className={`text-right tabular-nums ${className}`}>
      <p className="font-semibold text-[#16221F]">{formatRupiah(utama)}</p>
      {terbayar.length > 0 && (
        <div className="mt-1.5 pt-1.5 border-t border-[#EFECE5]">
          <p className="text-[10px] font-bold text-[#6E7B77] uppercase tracking-wide mb-0.5">
            {t('common.paid')}
          </p>
          <div className="space-y-0.5">
            {terbayar.map((nominal, index) => (
              <p key={`${nominal}-${index}`} className="text-[11px] text-[#1B6B4F] font-medium">
                {formatRupiah(nominal)}
              </p>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};

type RekapTerbayarRingkasCellProps = {
  dpTerbayar: number;
  cicilanTerbayar: number;
};

export const RekapTerbayarRingkasCell = ({
  dpTerbayar,
  cicilanTerbayar,
}: RekapTerbayarRingkasCellProps) => {
  const { t } = useTranslation('laporan');
  return (
    <div className="text-right space-y-1 tabular-nums">
      <div>
        <p className="text-[10px] font-bold text-[#6E7B77] uppercase tracking-wide">{t('common.dp')}</p>
        <p className="text-xs font-semibold text-[#1B6B4F]">
          {formatRupiah(dpTerbayar)}
        </p>
      </div>
      <div>
        <p className="text-[10px] font-bold text-[#6E7B77] uppercase tracking-wide">
          {t('common.sellingPrice')}
        </p>
        <p className="text-xs font-semibold text-[#1B6B4F]">
          {formatRupiah(cicilanTerbayar)}
        </p>
      </div>
    </div>
  );
};

export default RekapPembayaranCell;
