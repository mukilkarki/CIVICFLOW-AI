import React, { useState } from 'react';
import { ArrowLeft, Shield } from 'lucide-react';
import { useCivic } from '../../context/CivicContext';

export function AuthPage() {
  const {
    navigate,
    loginWithGoogle,
    loginWithEmail,
    registerWithEmail,
    resetPassword,
    enterDemoMode,
  } = useCivic();

  const [mode, setMode] = useState<'login' | 'register' | 'reset'>('login');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  const handleGoogle = async () => {
    setBusy(true);
    setErrorMsg('');
    try {
      await loginWithGoogle();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Google sign-in was cancelled or failed.');
    } finally {
      setBusy(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setErrorMsg('');
    try {
      if (mode === 'login') {
        await loginWithEmail(email, password);
      } else if (mode === 'register') {
        if (!name.trim()) throw new Error('Enter your full name.');
        await registerWithEmail(name, email, password);
      } else {
        await resetPassword(email);
        setMode('login');
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      if (msg.includes('operation-not-allowed')) {
        setErrorMsg(
          'Email/Password provider is not enabled yet in Firebase Console. Use Google Sign-In below or enable Email/Password under Authentication > Sign-in method.'
        );
      } else {
        setErrorMsg(msg);
      }
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#060B16] text-slate-50 flex flex-col">
      <div className="p-4 sm:p-6">
        <button
          type="button"
          onClick={() => navigate('landing')}
          className="inline-flex items-center gap-2 text-sm text-slate-400 hover:text-white transition-colors"
        >
          <ArrowLeft className="w-4 h-4" />
          Back to Overview
        </button>
      </div>

      <div className="flex-1 flex items-center justify-center px-4 pb-16">
        <div className="w-full max-w-md bg-[#0C1425] border border-[#1E2E4E] rounded-xl p-6 sm:p-8 space-y-6">
          <div className="space-y-2">
            <p className="text-xs font-medium text-cyan-400">CIVICFLOW AI Access</p>
            <h1 className="text-2xl font-semibold text-white">
              {mode === 'login' ? 'Sign in to your account' : mode === 'register' ? 'Create citizen account' : 'Reset password'}
            </h1>
            <p className="text-sm text-slate-400">
              Public accounts receive the Citizen role. Authority and Administrator privileges are assigned strictly via verified provisioning.
            </p>
          </div>

          <button
            type="button"
            disabled={busy}
            onClick={handleGoogle}
            className="w-full py-2.5 px-4 text-sm font-medium bg-blue-600 hover:bg-blue-500 disabled:opacity-50 text-white rounded-lg transition-colors flex items-center justify-center gap-2"
          >
            Continue with Google
          </button>

          <div className="flex items-center gap-3 text-xs text-slate-500">
            <div className="flex-1 h-px bg-[#1E2E4E]" />
            <span>Or email authentication</span>
            <div className="flex-1 h-px bg-[#1E2E4E]" />
          </div>

          <div className="flex items-center gap-1 p-1 bg-[#060B16] border border-[#1E2E4E] rounded-lg">
            {(['login', 'register', 'reset'] as const).map((tab) => (
              <button
                key={tab}
                type="button"
                onClick={() => {
                  setMode(tab);
                  setErrorMsg('');
                }}
                className={`flex-1 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                  mode === tab ? 'bg-[#16223B] text-white' : 'text-slate-400 hover:text-white'
                }`}
              >
                {tab === 'login' ? 'Sign In' : tab === 'register' ? 'Register' : 'Reset'}
              </button>
            ))}
          </div>

          <form onSubmit={handleSubmit} className="space-y-4">
            {mode === 'register' && (
              <div className="space-y-1.5">
                <label htmlFor="auth-name" className="text-xs font-medium text-slate-300">
                  Full Name
                </label>
                <input
                  id="auth-name"
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="w-full px-3.5 py-2 text-sm bg-[#060B16] border border-[#1E2E4E] rounded-lg text-white placeholder:text-slate-500 focus:border-blue-500 focus:outline-none"
                  placeholder="Alex Rivera"
                />
              </div>
            )}

            <div className="space-y-1.5">
              <label htmlFor="auth-email" className="text-xs font-medium text-slate-300">
                Email Address
              </label>
              <input
                id="auth-email"
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="w-full px-3.5 py-2 text-sm bg-[#060B16] border border-[#1E2E4E] rounded-lg text-white placeholder:text-slate-500 focus:border-blue-500 focus:outline-none"
                placeholder="citizen@example.com"
              />
            </div>

            {mode !== 'reset' && (
              <div className="space-y-1.5">
                <label htmlFor="auth-password" className="text-xs font-medium text-slate-300">
                  Password
                </label>
                <input
                  id="auth-password"
                  type="password"
                  required
                  minLength={6}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="w-full px-3.5 py-2 text-sm bg-[#060B16] border border-[#1E2E4E] rounded-lg text-white placeholder:text-slate-500 focus:border-blue-500 focus:outline-none"
                  placeholder="At least 6 characters"
                />
              </div>
            )}

            {errorMsg && (
              <p className="text-xs text-red-300 bg-red-950/40 border border-red-900/60 rounded-lg p-3 leading-relaxed">
                {errorMsg}
              </p>
            )}

            <button
              type="submit"
              disabled={busy}
              className="w-full py-2.5 px-4 text-sm font-medium bg-[#16223B] hover:bg-[#1E2E4E] disabled:opacity-50 text-white border border-[#1E2E4E] rounded-lg transition-colors"
            >
              {busy
                ? 'Please wait...'
                : mode === 'login'
                ? 'Sign In with Email'
                : mode === 'register'
                ? 'Register Citizen Account'
                : 'Send Password Reset Email'}
            </button>
          </form>

          <div className="pt-4 border-t border-[#1E2E4E] space-y-3">
            <div className="flex items-center gap-2 text-xs text-slate-400">
              <Shield className="w-3.5 h-3.5 text-cyan-400 shrink-0" />
              <span>Instant Fictional Demo Sandbox (No Real Data Mixed)</span>
            </div>
            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={() => enterDemoMode('citizen')}
                className="py-2 px-3 text-xs font-medium bg-[#060B16] hover:bg-[#16223B] text-slate-200 border border-[#1E2E4E] rounded-lg transition-colors whitespace-nowrap"
              >
                Demo Citizen
              </button>
              <button
                type="button"
                onClick={() => enterDemoMode('authority')}
                className="py-2 px-3 text-xs font-medium bg-[#060B16] hover:bg-[#16223B] text-slate-200 border border-[#1E2E4E] rounded-lg transition-colors whitespace-nowrap"
              >
                Demo Authority
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
