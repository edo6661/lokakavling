import { useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Home, AlertTriangle } from 'lucide-react';
import { AuthPageHeader } from '../../components/auth/AuthPageHeader';

const NotFound = () => {
  const { t } = useTranslation('common');
  const navigate = useNavigate();

  return (
    <div className="min-h-dvh flex flex-col bg-[#F6F4EF] text-[#16221F]">
      <AuthPageHeader />
      <main className="flex-1 flex flex-col items-center justify-center px-4 py-12 text-center">
        <div className="w-20 h-20 bg-[#FCECEB] rounded-[14px] flex items-center justify-center mb-6 border border-[#F2C0BC]">
          <AlertTriangle size={40} className="text-[#B43C32]" aria-hidden="true" />
        </div>
        <p
          className="text-6xl font-bold text-[#14332D] tracking-[-0.04em] mb-2 tabular-nums"
          style={{ fontFamily: 'var(--font-heading)' }}
        >
          {t('notFound.code')}
        </p>
        <h1
          className="text-2xl font-bold text-[#16221F] mb-3 tracking-[-0.025em]"
          style={{ fontFamily: 'var(--font-heading)' }}
        >
          {t('notFound.title')}
        </h1>
        <p className="text-[#52605C] max-w-md mx-auto mb-8 text-sm leading-relaxed">
          {t('notFound.description')}
        </p>
        <button
          type="button"
          onClick={() => navigate('/')}
          className="inline-flex items-center gap-2 px-6 py-3 bg-[#14332D] text-[#F6F4EF] font-semibold text-sm rounded-[10px] hover:bg-[#1D473F] transition-colors cursor-pointer"
        >
          <Home size={17} aria-hidden="true" />
          {t('notFound.backHome')}
        </button>
      </main>
    </div>
  );
};

export default NotFound;
