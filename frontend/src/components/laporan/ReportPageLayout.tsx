import type { ReactNode } from 'react';
import { Download, Printer, type LucideIcon } from 'lucide-react';
import { useTranslation } from 'react-i18next';

interface ReportPageLayoutProps {
  title: string;
  subtitle: string;
  icon: LucideIcon;
  children: ReactNode;
  actions?: ReactNode;
  onExportExcel?: () => void;
  isExporting?: boolean;
  showPrint?: boolean;
}

export function ReportSectionLabel({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex items-center gap-3 mb-3 mt-1">
      <h2 className="text-[11px] font-bold text-[#52605C] uppercase tracking-[0.14em] shrink-0">
        {children}
      </h2>
      <div className="flex-1 h-px bg-[#E2DDD3]" />
    </div>
  );
}

export default function ReportPageLayout({
  title,
  subtitle,
  icon: Icon,
  children,
  actions,
  onExportExcel,
  isExporting = false,
  showPrint = true,
}: ReportPageLayoutProps) {
  const { t } = useTranslation('common');

  return (
    <div className="max-w-[1600px] mx-auto space-y-6">
      <div className="bg-white rounded-[14px] border border-[#E2DDD3] px-5 py-4 sm:px-6 sm:py-5">
        <div className="flex flex-col lg:flex-row justify-between items-start lg:items-center gap-4">
          <div className="flex items-start sm:items-center gap-3.5">
            <div className="w-11 h-11 rounded-[10px] bg-[#14332D] flex items-center justify-center text-white shrink-0 no-print">
              <Icon size={20} strokeWidth={1.75} aria-hidden="true" />
            </div>
            <div>
              <h1 className="text-xl sm:text-2xl font-bold text-[#16221F] tracking-tight leading-tight">
                {title}
              </h1>
              <p className="text-xs sm:text-[13px] text-[#52605C] mt-1 max-w-2xl">
                {subtitle}
              </p>
            </div>
          </div>

          {(actions || onExportExcel || showPrint) && (
            <div className="flex flex-wrap items-center gap-2 shrink-0 no-print">
              {actions}
              {onExportExcel && (
                <button
                  type="button"
                  onClick={onExportExcel}
                  disabled={isExporting}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-[10px] bg-[#14332D] text-white text-xs font-semibold hover:bg-[#1D473F] transition-colors cursor-pointer disabled:opacity-50"
                >
                  <Download size={14} aria-hidden="true" />
                  {isExporting ? t('status.loading') : t('actions.exportExcel')}
                </button>
              )}
              {showPrint && (
                <button
                  type="button"
                  onClick={() => window.print()}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-[10px] border border-[#C9C2B4] bg-white text-[#16221F] text-xs font-semibold hover:bg-[#EFECE5] transition-colors cursor-pointer"
                >
                  <Printer size={14} aria-hidden="true" />
                  {t('actions.print')}
                </button>
              )}
            </div>
          )}
        </div>
      </div>

      {children}
    </div>
  );
}
