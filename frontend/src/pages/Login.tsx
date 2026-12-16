import React, { useEffect, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { AlertTriangle } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import Input from '../components/shared/Input';
import Select from '../components/shared/Select';
import DemoQuickSwitcher from '../components/auth/DemoQuickSwitcher';
import { AuthPageHeader } from '../components/auth/AuthPageHeader';
import { ForgotPasswordModal } from '../components/auth/ForgotPasswordModal';
import BrandLogo from '../components/shared/BrandLogo';
import { getRoleRedirectPath, type DemoAccount } from '../constants/demoAccounts';
import { DEFAULT_PERUMAHAN_NAME } from '../constants/perumahan';
import { useGetPerumahan } from '../hooks/queries/usePerumahan';
import { storage } from '../utils/storage';
import { SESSION_EXPIRED_KEY } from '../lib/axios';

const Login = () => {
  const { t } = useTranslation('auth');
  const [formData, setFormData] = useState({
    email: '',
    password: '',
    perumahanId: '',
  });
  const [errors, setErrors] = useState<Record<string, string | undefined>>({});
  const [generalError, setGeneralError] = useState('');
  const [quickError, setQuickError] = useState('');
  const [activeQuickId, setActiveQuickId] = useState<string | null>(null);
  const [sessionExpiredBanner, setSessionExpiredBanner] = useState(false);
  const [isForgotOpen, setIsForgotOpen] = useState(false);
  const navigate = useNavigate();
  const location = useLocation();
  const { login, isLoading } = useAuth();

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

  const rawFrom = location.state?.from?.pathname;
  const from = rawFrom && rawFrom !== '/' ? rawFrom : '/dashboard';
  const { data: perumahanList = [], isLoading: isLoadingPerumahan } = useGetPerumahan();
  const defaultPerumahan =
    perumahanList.find((p) => p.nama.trim().toLowerCase() === DEFAULT_PERUMAHAN_NAME.toLowerCase()) ??
    perumahanList[0];
  const effectivePerumahanId = formData.perumahanId || (defaultPerumahan ? String(defaultPerumahan.id) : '');
  const activePerumahan = perumahanList.find((p) => String(p.id) === String(effectivePerumahanId));

  const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => {
    const { name, value } = e.target;
    setFormData((prev) => ({ ...prev, [name]: value }));
    if (errors[name]) {
      setErrors((prev) => ({ ...prev, [name]: undefined }));
    }
  };

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setGeneralError('');
    setQuickError('');
    setErrors({});
    if (!effectivePerumahanId) {
      setGeneralError(t('login.selectClusterRequired'));
      return;
    }
    const selectedPerumahan = perumahanList.find((p) => String(p.id) === String(effectivePerumahanId));
    if (!selectedPerumahan) {
      setGeneralError(t('login.invalidCluster'));
      return;
    }
    const result = await login(formData.email, formData.password, selectedPerumahan);
    if (result.success) {
      const role = storage.getUser()?.role;
      navigate(getRoleRedirectPath(role, from), { replace: true });
    } else {
      if (result.errors && Array.isArray(result.errors)) {
        const fieldErrors = result.errors.reduce((acc, err) => {
          acc[err.field] = err.message;
          return acc;
        }, {} as Record<string, string>);
        setErrors(fieldErrors);
      } else {
        setGeneralError(result.message || t('login.failed'));
      }
    }
  };

  const handleQuickLogin = async (account: DemoAccount) => {
    setGeneralError('');
    setQuickError('');
    setErrors({});

    const targetPerumahan = activePerumahan || defaultPerumahan;
    if (!targetPerumahan) {
      setQuickError(t('quickSwitcher.noClusterError'));
      return;
    }

    setFormData({
      email: account.email,
      password: account.password,
      perumahanId: String(targetPerumahan.id),
    });
    setActiveQuickId(account.id);

    try {
      const result = await login(account.email, account.password, targetPerumahan);
      if (result.success) {
        const role = storage.getUser()?.role ?? account.role;
        navigate(getRoleRedirectPath(role), { replace: true });
      } else {
        setQuickError(result.message || t('quickSwitcher.failedAs', { label: account.label }));
      }
    } finally {
      setActiveQuickId(null);
    }
  };

  return (
    <div className="min-h-dvh flex flex-col bg-[#F6F4EF] text-[#16221F]">
      <AuthPageHeader />

      <main className="flex-1 flex items-center justify-center p-4 py-8">
        <div className="max-w-5xl w-full grid items-start gap-6 lg:grid-cols-12">
          <div className="lg:col-span-5 rounded-[14px] border border-[#E2DDD3] bg-white p-6 sm:p-8">
            <div className="text-center mb-6">
              <div className="flex justify-center mb-3">
                <BrandLogo variant="mark" size="lg" />
              </div>
              <h1
                className="text-2xl font-bold tracking-[-0.025em] text-[#16221F]"
                style={{ fontFamily: 'var(--font-heading)' }}
              >
                {t('login.title')}
              </h1>
              <p className="text-sm text-[#52605C] mt-1.5">{t('login.subtitle')}</p>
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
              {generalError && (
                <div
                  role="alert"
                  className="p-3 bg-[#FCECEB] text-[#B43C32] text-sm font-medium rounded-[10px] border border-[#F2C0BC] text-center"
                >
                  {generalError}
                </div>
              )}
              <Select
                label={t('login.perumahanLabel')}
                name="perumahanId"
                value={effectivePerumahanId}
                onChange={handleChange}
                options={[
                  {
                    value: '',
                    label: isLoadingPerumahan
                      ? t('login.loadingClusters')
                      : t('login.selectClusterPlaceholder'),
                  },
                  ...perumahanList.map((p) => ({ value: String(p.id), label: p.nama })),
                ]}
                disabled={isLoadingPerumahan}
              />
              <Input
                label={t('login.emailOrUsername')}
                name="email"
                type="email"
                autoComplete="email"
                value={formData.email}
                onChange={handleChange}
                error={errors.email}
                placeholder={t('login.emailPlaceholder')}
              />
              <div>
                <Input
                  label={t('login.password')}
                  name="password"
                  type="password"
                  autoComplete="current-password"
                  value={formData.password}
                  onChange={handleChange}
                  error={errors.password}
                  placeholder={t('login.passwordPlaceholder')}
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
                disabled={isLoading || isLoadingPerumahan}
                className={`w-full bg-[#14332D] text-[#F6F4EF] font-semibold text-sm py-3 rounded-[10px] transition-colors mt-2 flex justify-center items-center ${
                  isLoading ? 'opacity-70 cursor-not-allowed' : 'hover:bg-[#1D473F] cursor-pointer'
                }`}
              >
                {isLoading && !activeQuickId ? t('login.submitting') : t('login.submit')}
              </button>
            </form>

            <div className="mt-6 pt-5 border-t border-[#EFECE5] flex flex-wrap items-center justify-center gap-3 text-xs text-[#52605C]">
              <Link to="/" className="font-semibold text-[#14332D] hover:text-[#C87D32] hover:underline">
                {t('login.backToLanding')}
              </Link>
              <span aria-hidden="true">&bull;</span>
              <Link to="/agent-login" className="font-medium text-[#16221F] hover:text-[#14332D] hover:underline">
                {t('login.agentPortal')}
              </Link>
              <span aria-hidden="true">&bull;</span>
              <Link to="/customer-login" className="font-medium text-[#16221F] hover:text-[#14332D] hover:underline">
                {t('login.customerPortal')}
              </Link>
            </div>
          </div>

          <div className="order-first lg:order-none lg:col-span-7">
            <DemoQuickSwitcher
              activeAccountId={activeQuickId}
              isDisabled={isLoading || isLoadingPerumahan}
              perumahanName={activePerumahan?.nama}
              errorMessage={quickError}
              onQuickLogin={handleQuickLogin}
            />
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

export default Login;
