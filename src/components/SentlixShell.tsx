import {
  BookOpen,
  History,
  LayoutDashboard,
  Link2,
  Lock,
  LogOut,
  Menu,
  MessageSquareWarning,
  ShieldCheck,
  User,
  X,
} from 'lucide-react';
import { useState, type ReactNode } from 'react';
import type { AppRoute, SessionUser } from '../types';

export function AtmosphericRings() {
  return (
    <div className="pointer-events-none fixed inset-0 overflow-hidden" aria-hidden="true">
      {/* Top-right concentric dark teal arcs matching reference screenshot */}
      <svg
        className="absolute -right-40 -top-44 h-[520px] w-[520px] text-teal-400/[0.045]"
        viewBox="0 0 500 500"
        fill="none"
      >
        <circle cx="250" cy="250" r="145" stroke="currentColor" strokeWidth="26" />
        <circle cx="250" cy="250" r="215" stroke="currentColor" strokeWidth="18" />
      </svg>
      {/* Bottom-left subtle outer arc */}
      <svg
        className="absolute -bottom-56 -left-44 h-[460px] w-[460px] text-sky-400/[0.04]"
        viewBox="0 0 460 460"
        fill="none"
      >
        <circle cx="230" cy="230" r="170" stroke="currentColor" strokeWidth="20" />
        <circle cx="230" cy="230" r="215" stroke="currentColor" strokeWidth="2" />
      </svg>
    </div>
  );
}

export function BrandEmblem({ size = 'md' }: { size?: 'sm' | 'md' | 'lg' }) {
  const boxClass =
    size === 'lg'
      ? 'h-12 w-12 rounded-xl'
      : size === 'sm'
        ? 'h-9 w-9 rounded-lg'
        : 'h-10 w-10 rounded-xl';
  const iconClass = size === 'lg' ? 'h-6 w-6' : size === 'sm' ? 'h-4 w-4' : 'h-5 w-5';

  return (
    <div className={`sentlix-shield-badge inline-flex items-center justify-center shrink-0 ${boxClass}`}>
      <ShieldCheck className={`text-emerald-300 ${iconClass}`} strokeWidth={1.85} aria-hidden="true" />
    </div>
  );
}

interface ShellProps {
  route: AppRoute;
  onNavigate: (route: AppRoute) => void;
  user: SessionUser | null;
  onLogout: () => void;
  children: ReactNode;
}

const NAV_ITEMS: Array<{ route: AppRoute; label: string; icon: typeof LayoutDashboard }> = [
  { route: 'dashboard', label: 'Overview', icon: LayoutDashboard },
  { route: 'url-scanner', label: 'URL Scanner', icon: Link2 },
  { route: 'message-scanner', label: 'Message Scanner', icon: MessageSquareWarning },
  { route: 'history', label: 'Scan History', icon: History },
  { route: 'awareness', label: 'Security Guide', icon: BookOpen },
];

const ROUTE_TITLES: Record<AppRoute, string> = {
  dashboard: 'Overview',
  'url-scanner': 'URL Scanner',
  'message-scanner': 'Message Scanner',
  history: 'Scan History',
  awareness: 'Security Awareness',
  login: 'Account Sign In',
  'admin-login': 'Administrator Login',
  admin: 'Admin Console',
};

