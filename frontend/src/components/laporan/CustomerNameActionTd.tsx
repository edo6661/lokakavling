import { useState, type MouseEvent } from 'react';
import { useNavigate, useLocation, useSearchParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Receipt, ShoppingCart } from 'lucide-react';
import { goToTransaksiTab } from '../../utils/customerNavigation';

type CustomerNameActionTdProps = {
  customerNama: string;
  className?: string;
};

const CustomerNameActionTd = ({ customerNama, className = '' }: CustomerNameActionTdProps) => {
  const { t } = useTranslation('laporan');
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const [, setSearchParams] = useSearchParams();
  const [open, setOpen] = useState(false);
  const [menuPos, setMenuPos] = useState({ top: 0, left: 0, dropUp: false });

  const handleTdClick = (e: MouseEvent<HTMLTableCellElement>) => {
    e.stopPropagation();
    const rect = e.currentTarget.getBoundingClientRect();
    const spaceBelow = window.innerHeight - rect.bottom;
    const dropUp = spaceBelow < 120;

    setMenuPos({
      top: dropUp ? rect.top : rect.bottom,
      left: rect.left,
      dropUp,
    });
    setOpen((prev) => !prev);
  };

  const goToPenjualan = () => {
    goToTransaksiTab({
      tab: 'penjualan',
      customerNama,
      pathname,
      navigate,
      setSearchParams,
    });
    setOpen(false);
  };

  const goToTagihan = () => {
    goToTransaksiTab({
      tab: 'tagihan',
      customerNama,
      pathname,
      navigate,
      setSearchParams,
    });
    setOpen(false);
  };

  return (
    <td
      className={`py-3 px-4 font-semibold text-[#16221F] border-r border-[#EFECE5] cursor-pointer hover:bg-[#EFECE5]/60 transition-colors ${className}`}
      onClick={handleTdClick}
      title={t('common.clickCustomerAction')}
    >
      <span className="hover:text-[#14332D] transition-colors underline decoration-dotted decoration-[#C9C2B4] underline-offset-2">
        {customerNama}
      </span>

      {open && (
        <>
          <div
            className="fixed inset-0 z-[90]"
            onClick={(e) => {
              e.stopPropagation();
              setOpen(false);
            }}
          />
          <div
            className="fixed min-w-[200px] bg-white rounded-[12px] shadow-xl border border-[#E2DDD3] py-1 z-[100] overflow-hidden"
            style={{
              top: menuPos.dropUp ? 'auto' : `${menuPos.top + 6}px`,
              bottom: menuPos.dropUp ? `${window.innerHeight - menuPos.top + 6}px` : 'auto',
              left: `${menuPos.left}px`,
            }}
            onClick={(e) => e.stopPropagation()}
          >
            <button
              type="button"
              onClick={goToPenjualan}
              className="w-full flex items-center gap-2.5 px-3.5 py-2.5 text-xs font-semibold text-[#16221F] hover:bg-[#E6EFEA] hover:text-[#14332D] transition-colors cursor-pointer text-left"
            >
              <ShoppingCart size={14} className="shrink-0 text-[#14332D]" />
              {t('common.viewSales')}
            </button>
            <div className="h-px bg-[#EFECE5] mx-2" />
            <button
              type="button"
              onClick={goToTagihan}
              className="w-full flex items-center gap-2.5 px-3.5 py-2.5 text-xs font-semibold text-[#16221F] hover:bg-[#E8F5EE] hover:text-[#1B6B4F] transition-colors cursor-pointer text-left"
            >
              <Receipt size={14} className="shrink-0 text-[#1B6B4F]" />
              {t('common.viewInvoices')}
            </button>
          </div>
        </>
      )}
    </td>
  );
};

export default CustomerNameActionTd;
