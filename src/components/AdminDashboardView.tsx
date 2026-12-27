import { Eye, Loader2, Plus, RefreshCw, Search, Trash2 } from 'lucide-react';
import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { sentlixApi } from '../lib/api';
import type {
  AdminStats,
  AdminUserSummary,
  AuditLogEntry,
  CustomKeywordRule,
  ScanRecord,
} from '../types';
import { formatRelativeTime, RiskIndicator } from './RiskBadge';

type AdminTab = 'overview' | 'scans' | 'keywords' | 'users' | 'audit';

interface AdminDashboardViewProps {
  onOpenScan: (scan: ScanRecord) => void;
  onUnauthorized: () => void;
}

export function AdminDashboardView({ onOpenScan, onUnauthorized }: AdminDashboardViewProps) {
  const [tab, setTab] = useState<AdminTab>('overview');
  const [stats, setStats] = useState<AdminStats | null>(null);
  const [scans, setScans] = useState<ScanRecord[]>([]);
  const [keywords, setKeywords] = useState<CustomKeywordRule[]>([]);
  const [users, setUsers] = useState<AdminUserSummary[]>([]);
  const [logs, setLogs] = useState<AuditLogEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Scan search/filter
  const [scanSearch, setScanSearch] = useState('');
  const [scanRisk, setScanRisk] = useState<'all' | 'Low' | 'Medium' | 'High'>('all');

  // New keyword form
  const [term, setTerm] = useState('');
  const [scope, setScope] = useState<'url' | 'message' | 'both'>('both');
  const [severity, setSeverity] = useState<'low' | 'medium' | 'high'>('high');
  const [note, setNote] = useState('');
  const [addingRule, setAddingRule] = useState(false);

  const handleAuthError = useCallback(
    (err: unknown) => {
      if (err && typeof err === 'object' && 'status' in err) {
        const status = (err as { status?: number }).status;
        if (status === 401 || status === 403) {
          onUnauthorized();
          return true;
        }
      }
      return false;
    },
    [onUnauthorized]
  );

  const loadAll = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [statsRes, scansRes, kwRes, usersRes, logsRes] = await Promise.all([
        sentlixApi.getAdminStats(),
        sentlixApi.getAdminScans({ risk: scanRisk, q: scanSearch }),
        sentlixApi.getAdminKeywords(),
        sentlixApi.getAdminUsers(),
        sentlixApi.getAdminAuditLogs(),
      ]);
      setStats(statsRes);
      setScans(scansRes.scans);
      setKeywords(kwRes.keywords);
      setUsers(usersRes.users);
      setLogs(logsRes.logs);
    } catch (err) {
      if (!handleAuthError(err)) {
        setError(err instanceof Error ? err.message : 'Unable to load administrator data.');
      }
    } finally {
      setLoading(false);
    }
  }, [handleAuthError, scanRisk, scanSearch]);

  useEffect(() => {
    void loadAll();
  }, [loadAll]);

  const handleDeleteScan = async (id: string) => {
    try {
      await sentlixApi.deleteAdminScan(id);
      setScans((prev) => prev.filter((s) => s.id !== id));
      const updatedStats = await sentlixApi.getAdminStats();
      setStats(updatedStats);
    } catch (err) {
      if (!handleAuthError(err)) {
        setError(err instanceof Error ? err.message : 'Failed to remove scan.');
      }
    }
  };

  const handleAddKeyword = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!term.trim()) {
      setError('Enter a keyword or domain fragment to add.');
      return;
    }
    setAddingRule(true);
    try {
      const res = await sentlixApi.addAdminKeyword({
        term: term.trim(),
        scope,
        severity,
        note: note.trim(),
      });
      setKeywords((prev) => [res.keyword, ...prev]);
      setTerm('');
      setNote('');
      const [updatedStats, updatedLogs] = await Promise.all([
        sentlixApi.getAdminStats(),
        sentlixApi.getAdminAuditLogs(),
      ]);
      setStats(updatedStats);
      setLogs(updatedLogs.logs);
    } catch (err) {
      if (!handleAuthError(err)) {
        setError(err instanceof Error ? err.message : 'Unable to add watchlist rule.');
      }
    } finally {
      setAddingRule(false);
    }
  };

  const handleDeleteKeyword = async (id: string) => {
    try {
      await sentlixApi.deleteAdminKeyword(id);
      setKeywords((prev) => prev.filter((k) => k.id !== id));
      const [updatedStats, updatedLogs] = await Promise.all([
        sentlixApi.getAdminStats(),
        sentlixApi.getAdminAuditLogs(),
      ]);
      setStats(updatedStats);
      setLogs(updatedLogs.logs);
    } catch (err) {
      if (!handleAuthError(err)) {
        setError(err instanceof Error ? err.message : 'Unable to remove watchlist rule.');
      }
    }
  };

  const maxDailyTotal = Math.max(1, ...(stats?.dailyTrend.map((d) => d.total) ?? [1]));

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold tracking-tight text-white sm:text-3xl">
            Admin <span className="text-slate-400">Console</span>
          </h1>
          <p className="mt-1 text-sm text-slate-400">
            Live server statistics, scan oversight, custom heuristic watchlist rules, and audit trail.
          </p>
        </div>

        <button
          type="button"
          onClick={() => void loadAll()}
          className="inline-flex items-center gap-2 rounded-xl border border-slate-700/80 bg-slate-900/60 px-4 py-2 text-xs font-medium text-slate-200 hover:border-teal-400/45 hover:text-teal-200"
        >
          <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} aria-hidden="true" />
          Refresh Data
        </button>
      </div>

      {/* Navigation Tabs */}
      <div className="flex flex-wrap items-center gap-1 rounded-xl border border-slate-800 bg-[#081221] p-1 w-fit max-w-full overflow-x-auto">
        {(
          [
            { id: 'overview', label: 'Overview' },
            { id: 'scans', label: 'All Scans' },
            { id: 'keywords', label: 'Watchlist Rules' },
            { id: 'users', label: 'Users' },
            { id: 'audit', label: 'Audit Logs' },
          ] as Array<{ id: AdminTab; label: string }>
        ).map((item) => (
          <button
            key={item.id}
            type="button"
            onClick={() => setTab(item.id)}
            className={`rounded-lg px-3.5 py-2 text-xs font-semibold transition-colors whitespace-nowrap ${
              tab === item.id
                ? 'bg-teal-400/15 text-teal-200 border border-teal-400/30'
                : 'text-slate-400 hover:text-slate-200 border border-transparent'
            }`}
          >
            {item.label}
          </button>
        ))}
      </div>

      {error && (
        <div role="alert" className="sentlix-error-box rounded-xl px-4 py-3 text-sm">
          {error}
        </div>
      )}

      {loading && !stats ? (
        <div className="flex items-center justify-center py-16 text-sm text-slate-400">
          <Loader2 className="mr-2 h-4 w-4 animate-spin text-teal-300" />
          Loading administrator metrics...
        </div>
      ) : (
        <>
          {tab === 'overview' && stats && (
            <div className="space-y-6">
              <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
                <div className="sentlix-panel rounded-xl p-5">
                  <div className="text-xs text-slate-400">Total Scans</div>
                  <div className="mt-2 font-display text-3xl font-bold tabular-nums text-white">
                    {stats.totalScans}
                  </div>
                  <div className="mt-1 text-xs text-slate-500 tabular-nums">
                    {stats.urlScans} URL · {stats.messageScans} message
                  </div>
                </div>
                <div className="sentlix-panel rounded-xl p-5">
                  <div className="text-xs text-slate-400">High Risk Flagged</div>
                  <div className="mt-2 font-display text-3xl font-bold tabular-nums text-rose-300">
                    {stats.riskCounts.High}
                  </div>
                  <div className="mt-1 text-xs text-slate-500 tabular-nums">
                    {stats.riskCounts.Medium} medium · {stats.riskCounts.Low} low
                  </div>
                </div>
                <div className="sentlix-panel rounded-xl p-5">
                  <div className="text-xs text-slate-400">Registered Users</div>
                  <div className="mt-2 font-display text-3xl font-bold tabular-nums text-white">
                    {stats.registeredUsers}
                  </div>
                  <div className="mt-1 text-xs text-slate-500">Salted scrypt credentials</div>
                </div>
                <div className="sentlix-panel rounded-xl p-5">
                  <div className="text-xs text-slate-400">Watchlist Rules</div>
                  <div className="mt-2 font-display text-3xl font-bold tabular-nums text-teal-300">
                    {stats.customRuleCount}
                  </div>
                  <div className="mt-1 text-xs text-slate-500">
                    Admin auth: {stats.adminSource === 'env' ? 'Env vars' : 'Stored scrypt'}
                  </div>
                </div>
              </div>

              <div className="grid gap-6 lg:grid-cols-5">
                {/* 14-day scan activity bar chart */}
                <section className="sentlix-panel rounded-2xl p-6 lg:col-span-3">
                  <h2 className="font-display text-base font-semibold text-white">
                    14-Day Scan Activity
                  </h2>
                  <p className="mt-1 text-xs text-slate-400">
                    Daily scan volume recorded on this server (rose indicates High Risk subset).
                  </p>
                  <div className="mt-6 flex h-44 items-end gap-2">
                    {stats.dailyTrend.map((day) => {
                      const heightPct = Math.round((day.total / maxDailyTotal) * 100);
                      const highPct = day.total > 0 ? Math.round((day.high / day.total) * 100) : 0;
                      const label = day.date.slice(5);
                      return (
                        <div
                          key={day.date}
                          className="flex flex-1 flex-col items-center justify-end gap-1.5 h-full"
                          title={`${day.date}: ${day.total} scan(s), ${day.high} high risk`}
                        >
                          <div className="relative flex w-full max-w-[28px] flex-1 items-end">
                            <div
                              className="w-full overflow-hidden rounded-t-md bg-teal-400/35 border border-teal-400/40"
                              style={{ height: day.total > 0 ? `${Math.max(8, heightPct)}%` : '3px' }}
                            >
                              {highPct > 0 && (
                                <div
                                  className="w-full bg-rose-400/80"
                                  style={{ height: `${highPct}%` }}
                                />
                              )}
                            </div>
                          </div>
                          <span className="font-mono text-[10px] text-slate-500 hidden sm:block">
                            {label.slice(3)}
                          </span>
                        </div>
                      );
                    })}
                  </div>
                </section>

                {/* Top triggered heuristic categories */}
                <section className="sentlix-panel rounded-2xl p-6 lg:col-span-2">
                  <h2 className="font-display text-base font-semibold text-white">
                    Top Triggered Categories
                  </h2>
                  {stats.topCategories.length === 0 ? (
                    <p className="mt-6 text-xs text-slate-500">
                      No heuristic findings recorded yet. Scan URLs or messages to populate category counts.
                    </p>
                  ) : (
                    <div className="mt-5 space-y-3.5">
                      {stats.topCategories.map((item) => {
                        const maxCount = Math.max(1, stats.topCategories[0].count);
                        const pct = Math.round((item.count / maxCount) * 100);
                        return (
                          <div key={item.category}>
                            <div className="flex justify-between text-xs">
                              <span className="text-slate-300">{item.category}</span>
                              <span className="font-mono tabular-nums text-slate-400">
                                {item.count}
                              </span>
                            </div>
                            <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-slate-800">
                              <div
                                className="h-full rounded-full bg-teal-400/80"
                                style={{ width: `${pct}%` }}
                              />
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </section>
              </div>
            </div>
          )}

          {tab === 'scans' && (
            <section className="space-y-4">
              <div className="sentlix-panel flex flex-col gap-3 rounded-2xl p-4 sm:flex-row sm:items-center sm:justify-between">
                <div className="relative min-w-0 flex-1 max-w-md">
                  <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500" />
                  <input
                    type="text"
                    value={scanSearch}
                    onChange={(e) => setScanSearch(e.target.value)}
                    placeholder="Search input or user email..."
                    className="sentlix-input w-full rounded-xl py-2.5 pl-10 pr-4 text-sm"
                  />
                </div>
                <div className="flex items-center gap-1 rounded-xl border border-slate-800 bg-[#081221] p-1">
                  {(['all', 'High', 'Medium', 'Low'] as const).map((r) => (
                    <button
                      key={r}
                      type="button"
                      onClick={() => setScanRisk(r)}
                      className={`rounded-lg px-3 py-1.5 text-xs font-medium ${
                        scanRisk === r
                          ? 'bg-teal-400/15 text-teal-200 border border-teal-400/30'
                          : 'text-slate-400 hover:text-slate-200 border border-transparent'
                      }`}
                    >
                      {r === 'all' ? 'All' : r}
                    </button>
                  ))}
                </div>
              </div>

              <div className="sentlix-panel overflow-hidden rounded-2xl">
                {scans.length === 0 ? (
                  <div className="px-6 py-12 text-center text-sm text-slate-400">
                    No scan records match the current filter.
                  </div>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-sm">
                      <thead className="border-b border-slate-800/70 bg-slate-950/30 text-xs text-slate-400">
                        <tr>
                          <th className="px-5 py-3 font-medium">Type</th>
                          <th className="px-4 py-3 font-medium">Input</th>
                          <th className="px-4 py-3 font-medium">Owner</th>
                          <th className="px-4 py-3 font-medium">Risk</th>
                          <th className="px-4 py-3 text-right font-medium">Score</th>
                          <th className="px-4 py-3 text-right font-medium">Time</th>
                          <th className="px-5 py-3 text-right font-medium">Actions</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-800/60">
                        {scans.map((scan) => (
                          <tr key={scan.id} className="hover:bg-slate-800/30">
                            <td className="px-5 py-3 text-xs uppercase text-slate-300 whitespace-nowrap">
                              {scan.type}
                            </td>
                            <td className="max-w-xs truncate px-4 py-3 font-mono text-xs text-slate-200">
                              {scan.targetPreview}
                            </td>
                            <td className="px-4 py-3 text-xs text-slate-400 whitespace-nowrap">
                              {scan.ownerEmail || 'Guest'}
                            </td>
                            <td className="px-4 py-3">
                              <RiskIndicator level={scan.riskLevel} compact />
                            </td>
                            <td className="px-4 py-3 text-right font-mono text-xs tabular-nums text-slate-200">
                              {scan.score}
                            </td>
                            <td className="px-4 py-3 text-right text-xs text-slate-500 whitespace-nowrap">
                              {formatRelativeTime(scan.createdAt)}
                            </td>
                            <td className="px-5 py-3 text-right whitespace-nowrap">
                              <div className="inline-flex items-center gap-1.5">
                                <button
                                  type="button"
                                  onClick={() => onOpenScan(scan)}
                                  title="Open scan details"
                                  className="rounded-lg border border-slate-700/70 bg-slate-900/60 p-1.5 text-slate-300 hover:border-teal-400/45 hover:text-teal-200"
                                >
                                  <Eye className="h-3.5 w-3.5" aria-hidden="true" />
                                </button>
                                <button
                                  type="button"
                                  onClick={() => void handleDeleteScan(scan.id)}
                                  title="Delete scan"
                                  className="rounded-lg border border-slate-700/70 bg-slate-900/60 p-1.5 text-slate-400 hover:border-rose-400/45 hover:text-rose-300"
                                >
                                  <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                                </button>
                              </div>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            </section>
          )}

          {tab === 'keywords' && (
            <div className="space-y-6">
              <section className="sentlix-panel rounded-2xl p-6">
                <h2 className="font-display text-base font-semibold text-white">
                  Add Custom Watchlist Rule
                </h2>
                <p className="mt-1 text-xs text-slate-400">
                  Terms added here are enforced immediately by the URL and Message scanners.
                </p>
                <form onSubmit={handleAddKeyword} className="mt-4 grid gap-3 md:grid-cols-12">
                  <input
                    type="text"
                    value={term}
                    onChange={(e) => setTerm(e.target.value)}
                    placeholder="Keyword or domain fragment (e.g. refund-claim)"
                    className="sentlix-input rounded-xl px-4 py-2.5 text-sm md:col-span-4"
                    required
                  />
                  <select
                    value={scope}
                    onChange={(e) => setScope(e.target.value as 'url' | 'message' | 'both')}
                    aria-label="Rule scope"
                    className="sentlix-input rounded-xl px-3 py-2.5 text-sm md:col-span-2"
                  >
                    <option value="both">URL &amp; Message</option>
                    <option value="url">URL only</option>
                    <option value="message">Message only</option>
                  </select>
                  <select
                    value={severity}
                    onChange={(e) => setSeverity(e.target.value as 'low' | 'medium' | 'high')}
                    aria-label="Rule severity"
                    className="sentlix-input rounded-xl px-3 py-2.5 text-sm md:col-span-2"
                  >
                    <option value="high">High (+24–28 pts)</option>
                    <option value="medium">Medium (+14–16 pts)</option>
                    <option value="low">Low (+8 pts)</option>
                  </select>
                  <input
                    type="text"
                    value={note}
                    onChange={(e) => setNote(e.target.value)}
                    placeholder="Explanation note (optional)"
                    className="sentlix-input rounded-xl px-4 py-2.5 text-sm md:col-span-2"
                  />
                  <button
                    type="submit"
                    disabled={addingRule}
                    className="sentlix-cta inline-flex items-center justify-center gap-1.5 rounded-xl px-4 py-2.5 text-sm font-semibold md:col-span-2"
                  >
                    <Plus className="h-4 w-4" aria-hidden="true" />
                    Add Rule
                  </button>
                </form>
              </section>

              <section className="sentlix-panel overflow-hidden rounded-2xl">
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-sm">
                    <thead className="border-b border-slate-800/70 bg-slate-950/30 text-xs text-slate-400">
                      <tr>
                        <th className="px-6 py-3 font-medium">Term</th>
                        <th className="px-4 py-3 font-medium">Scope</th>
                        <th className="px-4 py-3 font-medium">Severity</th>
                        <th className="px-4 py-3 font-medium">Note</th>
                        <th className="px-6 py-3 text-right font-medium">Remove</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-800/60">
                      {keywords.map((kw) => (
                        <tr key={kw.id} className="hover:bg-slate-800/30">
                          <td className="px-6 py-3.5 font-mono text-xs text-teal-200">{kw.term}</td>
                          <td className="px-4 py-3.5 text-xs uppercase text-slate-300">{kw.scope}</td>
                          <td className="px-4 py-3.5 text-xs capitalize text-slate-200">{kw.severity}</td>
                          <td className="px-4 py-3.5 text-xs text-slate-400">{kw.note || '—'}</td>
                          <td className="px-6 py-3.5 text-right">
                            <button
                              type="button"
                              onClick={() => void handleDeleteKeyword(kw.id)}
                              title="Remove rule"
                              className="rounded-lg border border-slate-700/70 bg-slate-900/60 p-1.5 text-slate-400 hover:border-rose-400/45 hover:text-rose-300"
                            >
                              <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </section>
            </div>
          )}

          {tab === 'users' && (
            <section className="sentlix-panel overflow-hidden rounded-2xl">
              {users.length === 0 ? (
                <div className="px-6 py-12 text-center text-sm text-slate-400">
                  No standard user accounts have registered yet.
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-sm">
                    <thead className="border-b border-slate-800/70 bg-slate-950/30 text-xs text-slate-400">
                      <tr>
                        <th className="px-6 py-3 font-medium">Name</th>
                        <th className="px-4 py-3 font-medium">Email</th>
                        <th className="px-4 py-3 text-right font-medium">Scans</th>
                        <th className="px-4 py-3 text-right font-medium">Created</th>
                        <th className="px-6 py-3 text-right font-medium">Last Sign-In</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-800/60">
                      {users.map((u) => (
                        <tr key={u.id} className="hover:bg-slate-800/30">
                          <td className="px-6 py-3.5 text-sm font-medium text-white">{u.name}</td>
                          <td className="px-4 py-3.5 font-mono text-xs text-slate-300">{u.email}</td>
                          <td className="px-4 py-3.5 text-right font-mono text-xs tabular-nums text-slate-200">
                            {u.scanCount}
                          </td>
                          <td className="px-4 py-3.5 text-right text-xs text-slate-500 whitespace-nowrap">
                            {formatRelativeTime(u.createdAt)}
                          </td>
                          <td className="px-6 py-3.5 text-right text-xs text-slate-500 whitespace-nowrap">
                            {u.lastLoginAt ? formatRelativeTime(u.lastLoginAt) : '—'}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </section>
          )}

          {tab === 'audit' && (
            <section className="sentlix-panel overflow-hidden rounded-2xl">
              {logs.length === 0 ? (
                <div className="px-6 py-12 text-center text-sm text-slate-400">
                  No administrative or authentication events logged yet.
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-sm">
                    <thead className="border-b border-slate-800/70 bg-slate-950/30 text-xs text-slate-400">
                      <tr>
                        <th className="px-6 py-3 font-medium">Event</th>
                        <th className="px-4 py-3 font-medium">Actor</th>
                        <th className="px-4 py-3 font-medium">Detail</th>
                        <th className="px-6 py-3 text-right font-medium">Time</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-800/60">
                      {logs.map((log) => (
                        <tr key={log.id} className="hover:bg-slate-800/30">
                          <td className="px-6 py-3 font-mono text-xs text-teal-200 whitespace-nowrap">
                            {log.action}
                          </td>
                          <td className="px-4 py-3 text-xs text-slate-300 whitespace-nowrap">
                            {log.actor}
                          </td>
                          <td className="px-4 py-3 text-xs text-slate-400">{log.detail}</td>
                          <td className="px-6 py-3 text-right text-xs text-slate-500 whitespace-nowrap">
                            {formatRelativeTime(log.createdAt)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </section>
          )}
        </>
      )}
    </div>
  );
}
