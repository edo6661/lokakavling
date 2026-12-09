import React, { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import Input from '../components/shared/Input';
import Select from '../components/shared/Select';
import DemoQuickSwitcher from '../components/auth/DemoQuickSwitcher';
import { getRoleRedirectPath, type DemoAccount } from '../constants/demoAccounts';
import { useGetPerumahan } from '../hooks/queries/usePerumahan';
import { storage } from '../utils/storage';

const Login = () => {
  const [formData, setFormData] = useState({
    email: '',
    password: '',
    perumahanId: '',
  });
  const [errors, setErrors] = useState<Record<string, string | undefined>>({});
  const [generalError, setGeneralError] = useState('');
  const [quickError, setQuickError] = useState('');
  const [activeQuickId, setActiveQuickId] = useState<string | null>(null);
  const navigate = useNavigate();
  const location = useLocation();
  const { login, isLoading } = useAuth();

  const rawFrom = location.state?.from?.pathname;
  const from = rawFrom && rawFrom !== '/' ? rawFrom : '/dashboard';
  const { data: perumahanList = [], isLoading: isLoadingPerumahan } = useGetPerumahan();
  const effectivePerumahanId = formData.perumahanId || (perumahanList[0] ? String(perumahanList[0].id) : '');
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
      setGeneralError('Silakan pilih perumahan terlebih dahulu');
      return;
    }
    const selectedPerumahan = perumahanList.find((p) => String(p.id) === String(effectivePerumahanId));
    if (!selectedPerumahan) {
      setGeneralError('Perumahan tidak valid');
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
        setGeneralError(result.message || 'Login gagal');
      }
    }
  };

  const handleQuickLogin = async (account: DemoAccount) => {
    setGeneralError('');
    setQuickError('');
    setErrors({});

    const targetPerumahan = activePerumahan || perumahanList[0];
    if (!targetPerumahan) {
      setQuickError('Data perumahan belum tersedia. Pastikan backend dan database demo sudah berjalan.');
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
        setQuickError(result.message || `Gagal login sebagai ${account.label}`);
      }
    } finally {
      setActiveQuickId(null);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-slate-50 p-4 py-8">
      <div className="max-w-5xl w-full grid items-start gap-6 lg:grid-cols-12">
        <div className="lg:col-span-5 bg-white rounded-2xl shadow-xl border border-slate-100 p-8">
          <div className="text-center mb-8">
            <div className="w-12 h-12 bg-black rounded-xl mx-auto flex items-center justify-center text-white font-bold text-xl shadow-lg mb-4">
              LK
            </div>
            <h1 className="text-2xl font-bold text-slate-900">LokaKavling</h1>
            <p className="text-sm text-slate-500 mt-2">Masuk ke sistem manajemen properti</p>
          </div>
          <form onSubmit={handleLogin} className="space-y-4">
            {generalError && (
              <div className="p-3 bg-red-50 text-red-600 text-sm font-medium rounded-xl border border-red-100 text-center animate-in fade-in">
                {generalError}
              </div>
            )}
            <Select
              label="Pilih Perumahan"
              name="perumahanId"
              value={effectivePerumahanId}
              onChange={handleChange}
              options={[
                { value: '', label: isLoadingPerumahan ? 'Memuat data...' : '-- Pilih Perumahan --' },
                ...perumahanList.map((p) => ({ value: String(p.id), label: p.nama })),
              ]}
              disabled={isLoadingPerumahan}
            />
            <Input
              label="Email"
              name="email"
              type="email"
              value={formData.email}
              onChange={handleChange}
              error={errors.email}
              placeholder="admin@lokakavling.example.com"
            />
            <Input
              label="Password"
              name="password"
              type="password"
              value={formData.password}
              onChange={handleChange}
              error={errors.password}
              placeholder="Masukkan password"
            />
            <button
              type="submit"
              disabled={isLoading || isLoadingPerumahan}
              className={`w-full bg-black text-white font-bold text-sm py-3 rounded-xl transition-colors shadow-lg shadow-black/10 mt-4 flex justify-center items-center ${isLoading ? 'opacity-70 cursor-not-allowed' : 'hover:bg-slate-800 cursor-pointer'}`}
            >
              {isLoading && !activeQuickId ? 'Memproses...' : 'Masuk Sekarang'}
            </button>
          </form>

          <div className="mt-6 pt-5 border-t border-slate-100 flex items-center justify-center gap-4 text-xs text-slate-500">
            <Link to="/agent-login" className="font-medium text-slate-700 hover:text-black hover:underline">
              Portal Agent
            </Link>
            <span aria-hidden="true">&bull;</span>
            <Link to="/customer-login" className="font-medium text-slate-700 hover:text-black hover:underline">
              Portal Customer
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
    </div>
  );
};

export default Login;