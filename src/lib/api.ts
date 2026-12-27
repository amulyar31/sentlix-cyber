import type {
  AdminStats,
  AdminStatus,
  AdminUserSummary,
  AuditLogEntry,
  AwarenessTopic,
  CustomKeywordRule,
  OverviewStats,
  ScanRecord,
  SessionUser,
} from '../types';

// Auth bearer token is kept strictly in JS memory (never localStorage or sessionStorage).
let authToken: string | null = null;

// Non-secret tab-scoped tag used only to associate anonymous scans with the current tab.
const TAB_TAG_KEY = 'sentlix_scan_tab_tag';

function getClientTabTag(): string {
  try {
    const existing = window.sessionStorage.getItem(TAB_TAG_KEY);
    if (existing && /^[a-zA-Z0-9_-]{12,64}$/.test(existing)) {
      return existing;
    }
    const bytes = new Uint8Array(16);
    window.crypto.getRandomValues(bytes);
    const created = Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
    window.sessionStorage.setItem(TAB_TAG_KEY, created);
    return created;
  } catch {
    return '';
  }
}

export function setSessionToken(token: string | null): void {
  authToken = token;
}

export function hasSessionToken(): boolean {
  return Boolean(authToken);
}

export class ApiError extends Error {
  status: number;
  constructor(message: string, status: number) {
    super(message);
    this.status = status;
  }
}

async function request<T>(path: string, options: RequestInit = {}): Promise<T> {
  const headers: Record<string, string> = {
    Accept: 'application/json',
    ...((options.headers as Record<string, string>) || {}),
  };

  if (options.body && !headers['Content-Type']) {
    headers['Content-Type'] = 'application/json';
  }
  if (authToken) {
    headers.Authorization = `Bearer ${authToken}`;
  }
  const tabTag = getClientTabTag();
  if (tabTag) {
    headers['X-Sentlix-Client'] = tabTag;
  }

  const response = await fetch(`/api${path}`, {
    ...options,
    headers,
  });

  let data: Record<string, unknown> | null = null;
  try {
    data = (await response.json()) as Record<string, unknown>;
  } catch {
    data = null;
  }

  if (!response.ok) {
    const message =
      (data && typeof data.error === 'string' && data.error) ||
      `Request failed with status ${response.status}.`;
    throw new ApiError(message, response.status);
  }

  return data as T;
}

export const sentlixApi = {
  getOverviewStats: () => request<OverviewStats>('/stats/overview'),
  getAwareness: () => request<{ topics: AwarenessTopic[]; checklist: string[] }>('/awareness'),

  // Auth
  getAdminStatus: () => request<AdminStatus>('/auth/admin-status'),
  setupAdmin: (payload: { email: string; password: string; displayName?: string }) =>
    request<{ token: string; user: SessionUser }>('/auth/admin-setup', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  loginAdmin: (payload: { email: string; password: string }) =>
    request<{ token: string; user: SessionUser }>('/auth/admin-login', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  registerUser: (payload: { name: string; email: string; password: string }) =>
    request<{ token: string; user: SessionUser }>('/auth/register', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  loginUser: (payload: { email: string; password: string }) =>
    request<{ token: string; user: SessionUser }>('/auth/login', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  logout: () => request<{ ok: boolean }>('/auth/logout', { method: 'POST' }),

  // Scanners
  scanUrl: (url: string) =>
    request<{ scan: ScanRecord }>('/scan/url', {
      method: 'POST',
      body: JSON.stringify({ url }),
    }),
  scanMessage: (message: string) =>
    request<{ scan: ScanRecord }>('/scan/message', {
      method: 'POST',
      body: JSON.stringify({ message }),
    }),

  // History
  getScans: (params?: { type?: string; risk?: string; q?: string }) => {
    const query = new URLSearchParams();
    if (params?.type && params.type !== 'all') query.set('type', params.type);
    if (params?.risk && params.risk !== 'all') query.set('risk', params.risk);
    if (params?.q?.trim()) query.set('q', params.q.trim());
    const qs = query.toString();
    return request<{ scans: ScanRecord[] }>(`/scans${qs ? `?${qs}` : ''}`);
  },
  deleteScan: (id: string) =>
    request<{ ok: boolean; id: string }>(`/scans/${encodeURIComponent(id)}`, {
      method: 'DELETE',
    }),

  // Admin Console
  getAdminStats: () => request<AdminStats>('/admin/stats'),
  getAdminScans: (params?: { type?: string; risk?: string; q?: string }) => {
    const query = new URLSearchParams();
    if (params?.type && params.type !== 'all') query.set('type', params.type);
    if (params?.risk && params.risk !== 'all') query.set('risk', params.risk);
    if (params?.q?.trim()) query.set('q', params.q.trim());
    const qs = query.toString();
    return request<{ scans: ScanRecord[] }>(`/admin/scans${qs ? `?${qs}` : ''}`);
  },
  deleteAdminScan: (id: string) =>
    request<{ ok: boolean; id: string }>(`/admin/scans/${encodeURIComponent(id)}`, {
      method: 'DELETE',
    }),
  getAdminKeywords: () => request<{ keywords: CustomKeywordRule[] }>('/admin/keywords'),
  addAdminKeyword: (payload: {
    term: string;
    scope: 'url' | 'message' | 'both';
    severity: 'low' | 'medium' | 'high';
    note: string;
  }) =>
    request<{ keyword: CustomKeywordRule }>('/admin/keywords', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  deleteAdminKeyword: (id: string) =>
    request<{ ok: boolean; id: string }>(`/admin/keywords/${encodeURIComponent(id)}`, {
      method: 'DELETE',
    }),
  getAdminAuditLogs: () => request<{ logs: AuditLogEntry[] }>('/admin/audit-logs'),
  getAdminUsers: () => request<{ users: AdminUserSummary[] }>('/admin/users'),
};
