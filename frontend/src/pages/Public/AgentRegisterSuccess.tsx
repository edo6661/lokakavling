// Lokasi: src/pages/Public/AgentRegisterSuccess.tsx
import { useLocation, useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Printer, CheckCircle2, ArrowRight } from 'lucide-react';
import { AuthPageHeader } from '../../components/auth/AuthPageHeader';

const AgentRegisterSuccess = () => {
  const { t } = useTranslation('auth');
  const location = useLocation();
  const navigate = useNavigate();
  const state = location.state as { nama?: string; alamat?: string; perusahaan?: string } | null;

  const handlePrint = () => {
    window.print();
  };

  return (
    <div className="min-h-dvh bg-[#F6F4EF] print:bg-white print:py-0">
      <div className="print:hidden">
        <AuthPageHeader />
      </div>
      <div className="py-10 px-4 print:py-0">

      {/* Mengurangi padding cetak agar tersedia lebih banyak ruang vertikal */}
      <style>
        {`
          @media print {
            @page {
              margin: 0.5cm; 
            }
            body {
              padding: 0; 
              -webkit-print-color-adjust: exact;
            }
          }
        `}
      </style>

      <div className="max-w-3xl mx-auto space-y-6 print:space-y-0">

        {/* Banner Sukses (Disembunyikan saat di-print) */}
        <div className="bg-emerald-50 border border-emerald-200 p-6 rounded-2xl text-center print:hidden shadow-sm">
          <div className="w-16 h-16 bg-emerald-500 text-white rounded-full flex items-center justify-center mx-auto mb-4 shadow-lg shadow-emerald-500/30">
            <CheckCircle2 size={32} />
          </div>
          <h1 className="text-2xl font-black text-emerald-900 tracking-tight">{t('agentRegisterSuccess.title')}</h1>
          <p className="text-sm font-medium text-emerald-700 mt-2 max-w-lg mx-auto leading-relaxed">
            {t('agentRegisterSuccess.subtitlePrefix')} <strong>{t('agentRegisterSuccess.subtitleBold')}</strong>{t('agentRegisterSuccess.subtitleSuffix')}
          </p>
          <div className="flex justify-center gap-4 mt-6">
            <button onClick={handlePrint} className="flex items-center gap-2 px-6 py-2.5 bg-black text-white font-bold rounded-xl hover:bg-slate-800 transition cursor-pointer shadow-md">
              <Printer size={18} /> {t('agentRegisterSuccess.printBtn')}
            </button>
            <button onClick={() => navigate('/agent-login', { replace: true })} className="flex items-center gap-2 px-6 py-2.5 bg-white border border-slate-300 text-slate-700 font-bold rounded-xl hover:bg-slate-50 transition cursor-pointer shadow-sm">
              {t('agentRegisterSuccess.goToPortal')} <ArrowRight size={18} />
            </button>
          </div>
        </div>

        {/* DOKUMEN YANG AKAN DI-PRINT (SUPER COMPACT) */}
        <div className="bg-white p-8 sm:p-12 rounded-2xl shadow-xl print:shadow-none print:p-4 border border-slate-200 print:border-none text-black">



          <div className="text-center mb-4">
            <h2 className="font-bold text-base uppercase tracking-widest underline underline-offset-2">
              {t('agentRegisterSuccess.docTitle')}
            </h2>
          </div>

          {/* Bagian Biodata yang diperkecil gap-nya */}
          <div className="text-[12px] leading-tight mb-2">
            <p className="mb-1">{t('agentRegisterSuccess.intro')}</p>
            <table className="w-full">
              <tbody>
                <tr>
                  <td className="w-24 py-0.5 font-medium">{t('agentRegisterSuccess.name')}</td>
                  <td>: {state?.nama || '____________________________'}</td>
                </tr>
                <tr>
                  <td className="py-0.5 font-medium">{t('agentRegisterSuccess.company')}</td>
                  <td>: {state?.perusahaan || t('agentRegisterSuccess.companyDefault')}</td>
                </tr>
                <tr>
                  <td className="py-0.5 font-medium align-top">{t('agentRegisterSuccess.address')}</td>
                  <td>: {state?.alamat || '____________________________'}</td>
                </tr>
              </tbody>
            </table>
          </div>

          <p className="text-[12px] mb-2 font-medium">{t('agentRegisterSuccess.statementIntro')}</p>

          {/* List spasi sangat rapat */}
          <ol className="list-decimal pl-4 space-y-1 text-[11px] text-justify mb-4 leading-tight">
            <li>{t('agentRegisterSuccess.clause1')}</li>
            <li>{t('agentRegisterSuccess.clause2')}</li>
            <li>
              {t('agentRegisterSuccess.clause3Intro')}
              <ul className="list-disc pl-5 mt-0.5">
                <li>{t('agentRegisterSuccess.clause3a')}</li>
                <li>{t('agentRegisterSuccess.clause3b')}</li>
                <li>{t('agentRegisterSuccess.clause3c')}</li>
              </ul>
            </li>
            <li>{t('agentRegisterSuccess.clause4')}</li>
            <li>{t('agentRegisterSuccess.clause5')}</li>
            <li>{t('agentRegisterSuccess.clause6')}</li>
            <li>{t('agentRegisterSuccess.clause7')}</li>
            <li>
              {t('agentRegisterSuccess.clause8Intro')}
              <ul className="list-disc pl-5 mt-0.5">
                <li>{t('agentRegisterSuccess.clause8a')}</li>
                <li>{t('agentRegisterSuccess.clause8b')}</li>
              </ul>
            </li>
            <li>{t('agentRegisterSuccess.clause9')}</li>
          </ol>

          <p className="text-[11px] text-justify mb-6">
            {t('agentRegisterSuccess.closing')}
          </p>

          {/* Area Tanda Tangan Kompak */}
          <div className="flex justify-end pr-4">
            <div className="text-center w-44">
              <p className="text-[12px] mb-8">{t('agentRegisterSuccess.signatory')}</p>

              <div className="relative flex justify-center items-center w-full">
                {/* Kotak Materai Kecil */}
                <div className="w-16 h-8 border border-dashed border-slate-400 absolute"></div>
              </div>

              <p className="font-bold text-[12px] underline mt-12">{state?.nama || t('agentRegisterSuccess.fullNamePlaceholder')}</p>
            </div>
          </div>

        </div>
      </div>
      </div>
    </div>
  );
};

export default AgentRegisterSuccess;