export function SentlixShell({ route, onNavigate, user, onLogout, children }: ShellProps) {
  const [mobileOpen, setMobileOpen] = useState(false);

  const handleNav = (target: AppRoute) => {
    setMobileOpen(false);
    onNavigate(target);
  };

  const renderSidebarContent = () => (
    <div className="flex h-full flex-col justify-between p-5">
      <div>
        {/* Brand lockup */}
        <button
          type="button"
          onClick={() => handleNav('dashboard')}
          className="mb-8 flex w-full items-center gap-3 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-400/60 rounded-lg"
        >
          <BrandEmblem size="sm" />
          <div className="min-w-0">
            <div className="font-display text-base font-bold tracking-[0.12em] text-white whitespace-nowrap">
              SENTLIX
            </div>
            <div className="text-[11px] tracking-[0.08em] text-slate-400 whitespace-nowrap">
              Threat Analysis
            </div>
          </div>
        </button>

        {/* Primary Navigation */}
        <nav aria-label="Primary navigation" className="space-y-1">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = route === item.route;
            return (
              <button
                key={item.route}
                type="button"
                onClick={() => handleNav(item.route)}
                className={`flex w-full items-center gap-3 rounded-lg px-3.5 py-2.5 text-sm font-medium transition-colors whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-400/60 ${
                  active
                    ? 'bg-teal-400/[0.11] text-teal-200 border border-teal-400/30'
                    : 'text-slate-400 hover:bg-slate-800/60 hover:text-slate-100 border border-transparent'
                }`}
              >
                <Icon className={`h-4 w-4 shrink-0 ${active ? 'text-teal-300' : 'text-slate-500'}`} aria-hidden="true" />
                <span>{item.label}</span>
              </button>
            );
          })}

          <div className="my-4 border-t border-slate-800/80" />

          <button
            type="button"
            onClick={() => handleNav(user?.role === 'admin' ? 'admin' : 'admin-login')}
            className={`flex w-full items-center gap-3 rounded-lg px-3.5 py-2.5 text-sm font-medium transition-colors whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-400/60 ${
              route === 'admin' || route === 'admin-login'
                ? 'bg-teal-400/[0.11] text-teal-200 border border-teal-400/30'
                : 'text-slate-400 hover:bg-slate-800/60 hover:text-slate-100 border border-transparent'
            }`}
          >
            <Lock
              className={`h-4 w-4 shrink-0 ${route === 'admin' || route === 'admin-login' ? 'text-teal-300' : 'text-slate-500'}`}
              aria-hidden="true"
            />
            <span>Admin Console</span>
          </button>
        </nav>
      </div>

      {/* Account section */}
      <div className="border-t border-slate-800/80 pt-4">
        {user ? (
          <div className="space-y-3">
            <div className="px-1">
              <div className="truncate text-sm font-medium text-slate-100">{user.name}</div>
              <div className="truncate text-xs text-slate-400">
                {user.role === 'admin' ? 'Administrator' : 'User'} · {user.email}
              </div>
            </div>
            <button
              type="button"
              onClick={onLogout}
              className="flex w-full items-center justify-center gap-2 rounded-lg border border-slate-700/80 bg-slate-900/60 px-3 py-2 text-xs font-medium text-slate-300 transition-colors hover:border-rose-400/40 hover:text-rose-200 whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-400/60"
            >
              <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
              Sign out
            </button>
          </div>
        ) : (
          <button
            type="button"
            onClick={() => handleNav('login')}
            className="flex w-full items-center justify-center gap-2 rounded-lg border border-slate-700/80 bg-slate-900/60 px-3.5 py-2.5 text-sm font-medium text-slate-200 transition-colors hover:border-teal-400/45 hover:text-teal-200 whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-400/60"
          >
            <User className="h-4 w-4 text-slate-400" aria-hidden="true" />
            User Sign In
          </button>
        )}
      </div>
    </div>
  );

  return (
    <div className="sentlix-canvas relative min-h-screen text-slate-100">
      <AtmosphericRings />

      <div className="relative z-10 flex min-h-screen">
        {/* Desktop Sidebar */}
        <aside className="hidden lg:flex lg:w-64 lg:shrink-0 lg:flex-col border-r border-slate-800/80 bg-[#08101d]/90 backdrop-blur-sm">
          <div className="sticky top-0 h-screen overflow-y-auto">{renderSidebarContent()}</div>
        </aside>

        {/* Mobile Drawer */}
        {mobileOpen && (
          <div className="fixed inset-0 z-50 lg:hidden">
            <div
              className="absolute inset-0 bg-black/70 backdrop-blur-xs"
              onClick={() => setMobileOpen(false)}
              aria-hidden="true"
            />
            <aside className="relative z-10 h-full w-72 max-w-[85vw] border-r border-slate-800 bg-[#08101d]">
              <button
                type="button"
                aria-label="Close navigation menu"
                onClick={() => setMobileOpen(false)}
                className="absolute right-4 top-4 rounded-lg p-2 text-slate-400 hover:bg-slate-800 hover:text-slate-100"
              >
                <X className="h-5 w-5" />
              </button>
              {renderSidebarContent()}
            </aside>
          </div>
        )}

        {/* Main Workspace */}
        <div className="flex min-w-0 flex-1 flex-col">
          {/* Top Header */}
          <header className="sticky top-0 z-30 flex items-center justify-between gap-4 border-b border-slate-800/80 bg-[#060d18]/85 px-4 py-3.5 backdrop-blur-md sm:px-8">
            <div className="flex min-w-0 items-center gap-3">
              <button
                type="button"
                aria-label="Open navigation menu"
                onClick={() => setMobileOpen(true)}
                className="rounded-lg p-2 text-slate-300 hover:bg-slate-800/70 lg:hidden"
              >
                <Menu className="h-5 w-5" />
              </button>
              <div className="flex min-w-0 items-center gap-2 text-sm">
                <span className="hidden text-slate-500 sm:inline whitespace-nowrap">SENTLIX</span>
                <span className="hidden text-slate-600 sm:inline" aria-hidden="true">/</span>
                <span className="truncate font-display font-semibold text-slate-100">
                  {ROUTE_TITLES[route]}
                </span>
              </div>
            </div>

            <div className="flex shrink-0 items-center gap-3">
              {route !== 'url-scanner' && (
                <button
                  type="button"
                  onClick={() => onNavigate('url-scanner')}
                  className="sentlix-cta rounded-lg px-4 py-2 text-xs font-semibold whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-400/60"
                >
                  Scan URL
                </button>
              )}
              {route === 'url-scanner' && (
                <button
                  type="button"
                  onClick={() => onNavigate('message-scanner')}
                  className="sentlix-cta rounded-lg px-4 py-2 text-xs font-semibold whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-400/60"
                >
                  Scan Message
                </button>
              )}
            </div>
          </header>

          {/* Main Content */}
          <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-6 sm:px-8 sm:py-8">
            {children}
          </main>

          {/* Quiet honest footer */}
          <footer className="border-t border-slate-800/60 px-4 py-4 text-xs text-slate-500 sm:px-8">
            <div className="mx-auto flex max-w-6xl flex-col gap-1 sm:flex-row sm:items-center sm:justify-between">
              <span>SENTLIX · Heuristic URL &amp; Message Threat Analysis</span>
              <span>Static pattern inspection only — always verify suspicious requests independently.</span>
            </div>
          </footer>
        </div>
      </div>
    </div>
  );
}
