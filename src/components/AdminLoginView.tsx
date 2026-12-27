import { ArrowLeft, ArrowRight, Loader2 } from 'lucide-react';
import { useEffect, useState, type FormEvent } from 'react';
import { sentlixApi } from '../lib/api';
import type { AdminStatus, AppRoute, SessionUser } from '../types';
import { AtmosphericRings, BrandEmblem } from './SentlixShell';

interface AdminLoginViewProps {
  onSuccess: (token: string, user: SessionUser) => void;
  onNavigate: (route: AppRoute) => void;
}

export function AdminLoginView({ onSuccess, onNavigate }: AdminLoginViewProps) {
  const [status, setStatus] = useState<AdminStatus | null>(null);
  const [mode, setMode] = useState<'login' | 'setup'>('login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [displayName, setDisplayName] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [loadingStatus, setLoadingStatus] = useState(true);

  useEffect(() => {
    let active = true;
    sentlixApi
      .getAdminStatus()
      .then((res) => {
        if (!active) return;
        setStatus(res);
        if (!res.configured) {
          setMode('setup');
        } else {
          setMode('login');
        }
      })
      .catch(() => {
        if (!active) return;
        setError('Unable to check server administrator status. Ensure the backend is running.');
      })
      .finally(() => {
        if (active) setLoadingStatus(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);

    const trimmedEmail = email.trim();
    if (!trimmedEmail || !password) {
      setError('Administrator email and password are required.');
      return;
    }

    if (mode === 'setup') {
      if (password.length < 10) {
        setError('Administrator password must be at least 10 characters long.');
        return;
      }
      if (password !== confirmPassword) {
        setError('Passwords do not match.');
        return;
      }
    }

    setSubmitting(true);
    try {
      const res =
        mode === 'setup'
          ? await sentlixApi.setupAdmin({
              email: trimmedEmail,
              password,
              displayName: displayName.trim() || undefined,
            })
          : await sentlixApi.loginAdmin({
              email: trimmedEmail,
              password,
            });
      onSuccess(res.token, res.user);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Authentication failed.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="sentlix-canvas relative flex min-h-screen flex-col items-center justify-center px-4 py-10">
      <AtmosphericRings />

      <div className="relative z-10 w-full max-w-[490px]">
        <div className="sentlix-panel-elevated rounded-2xl p-7 sm:p-10">
          {/* Header emblem + wordmark matching reference layout */}
          <div className="mb-8 flex items-center justify-center gap-4">
            <BrandEmblem size="lg" />
            <div className="text-left">
              <div className="font-display text-2xl font-bold tracking-[0.14em] text-white leading-tight">
                SENTLIX
              </div>
              <div className="text-[11px] font-medium tracking-[0.18em] text-slate-400">
                ADMINISTRATOR ACCESS
              </div>
            </div>
          </div>

          {/* Heading block */}
          <div className="mb-6 text-center">
            <p className="mb-2.5 text-[11px] font-medium tracking-[0.18em] text-slate-300/90">
              {mode === 'setup' ? 'FIRST-RUN PROVISIONING' : 'SEPARATE ADMINISTRATOR SIGN-IN'}
            </p>
            <h1 className="font-display text-4xl font-bold tracking-tight text-white">
              {mode === 'setup' ? (
                <>
                  Admin <span className="font-semibold text-slate-400">Setup</span>
                </>
              ) : (
                <>
                  Admin <span className="font-semibold text-slate-400">Login</span>
                </>
              )}
            </h1>
            <p className="mx-auto mt-3 max-w-sm text-sm leading-relaxed text-slate-400">
              {mode === 'setup'
                ? 'No administrator credentials are provisioned yet. Create the first server-side administrator account to lock setup permanently.'
                : 'Use the administrator credentials provisioned on the SENTLIX server. Regular user accounts cannot sign in here.'}
            </p>
          </div>

          {/* Salted scrypt security notice */}
          <div className="sentlix-info-box mb-4 rounded-xl px-4 py-3 text-[13px] leading-relaxed">
            {mode === 'setup'
              ? 'Your password will be stored on the server as a salted scrypt hash. You can also configure ADMIN_EMAIL and ADMIN_PASSWORD via environment variables.'
              : 'Administrator passwords are stored as salted scrypt hashes. No default administrator credentials are provided.'}
          </div>

          {/* Error notice */}
          {error && (
            <div
              role="alert"
              className="sentlix-error-box mb-5 rounded-xl px-4 py-3 text-[13px] leading-relaxed"
            >
              {error}
            </div>
          )}

          {loadingStatus ? (
            <div className="flex items-center justify-center py-10 text-sm text-slate-400">
              <Loader2 className="mr-2 h-4 w-4 animate-spin text-teal-300" />
              Checking server provisioning status...
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-5" noValidate>
              {mode === 'setup' && (
                <div>
                  <label
                    htmlFor="admin-display-name"
                    className="mb-2 block text-xs font-medium text-slate-300"
                  >
                    Display name (optional)
                  </label>
                  <input
                    id="admin-display-name"
                    type="text"
                    value={displayName}
                    onChange={(e) => setDisplayName(e.target.value)}
                    placeholder="SENTLIX Administrator"
                    autoComplete="name"
                    className="sentlix-input w-full rounded-xl px-4 py-3 text-sm"
                  />
                </div>
              )}

              <div>
                <label
                  htmlFor="admin-email"
                  className="mb-2 block text-xs font-medium text-slate-300"
                >
                  Administrator email
                </label>
                <input
                  id="admin-email"
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="admin@organization.edu"
                  autoComplete="email"
                  required
                  className="sentlix-input w-full rounded-xl px-4 py-3 text-sm"
                />
              </div>

              <div>
                <label
                  htmlFor="admin-password"
                  className="mb-2 block text-xs font-medium text-slate-300"
                >
                  Administrator password
                </label>
                <div className="relative flex items-center">
                  <input
                    id="admin-password"
                    type={showPassword ? 'text' : 'password'}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder={mode === 'setup' ? 'Minimum 10 characters' : 'Enter administrator password'}
                    autoComplete={mode === 'setup' ? 'new-password' : 'current-password'}
                    required
                    className="sentlix-input w-full rounded-xl py-3 pl-4 pr-18 text-sm"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((prev) => !prev)}
                    className="absolute right-2 rounded-lg border border-slate-700/70 bg-slate-900/90 px-3 py-1.5 text-xs font-medium text-slate-300 transition-colors hover:border-teal-400/40 hover:text-teal-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-400/60"
                  >
                    {showPassword ? 'Hide' : 'Show'}
                  </button>
                </div>
              </div>

              {mode === 'setup' && (
                <div>
                  <label
                    htmlFor="admin-password-confirm"
                    className="mb-2 block text-xs font-medium text-slate-300"
                  >
                    Confirm password
                  </label>
                  <input
                    id="admin-password-confirm"
                    type={showPassword ? 'text' : 'password'}
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    placeholder="Re-enter administrator password"
                    autoComplete="new-password"
                    required
                    className="sentlix-input w-full rounded-xl px-4 py-3 text-sm"
                  />
                </div>
              )}

              <button
                type="submit"
                disabled={submitting}
                className="sentlix-cta mt-2 flex w-full items-center justify-center gap-2 rounded-xl px-5 py-3.5 text-sm font-semibold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-400/70"
              >
                {submitting ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    {mode === 'setup' ? 'Provisioning administrator...' : 'Verifying credentials...'}
                  </>
                ) : (
                  <>
                    <span>{mode === 'setup' ? 'Create administrator account' : 'Sign in as administrator'}</span>
                    <ArrowRight className="h-4 w-4" aria-hidden="true" />
                  </>
                )}
              </button>
            </form>
          )}

          {/* Bottom navigation links */}
          <div className="mt-7 flex flex-wrap items-center justify-between gap-3 border-t border-slate-800/80 pt-5 text-xs text-slate-400">
            <button
              type="button"
              onClick={() => onNavigate('dashboard')}
              className="inline-flex items-center gap-1.5 text-slate-300 transition-colors hover:text-teal-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-400/60 rounded"
            >
              <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
              Back to dashboard
            </button>

            {status && !status.configured && (
              <button
                type="button"
                onClick={() => {
                  setError(null);
                  setMode(mode === 'setup' ? 'login' : 'setup');
                }}
                className="text-teal-300/90 transition-colors hover:text-teal-200"
              >
                {mode === 'setup' ? 'Have credentials already?' : 'Run first-time setup'}
              </button>
            )}

            {status?.configured && (
              <span className="text-slate-500">
                Source: {status.source === 'env' ? 'Environment config' : 'Server scrypt store'}
              </span>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
