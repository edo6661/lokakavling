import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import Input from '../../components/shared/Input';
import { ArrowRight, Briefcase, Loader2 } from 'lucide-react';
import { DEMO_AGENT_ACCOUNT } from '../../constants/demoAccounts';

const AgentLogin = () => {
  const [formData, setFormData] = useState({ email: '', password: '' });
  const [error, setError] = useState('');
  const [isQuickLoggingIn, setIsQuickLoggingIn] = useState(false);
  const navigate = useNavigate();
  const { loginAgent, isLoading } = useAuth();

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    const result = await loginAgent(formData.email, formData.password);

    if (result.success) {
      navigate('/management/manajemen-transaksi', { replace: true });
    } else {
      setError(result.message || 'Email atau password salah');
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
        setError(result.message || 'Quick login Agent gagal');
      }
    } finally {
      setIsQuickLoggingIn(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-blue-50 p-4 font-sans">
      <div className="max-w-md w-full bg-white rounded-2xl shadow-xl border border-blue-100 p-8">
        <div className="text-center mb-8">
          <div className="w-14 h-14 bg-blue-600 rounded-2xl mx-auto flex items-center justify-center text-white shadow-lg shadow-blue-600/30 mb-4">
            <Briefcase size={28} />
          </div>
          <h1 className="text-2xl font-black text-slate-900 tracking-tight">Portal Agent</h1>
          <p className="text-sm text-slate-500 mt-2 font-medium">Masuk untuk mengelola data & dokumen keagenan Anda</p>
        </div>
        <form onSubmit={handleLogin} className="space-y-4">
          {error && (
            <div className="p-3 bg-red-50 text-red-600 text-sm font-bold rounded-xl border border-red-100 text-center">
              {error}
            </div>
          )}
          <Input
            label="Email Terdaftar"
            name="email"
            type="email"
            value={formData.email}
            onChange={(e) => setFormData({ ...formData, email: e.target.value })}
            placeholder="email@example.com"
            required
          />
          <Input
            label="Password"
            name="password"
            type="password"
            value={formData.password}
            onChange={(e) => setFormData({ ...formData, password: e.target.value })}
            placeholder="Masukkan password Anda"
            required
          />
          <button
            type="submit"
            disabled={isLoading}
            className="w-full bg-blue-600 text-white font-bold text-sm py-3.5 rounded-xl hover:bg-blue-700 transition-all shadow-md shadow-blue-600/20 mt-4 disabled:opacity-50 cursor-pointer"
          >
            {isLoading && !isQuickLoggingIn ? 'Memverifikasi...' : 'Masuk ke Portal'}
          </button>
        </form>

        <div className="mt-6 pt-5 border-t border-slate-100">
          <div className="flex items-center justify-between mb-2.5">
            <span className="text-xs font-bold uppercase tracking-wider text-slate-500">
              Quick-Login Demo Agent
            </span>
            <span className="rounded-full bg-blue-50 border border-blue-200 px-2 py-0.5 text-[10px] font-semibold text-blue-700">
              1-Click Demo
            </span>
          </div>
          <button
            type="button"
            disabled={isLoading}
            onClick={handleQuickLogin}
            className="group flex w-full items-center justify-between gap-3 rounded-xl border border-blue-200 bg-blue-50/50 px-4 py-3 text-left transition-colors hover:bg-blue-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 disabled:opacity-50 cursor-pointer"
          >
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <span className="text-sm font-bold text-slate-900">{DEMO_AGENT_ACCOUNT.name}</span>
                <span className="rounded bg-white border border-blue-200 px-1.5 py-0.5 text-[10px] font-semibold text-blue-700">
                  {DEMO_AGENT_ACCOUNT.kodeSales}
                </span>
              </div>
              <p className="mt-0.5 truncate font-mono text-xs text-slate-500">
                {DEMO_AGENT_ACCOUNT.email}
              </p>
            </div>
            <div className="shrink-0 text-blue-600">
              {isQuickLoggingIn ? (
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
              ) : (
                <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5" aria-hidden="true" />
              )}
            </div>
          </button>

          <div className="mt-4 text-center">
            <Link to="/login" className="text-xs font-medium text-slate-500 hover:text-slate-800 hover:underline">
              Kembali ke Login Utama
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
};

export default AgentLogin;