import React, { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { AlertTriangle, ArrowRight, Briefcase, Loader2 } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import Input from '../../components/shared/Input';
import { AuthPageHeader } from '../../components/auth/AuthPageHeader';
import { ForgotPasswordModal } from '../../components/auth/ForgotPasswordModal';
import { DEMO_AGENT_ACCOUNT } from '../../constants/demoAccounts';
import { SESSION_EXPIRED_KEY } from '../../lib/axios';

const AgentLogin = () => {
  const { t } = useTranslation('auth');
  const [formData, setFormData] = useState({ email: '', password: '' });
  const [error, setError] = useState('');
  const [sessionExpiredBanner, setSessionExpiredBanner] = useState(false);
  const [isQuickLoggingIn, setIsQuickLoggingIn] = useState(false);
  const [isForgotOpen, setIsForgotOpen] = useState(false);
  const navigate = useNavigate();
  const { loginAgent, isLoading } = useAuth();

  useEffect(() => {
    try {
      if (sessionStorage.getItem(SESSION_EXPIRED_KEY)) {
        setSessionExpiredBanner(true);
        sessionStorage.removeItem(SESSION_EXPIRED_KEY);
      }
    } catch {
      // Ignore sessionStorage errors
    }
  }, []);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    const result = await loginAgent(formData.email, formData.password);

    if (result.success) {
      navigate('/management/manajemen-transaksi', { replace: true });
    } else {
      setError(result.message || t('agentLogin.failed'));
    }
  };

  const handleQuickLogin = async () => {
    setError('');
    setFormData({
      email: DEMO_AGENT_ACCOUNT.email,
      password: DEMO_AGENT_ACCOUNT.password,
    });
    setIsQuickLoggingIn(true);
    try {
      const result = await loginAgent(DEMO_AGENT_ACCOUNT.email, DEMO_AGENT_ACCOUNT.password);
      if (result.success) {
        navigate('/management/manajemen-transaksi', { replace: true });
      } else {
        setError(result.message || t('agentLogin.quickFailed'));
      }
    } finally {
      setIsQuickLoggingIn(false);
    }
  };

  return (
    <div className="min-h-dvh flex flex-col bg-[#F6F4EF] text-[#16221F]">
      <AuthPageHeader />

      <main className="flex-1 flex items-center justify-center p-4 py-8">
        <div className="max-w-md w-full bg-white rounded-[14px] border border-[#E2DDD3] p-6 sm:p-8">
          <div className="text-center mb-6">
            <div className="w-12 h-12 bg-[#14332D] rounded-[12px] mx-auto flex items-center justify-center text-[#F6F4EF] mb-4">
              <Briefcase size={24} aria-hidden="true" />
            </div>
            <h1
              className="text-2xl font-bold text-[#16221F] tracking-[-0.025em]"
              style={{ fontFamily: 'var(--font-heading)' }}
            >
              {t('agentLogin.title')}
            </h1>
            <p className="text-sm text-[#52605C] mt-1.5">{t('agentLogin.subtitle')}</p>
          </div>

          {sessionExpiredBanner && (
            <div
              role="alert"
              className="mb-4 flex items-start gap-2.5 rounded-[10px] border border-[#F3D4A8] bg-[#FEF4E6] p-3 text-xs font-semibold text-[#9E5810]"
            >
              <AlertTriangle className="size-4 shrink-0 mt-0.5" aria-hidden="true" />
              <span>{t('login.sessionExpired')}</span>
            </div>
          )}

          <form onSubmit={handleLogin} className="space-y-4">
            {error && (
              <div
                role="alert"
                className="p-3 bg-[#FCECEB] text-[#B43C32] text-sm font-medium rounded-[10px] border border-[#F2C0BC] text-center"
              >
                {error}
              </div>
            )}
            <Input
              label={t('agentLogin.email')}
              name="email"
              type="email"
              autoComplete="email"
              value={formData.email}
              onChange={(e) => setFormData({ ...formData, email: e.target.value })}
              placeholder={t('agentLogin.emailPlaceholder')}
              required
            />
            <div>
              <Input
                label={t('agentLogin.password')}
                name="password"
                type="password"
                autoComplete="current-password"
                value={formData.password}
                onChange={(e) => setFormData({ ...formData, password: e.target.value })}
                placeholder={t('agentLogin.passwordPlaceholder')}
                required
              />
              <div className="mt-1.5 flex justify-end">
                <button
                  type="button"
                  onClick={() => setIsForgotOpen(true)}
                  className="text-xs font-semibold text-[#14332D] hover:text-[#C87D32] hover:underline cursor-pointer"
                >
                  {t('login.forgotPassword')}
                </button>
              </div>
            </div>
            <button
              type="submit"
              disabled={isLoading}
              className="w-full bg-[#14332D] text-[#F6F4EF] font-semibold text-sm py-3 rounded-[10px] hover:bg-[#1D473F] transition-colors mt-2 disabled:opacity-50 cursor-pointer"
            >
              {isLoading && !isQuickLoggingIn ? t('agentLogin.submitting') : t('agentLogin.submit')}
            </button>
          </form>

          <p className="mt-4 text-center text-xs text-[#52605C]">
            {t('agentLogin.noAccount')}{' '}
            <Link
              to="/agent-register"
              className="font-semibold text-[#14332D] hover:text-[#C87D32] hover:underline"
            >
              {t('agentLogin.registerLink')}
            </Link>
          </p>

          <div className="mt-6 pt-5 border-t border-[#EFECE5]">
            <div className="flex items-center justify-between mb-2.5">
              <span className="text-xs font-bold uppercase tracking-wider text-[#52605C]">
                {t('agentLogin.quickTitle')}
              </span>
              <span className="rounded-full bg-[#FBF0E4] border border-[#F3D4A8] px-2.5 py-0.5 text-[10px] font-semibold text-[#9E5810]">
                {t('agentLogin.quickBadge')}
              </span>
            </div>
            <button
              type="button"
              disabled={isLoading}
              onClick={handleQuickLogin}
              className="group flex w-full items-center justify-between gap-3 rounded-[10px] border border-[#E2DDD3] bg-[#F6F4EF] px-4 py-3 text-left transition-colors hover:bg-[#EFECE5] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#14332D] disabled:opacity-50 cursor-pointer"
            >
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <span className="text-sm font-bold text-[#16221F]">{DEMO_AGENT_ACCOUNT.name}</span>
                  <span className="rounded bg-white border border-[#E2DDD3] px-1.5 py-0.5 font-mono text-[10px] font-semibold text-[#14332D]">
                    {DEMO_AGENT_ACCOUNT.kodeSales}
                  </span>
                </div>
                <p className="mt-0.5 truncate font-mono text-xs text-[#52605C]">
                  {DEMO_AGENT_ACCOUNT.email}
                </p>
              </div>
              <div className="shrink-0 text-[#14332D]">
                {isQuickLoggingIn ? (
                  <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                ) : (
                  <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5" aria-hidden="true" />
                )}
              </div>
            </button>

            <div className="mt-5 flex items-center justify-center gap-3 text-xs text-[#52605C]">
              <Link to="/" className="font-semibold text-[#14332D] hover:text-[#C87D32] hover:underline">
                {t('login.backToLanding')}
              </Link>
              <span aria-hidden="true">&bull;</span>
              <Link to="/login" className="font-medium text-[#16221F] hover:text-[#14332D] hover:underline">
                {t('agentLogin.backToMainLogin')}
              </Link>
            </div>
          </div>
        </div>
      </main>

      <ForgotPasswordModal
        isOpen={isForgotOpen}
        onClose={() => setIsForgotOpen(false)}
        initialEmail={formData.email}
      />
    </div>
  );
};

export default AgentLogin;
