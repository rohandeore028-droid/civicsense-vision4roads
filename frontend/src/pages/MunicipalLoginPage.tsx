import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowLeft, ShieldCheck, UserPlus } from 'lucide-react';
import { api } from '../api';
import { useAuth } from '../context/AuthContext';
import { useUiPreferences } from '../context/UiPreferencesContext';
import { BrandLogo } from '../components/BrandLogo';
import { Footer } from '../components/Footer';
import { GovTopBar } from '../components/GovTopBar';

const DEPARTMENTS = [
  'Central Civic Command',
  'Roads & Highways',
  'Sanitation & Waste Management',
  'Traffic & Enforcement',
  'Electrical & Public Property',
  'Others & Manual Inspection',
];

export function MunicipalLoginPage() {
  const navigate = useNavigate();
  const { loginWithToken } = useAuth();
  const { t } = useUiPreferences();
  const [mode, setMode] = useState<'login' | 'register'>('login');

  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [badgeId, setBadgeId] = useState('');
  const [department, setDepartment] = useState('Central Civic Command');
  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const res =
        mode === 'login'
          ? await api.login({ identifier, password, role: 'municipal' })
          : await api.registerMunicipal({
              name,
              email,
              phone,
              password,
              badgeId,
              department,
            });
      loginWithToken(res.token, res.user);
      navigate('/municipal');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Authentication failed');
    } finally {
      setLoading(false);
    }
  };

  const handleDemoLogin = async () => {
    setError(null);
    setLoading(true);
    try {
      const res = await api.login({
        identifier: 'officer@vision4roads.gov',
        password: 'municipal123',
        role: 'municipal',
      });
      loginWithToken(res.token, res.user);
      navigate('/municipal');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Demo login failed');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex flex-col bg-[#F3F6FA] text-slate-900">
      <GovTopBar />

      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-3 sm:px-6">
          <Link to="/">
            <BrandLogo subtitle="Municipal Command" />
          </Link>
          <Link
            to="/login/citizen"
            className="text-xs font-semibold text-[#1D4ED8] hover:underline"
          >
            {t('Citizen Portal Login →')}
          </Link>
        </div>
      </header>

      <main id="main-content" className="flex-1 flex flex-col justify-center px-4 py-10">
        <div className="mx-auto w-full max-w-md space-y-4">
          <Link
            to="/"
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-600 hover:text-[#0B2545] transition"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            {t('Back to National Portal Home')}
          </Link>

          <div className="rounded-xl border border-slate-200 bg-white shadow-md overflow-hidden">
            <div className="bg-[#0B2545] px-6 py-4 text-white border-b-2 border-[#138808]">
              <div className="flex items-center justify-between">
                <h1 className="text-lg font-bold">
                  {mode === 'login' ? t('Municipal Officer Sign In') : t('Officer Registration')}
                </h1>
                <ShieldCheck className="h-5 w-5 text-emerald-300" />
              </div>
              <p className="mt-0.5 text-xs text-slate-300">
                {t('Authorized city engineers, ward supervisors, and department dispatchers.')}
              </p>
            </div>

            <div className="p-6 space-y-5">
              <div className="grid grid-cols-2 rounded-lg bg-slate-100 p-1 border border-slate-200">
                <button
                  type="button"
                  onClick={() => {
                    setMode('login');
                    setError(null);
                  }}
                  className={`rounded-md py-2 text-xs font-bold transition ${
                    mode === 'login'
                      ? 'bg-[#0B2545] text-white shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {t('Officer Sign In')}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setMode('register');
                    setError(null);
                  }}
                  className={`rounded-md py-2 text-xs font-bold transition ${
                    mode === 'register'
                      ? 'bg-[#0B2545] text-white shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {t('Register Officer')}
                </button>
              </div>

              {error && (
                <div className="rounded-lg border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-medium text-rose-800">
                  {error}
                </div>
              )}

              <form onSubmit={handleSubmit} className="space-y-4">
                {mode === 'register' ? (
                  <>
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1">
                        Officer Full Name <span className="text-rose-600">*</span>
                      </label>
                      <input
                        type="text"
                        required
                        value={name}
                        onChange={(e) => setName(e.target.value)}
                        placeholder="Inspector Vikram Rao"
                        className="w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 focus:border-[#1D4ED8] focus:outline-none focus:ring-2 focus:ring-blue-100"
                      />
                    </div>
                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                      <div>
                        <label className="block text-xs font-semibold text-slate-700 mb-1">
                          Officer Badge ID <span className="text-rose-600">*</span>
                        </label>
                        <input
                          type="text"
                          required
                          value={badgeId}
                          onChange={(e) => setBadgeId(e.target.value)}
                          placeholder="MC-BLR-092"
                          className="w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm font-mono text-slate-900 focus:border-[#1D4ED8] focus:outline-none focus:ring-2 focus:ring-blue-100"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-semibold text-slate-700 mb-1">
                          Official Phone
                        </label>
                        <input
                          type="tel"
                          value={phone}
                          onChange={(e) => setPhone(e.target.value)}
                          placeholder="+91 98450 11223"
                          className="w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 focus:border-[#1D4ED8] focus:outline-none focus:ring-2 focus:ring-blue-100"
                        />
                      </div>
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1">
                        Department Division <span className="text-rose-600">*</span>
                      </label>
                      <select
                        value={department}
                        onChange={(e) => setDepartment(e.target.value)}
                        className="w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 focus:border-[#1D4ED8] focus:outline-none focus:ring-2 focus:ring-blue-100"
                      >
                        {DEPARTMENTS.map((dept) => (
                          <option key={dept} value={dept}>
                            {dept}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1">
                        Official Email <span className="text-rose-600">*</span>
                      </label>
                      <input
                        type="email"
                        required
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        placeholder="vikram.rao@vision4roads.gov"
                        className="w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 focus:border-[#1D4ED8] focus:outline-none focus:ring-2 focus:ring-blue-100"
                      />
                    </div>
                  </>
                ) : (
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      {t('Official Email or Badge ID')} <span className="text-rose-600">*</span>
                    </label>
                    <input
                      type="text"
                      required
                      value={identifier}
                      onChange={(e) => setIdentifier(e.target.value)}
                      placeholder="officer@vision4roads.gov or MC-BLR-001"
                      className="w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 focus:border-[#1D4ED8] focus:outline-none focus:ring-2 focus:ring-blue-100"
                    />
                  </div>
                )}

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    {t('Password')} <span className="text-rose-600">*</span>
                  </label>
                  <input
                    type="password"
                    required
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="••••••••"
                    className="w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 focus:border-[#1D4ED8] focus:outline-none focus:ring-2 focus:ring-blue-100"
                  />
                </div>

                <button
                  type="submit"
                  disabled={loading}
                  className="w-full inline-flex items-center justify-center gap-2 rounded-lg bg-[#0B2545] px-4 py-2.5 text-sm font-bold text-white hover:bg-[#133866] disabled:opacity-60 transition shadow-xs"
                >
                  {mode === 'login' ? (
                    <>
                      <ShieldCheck className="h-4 w-4" />
                      {loading ? t('Verifying...') : t('Sign In to Municipal Command')}
                    </>
                  ) : (
                    <>
                      <UserPlus className="h-4 w-4" />
                      {loading ? t('Registering...') : t('Register & Enter Command')}
                    </>
                  )}
                </button>
              </form>

              <div className="border-t border-slate-200 pt-4 space-y-2.5">
                <button
                  type="button"
                  onClick={handleDemoLogin}
                  disabled={loading}
                  className="w-full rounded-lg border border-slate-300 bg-slate-50 px-4 py-2 text-xs font-bold text-[#0B2545] hover:bg-slate-100 transition"
                >
                  {t('Quick Demo Officer Access')} (MC-BLR-001)
                </button>
                <p className="text-center text-[11px] text-slate-500">
                  Demo: <code className="text-[#0B2545] font-semibold">officer@vision4roads.gov</code> /{' '}
                  <code className="text-[#0B2545] font-semibold">municipal123</code>
                </p>
              </div>
            </div>
          </div>
        </div>
      </main>

      <Footer />
    </div>
  );
}
