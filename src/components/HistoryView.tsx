import { Eye, Loader2, Search, Trash2 } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { sentlixApi } from '../lib/api';
import type { AppRoute, ScanRecord } from '../types';
import { formatRelativeTime, RiskIndicator } from './RiskBadge';

interface HistoryViewProps {
  onOpenScan: (scan: ScanRecord) => void;
  onNavigate: (route: AppRoute) => void;
}

export function HistoryView({ onOpenScan, onNavigate }: HistoryViewProps) {
  const [scans, setScans] = useState<ScanRecord[]>([]);
  const [typeFilter, setTypeFilter] = useState<'all' | 'url' | 'message'>('all');
  const [riskFilter, setRiskFilter] = useState<'all' | 'Low' | 'Medium' | 'High'>('all');
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  const fetchScans = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await sentlixApi.getScans({ type: typeFilter, risk: riskFilter, q: search });
      setScans(res.scans);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load scan history.');
    } finally {
      setLoading(false);
    }
  }, [typeFilter, riskFilter, search]);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      void fetchScans();
    }, 150);
    return () => window.clearTimeout(timer);
  }, [fetchScans]);

  const handleDelete = async (id: string) => {
    setDeletingId(id);
    try {
      await sentlixApi.deleteScan(id);
      setScans((prev) => prev.filter((item) => item.id !== id));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to delete scan record.');
    } finally {
      setDeletingId(null);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-2">
        <h1 className="font-display text-2xl font-bold tracking-tight text-white sm:text-3xl">
          Scan <span className="text-slate-400">History</span>
        </h1>
        <p className="max-w-2xl text-sm text-slate-400">
          Review, filter, or remove your recent URL and message inspections. Sign in as a user to keep
          scans tied to your account across sessions.
        </p>
      </div>

      {/* Filters toolbar */}
      <section className="sentlix-panel flex flex-col gap-4 rounded-2xl p-4 lg:flex-row lg:items-center lg:justify-between">
        <div className="relative min-w-0 flex-1 max-w-md">
          <Search
            className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500"
            aria-hidden="true"
          />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Filter by URL or message keyword..."
            aria-label="Search scan history"
            className="sentlix-input w-full rounded-xl py-2.5 pl-10 pr-4 text-sm"
          />
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <div className="flex items-center gap-1 rounded-xl border border-slate-800 bg-[#081221] p-1">
            {(['all', 'url', 'message'] as const).map((t) => (
              <button
                key={t}
                type="button"
                onClick={() => setTypeFilter(t)}
                className={`rounded-lg px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                  typeFilter === t
                    ? 'bg-teal-400/15 text-teal-200 border border-teal-400/30'
                    : 'text-slate-400 hover:text-slate-200 border border-transparent'
                }`}
              >
                {t === 'all' ? 'All Types' : t === 'url' ? 'URLs' : 'Messages'}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-1 rounded-xl border border-slate-800 bg-[#081221] p-1">
            {(['all', 'High', 'Medium', 'Low'] as const).map((r) => (
              <button
                key={r}
                type="button"
                onClick={() => setRiskFilter(r)}
                className={`rounded-lg px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                  riskFilter === r
                    ? 'bg-teal-400/15 text-teal-200 border border-teal-400/30'
                    : 'text-slate-400 hover:text-slate-200 border border-transparent'
                }`}
              >
                {r === 'all' ? 'All Risk' : r}
              </button>
            ))}
          </div>
        </div>
      </section>

      {error && (
        <div role="alert" className="sentlix-error-box rounded-xl px-4 py-3 text-sm">
          {error}
        </div>
      )}

      {/* Table */}
      <section className="sentlix-panel overflow-hidden rounded-2xl">
        {loading ? (
          <div className="flex items-center justify-center py-14 text-sm text-slate-400">
            <Loader2 className="mr-2 h-4 w-4 animate-spin text-teal-300" />
            Loading scan records...
          </div>
        ) : scans.length === 0 ? (
          <div className="px-6 py-14 text-center">
            <p className="text-sm font-medium text-slate-200">No matching scans found.</p>
            <p className="mt-1 text-xs text-slate-500">
              Start a new URL or message inspection to populate your history.
            </p>
            <div className="mt-5 flex justify-center gap-3">
              <button
                type="button"
                onClick={() => onNavigate('url-scanner')}
                className="sentlix-cta rounded-xl px-4 py-2 text-xs font-semibold"
              >
                Scan URL
              </button>
              <button
                type="button"
                onClick={() => onNavigate('message-scanner')}
                className="rounded-xl border border-slate-700 bg-slate-900/60 px-4 py-2 text-xs font-medium text-slate-200 hover:border-teal-400/40"
              >
                Scan Message
              </button>
            </div>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-slate-800/70 bg-slate-950/30 text-xs text-slate-400">
                <tr>
                  <th className="px-6 py-3 font-medium">Type</th>
                  <th className="px-4 py-3 font-medium">Inspected Input</th>
                  <th className="px-4 py-3 font-medium">Classification</th>
                  <th className="px-4 py-3 text-right font-medium">Score</th>
                  <th className="px-4 py-3 text-right font-medium">Findings</th>
                  <th className="px-4 py-3 text-right font-medium">Recorded</th>
                  <th className="px-6 py-3 text-right font-medium">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/60">
                {scans.map((scan) => (
                  <tr key={scan.id} className="transition-colors hover:bg-slate-800/30">
                    <td className="px-6 py-3.5 text-xs font-medium uppercase text-slate-300 whitespace-nowrap">
                      {scan.type}
                    </td>
                    <td className="max-w-sm truncate px-4 py-3.5 font-mono text-xs text-slate-200">
                      {scan.targetPreview}
                    </td>
                    <td className="px-4 py-3.5">
                      <RiskIndicator level={scan.riskLevel} compact />
                    </td>
                    <td className="px-4 py-3.5 text-right font-mono text-xs tabular-nums text-slate-200">
                      {scan.score}/100
                    </td>
                    <td className="px-4 py-3.5 text-right font-mono text-xs tabular-nums text-slate-400">
                      {scan.findingCount}
                    </td>
                    <td className="px-4 py-3.5 text-right text-xs text-slate-500 whitespace-nowrap">
                      {formatRelativeTime(scan.createdAt)}
                    </td>
                    <td className="px-6 py-3.5 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => onOpenScan(scan)}
                          title="Inspect full scan report"
                          className="rounded-lg border border-slate-700/70 bg-slate-900/60 p-1.5 text-slate-300 transition-colors hover:border-teal-400/45 hover:text-teal-200"
                        >
                          <Eye className="h-3.5 w-3.5" aria-hidden="true" />
                        </button>
                        <button
                          type="button"
                          disabled={deletingId === scan.id}
                          onClick={() => void handleDelete(scan.id)}
                          title="Delete scan record"
                          className="rounded-lg border border-slate-700/70 bg-slate-900/60 p-1.5 text-slate-400 transition-colors hover:border-rose-400/45 hover:text-rose-300 disabled:opacity-50"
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
      </section>
    </div>
  );
}
