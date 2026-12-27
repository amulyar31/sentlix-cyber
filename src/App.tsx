/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useCallback, useEffect, useState } from 'react';
import { AdminDashboardView } from './components/AdminDashboardView';
import { AdminLoginView } from './components/AdminLoginView';
import { AwarenessView } from './components/AwarenessView';
import { DashboardView } from './components/DashboardView';
import { HistoryView } from './components/HistoryView';
import { MessageScannerView } from './components/MessageScannerView';
import { SentlixShell } from './components/SentlixShell';
import { UrlScannerView } from './components/UrlScannerView';
import { UserAuthView } from './components/UserAuthView';
import { sentlixApi, setSessionToken } from './lib/api';
import type { AppRoute, ScanRecord, SessionUser } from './types';

function routeFromPathname(pathname: string): AppRoute {
  const clean = pathname.replace(/\/+$/, '') || '/';
  if (clean === '/admin-login') return 'admin-login';
  if (clean === '/admin') return 'admin';
  if (clean === '/login' || clean === '/register') return 'login';
  if (clean === '/url-scanner') return 'url-scanner';
  if (clean === '/message-scanner') return 'message-scanner';
  if (clean === '/history') return 'history';
  if (clean === '/awareness') return 'awareness';
  return 'dashboard';
}

function pathnameFromRoute(route: AppRoute): string {
  switch (route) {
    case 'url-scanner':
      return '/url-scanner';
    case 'message-scanner':
      return '/message-scanner';
    case 'history':
      return '/history';
    case 'awareness':
      return '/awareness';
    case 'login':
      return '/login';
    case 'admin-login':
      return '/admin-login';
    case 'admin':
      return '/admin';
    default:
      return '/';
  }
}

export default function App() {
  const [route, setRoute] = useState<AppRoute>(() => routeFromPathname(window.location.pathname));
  const [user, setUser] = useState<SessionUser | null>(null);
  const [pendingQuickUrl, setPendingQuickUrl] = useState('');
  const [selectedScan, setSelectedScan] = useState<ScanRecord | null>(null);

  const navigate = useCallback((next: AppRoute) => {
    setRoute(next);
    const nextPath = pathnameFromRoute(next);
    if (window.location.pathname !== nextPath) {
      window.history.pushState({}, '', nextPath);
    }
    window.scrollTo({ top: 0, behavior: 'auto' });
  }, []);

  useEffect(() => {
    const onPopState = () => {
      setRoute(routeFromPathname(window.location.pathname));
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  // Guard /admin when unauthenticated or not an administrator
  useEffect(() => {
    if (route === 'admin' && user?.role !== 'admin') {
      navigate('admin-login');
    }
  }, [route, user, navigate]);

  const handleAdminAuthSuccess = (token: string, adminUser: SessionUser) => {
    setSessionToken(token);
    setUser(adminUser);
    navigate('admin');
  };

  const handleUserAuthSuccess = (token: string, normalUser: SessionUser) => {
    setSessionToken(token);
    setUser(normalUser);
    navigate('dashboard');
  };

  const handleLogout = async () => {
    try {
      await sentlixApi.logout();
    } catch {
      // Clear local session regardless of network outcome
    }
    setSessionToken(null);
    setUser(null);
    navigate('dashboard');
  };

  const handleQuickScanUrl = (url: string) => {
    setSelectedScan(null);
    setPendingQuickUrl(url);
    navigate('url-scanner');
  };

  const handleOpenScan = (scan: ScanRecord) => {
    setSelectedScan(scan);
    navigate(scan.type === 'url' ? 'url-scanner' : 'message-scanner');
  };

  // Dedicated full-viewport auth pages matching the reference Admin Login interface
  if (route === 'admin-login') {
    return <AdminLoginView onSuccess={handleAdminAuthSuccess} onNavigate={navigate} />;
  }

  if (route === 'login') {
    return <UserAuthView onSuccess={handleUserAuthSuccess} onNavigate={navigate} />;
  }

  return (
    <SentlixShell route={route} onNavigate={navigate} user={user} onLogout={() => void handleLogout()}>
      {route === 'dashboard' && (
        <DashboardView
          onNavigate={navigate}
          onQuickScanUrl={handleQuickScanUrl}
          onOpenScan={handleOpenScan}
        />
      )}
      {route === 'url-scanner' && (
        <UrlScannerView
          initialUrl={pendingQuickUrl}
          initialResult={selectedScan?.type === 'url' ? selectedScan : null}
          onInitialConsumed={() => setPendingQuickUrl('')}
        />
      )}
      {route === 'message-scanner' && (
        <MessageScannerView
          initialResult={selectedScan?.type === 'message' ? selectedScan : null}
        />
      )}
      {route === 'history' && (
        <HistoryView onOpenScan={handleOpenScan} onNavigate={navigate} />
      )}
      {route === 'awareness' && <AwarenessView />}
      {route === 'admin' && user?.role === 'admin' && (
        <AdminDashboardView
          onOpenScan={handleOpenScan}
          onUnauthorized={() => {
            setSessionToken(null);
            setUser(null);
            navigate('admin-login');
          }}
        />
      )}
    </SentlixShell>
  );
}
