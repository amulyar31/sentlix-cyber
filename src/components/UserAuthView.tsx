import { ArrowLeft, ArrowRight, Loader2 } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { sentlixApi } from '../lib/api';
import type { AppRoute, SessionUser } from '../types';
import { AtmosphericRings, BrandEmblem } from './SentlixShell';

interface UserAuthViewProps {
  onSuccess: (token: string, user: SessionUser) => void;
  onNavigate: (route: AppRoute) => void;
}

export function UserAuthView({ onSuccess, onNavigate }: UserAuthViewProps) {
  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      const res =
        mode === 'register'
          ? await sentlixApi.registerUser({ name: name.trim(), email: email.trim(), password })
          : await sentlixApi.loginUser({ email: email.trim(), password });
      onSuccess(res.token, res.user);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to sign in.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="sentlix-canvas relative flex min-h-screen flex-col items-center justify-center px-4 py-10">
      <AtmosphericRings />

      <div className="relative z-10 w-full max-w-[460px]">
        <div className="sentlix-panel-elevated rounded-2xl p-7 sm:p-10">
          <div className="mb-7 flex items-center justify-center gap-3.5">
            <BrandEmblem size="lg" />
            <div>
              <div className="font-display text-2xl font-bold tracking-[0.14em] text-white leading-tight">
                SENTLIX
              </div>
              <div className="text-[11px] font-medium tracking-[0.16em] text-slate-400">
                USER WORKSPACE
              </div>
            </div>
          </div>

          <div className="mb-6 text-center">
            <h1 className="font-display text-3xl font-bold tracking-tight text-white">
              {mode === 'login' ? (
                <>
                  User <span className="font-semibold text-slate-400">Sign In</span>
                </>
              ) : (
                <>
                  Create <span className="font-semibold text-slate-400">Account</span>
                </>
              )}
            </h1>
            <p className="mt-2.5 text-sm text-slate-400">
              {mode === 'login'
                ? 'Save and manage your personal URL and message scan history.'
                : 'Register a standard account to keep track of your past security scans.'}
            </p>
          </div>

          {/* Segmented mode switch */}
          <div className="mb-6 grid grid-cols-2 gap-1 rounded-xl border border-slate-800 bg-[#081221] p-1">
            <button
              type="button"
              onClick={() => {
                setMode('login');
                setError(null);
              }}
              className={`rounded-lg py-2 text-xs font-semibold transition-colors ${
                mode === 'login'
                  ? 'bg-teal-400/15 text-teal-200 border border-teal-400/30'
                  : 'text-slate-400 hover:text-slate-200 border border-transparent'
              }`}
            >
              Sign In
            </button>
            <button
              type="button"
              onClick={() => {
                setMode('register');
                setError(null);
              }}
              className={`rounded-lg py-2 text-xs font-semibold transition-colors ${
                mode === 'register'
                  ? 'bg-teal-400/15 text-teal-200 border border-teal-400/30'
                  : 'text-slate-400 hover:text-slate-200 border border-transparent'
              }`}
            >
              Register
            </button>
          </div>

          {error && (
            <div role="alert" className="sentlix-error-box mb-5 rounded-xl px-4 py-3 text-[13px]">
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            {mode === 'register' && (
              <div>
                <label htmlFor="user-name" className="mb-2 block text-xs font-medium text-slate-300">
                  Full name
                </label>
                <input
                  id="user-name"
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Enter your name"
                  required
                  className="sentlix-input w-full rounded-xl px-4 py-3 text-sm"
                />
              </div>
            )}

            <div>
              <label htmlFor="user-email" className="mb-2 block text-xs font-medium text-slate-300">
                Email address
              </label>
              <input
                id="user-email"
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@example.com"
                autoComplete="email"
                required
                className="sentlix-input w-full rounded-xl px-4 py-3 text-sm"
              />
            </div>

            <div>
              <label htmlFor="user-password" className="mb-2 block text-xs font-medium text-slate-300">
                Password
              </label>
              <div className="relative flex items-center">
                <input
                  id="user-password"
                  type={showPassword ? 'text' : 'password'}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder={mode === 'register' ? 'At least 8 characters' : 'Enter password'}
                  autoComplete={mode === 'register' ? 'new-password' : 'current-password'}
                  required
                  className="sentlix-input w-full rounded-xl py-3 pl-4 pr-18 text-sm"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  className="absolute right-2 rounded-lg border border-slate-700/70 bg-slate-900/90 px-3 py-1.5 text-xs font-medium text-slate-300 hover:border-teal-400/40 hover:text-teal-200"
                >
                  {showPassword ? 'Hide' : 'Show'}
                </button>
              </div>
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="sentlix-cta mt-2 flex w-full items-center justify-center gap-2 rounded-xl px-5 py-3.5 text-sm font-semibold"
            >
              {submitting ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  Please wait...
                </>
              ) : (
                <>
                  <span>{mode === 'login' ? 'Sign in' : 'Create account'}</span>
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </>
              )}
            </button>
          </form>

          <div className="mt-7 flex items-center justify-between border-t border-slate-800/80 pt-5 text-xs text-slate-400">
            <button
              type="button"
              onClick={() => onNavigate('dashboard')}
              className="inline-flex items-center gap-1.5 text-slate-300 hover:text-teal-200"
            >
              <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
              Back to dashboard
            </button>
            <button
              type="button"
              onClick={() => onNavigate('admin-login')}
              className="text-slate-400 hover:text-teal-200"
            >
              Administrator login
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
