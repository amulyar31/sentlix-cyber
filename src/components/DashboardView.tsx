import {
  ArrowRight,
  BookOpen,
  History,
  Link2,
  MessageSquareWarning,
  ShieldCheck,
} from 'lucide-react';
import { useEffect, useState, type FormEvent } from 'react';
import { sentlixApi } from '../lib/api';
import type { AppRoute, OverviewStats, ScanRecord } from '../types';
import { formatRelativeTime, RiskIndicator } from './RiskBadge';

interface DashboardViewProps {
  onNavigate: (route: AppRoute) => void;
  onQuickScanUrl: (url: string) => void;
  onOpenScan: (scan: ScanRecord) => void;
}

export function DashboardView({ onNavigate, onQuickScanUrl, onOpenScan }: DashboardViewProps) {
  const [quickUrl, setQuickUrl] = useState('');
  const [stats, setStats] = useState<OverviewStats | null>(null);
  const [recentScans, setRecentScans] = useState<ScanRecord[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    Promise.all([sentlixApi.getOverviewStats(), sentlixApi.getScans()])
      .then(([overview, history]) => {
        if (!active) return;
        setStats(overview);
        setRecentScans(history.scans.slice(0, 5));
      })
      .catch(() => {
        // Leave graceful empty defaults if backend unreachable
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const handleQuickSubmit = (e: FormEvent) => {
    e.preventDefault();
    const trimmed = quickUrl.trim();
    if (!trimmed) {
      onNavigate('url-scanner');
      return;
    }
    onQuickScanUrl(trimmed);
  };

  return (
    <div className="space-y-8">
      {/* Hero section with quick URL inspection */}
      <section className="sentlix-panel rounded-2xl p-6 sm:p-8">
        <div className="max-w-3xl">
          <p className="mb-2 text-xs font-medium tracking-[0.14em] text-teal-300/90">
            Heuristic Threat Inspection
          </p>
          <h1 className="font-display text-3xl font-bold tracking-tight text-white sm:text-4xl [text-wrap:balance]">
            Inspect suspicious links and messages <span className="text-slate-400">before you act.</span>
          </h1>
          <p className="mt-3 max-w-2xl text-sm leading-relaxed text-slate-400 sm:text-base">
            SENTLIX evaluates website URLs and text messages against transparent phishing, impersonation,
            urgency, and obfuscation rules without contacting external targets.
          </p>
        </div>

        <form onSubmit={handleQuickSubmit} className="mt-6 flex flex-col gap-3 sm:flex-row">
          <input
            type="text"
            value={quickUrl}
            onChange={(e) => setQuickUrl(e.target.value)}
            placeholder="Paste a URL to inspect (e.g. http://secure-login.example.xyz/verify)"
            aria-label="URL to inspect"
            className="sentlix-input min-w-0 flex-1 rounded-xl px-4 py-3 text-sm font-mono"
          />
          <button
            type="submit"
            className="sentlix-cta inline-flex items-center justify-center gap-2 rounded-xl px-6 py-3 text-sm font-semibold whitespace-nowrap shrink-0"
          >
            Analyze URL
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </button>
        </form>

        <div className="mt-4 flex flex-wrap items-center gap-x-5 gap-y-2 text-xs text-slate-400">
          <button
            type="button"
            onClick={() => onNavigate('message-scanner')}
            className="inline-flex items-center gap-1.5 text-slate-300 transition-colors hover:text-teal-200"
          >
            <MessageSquareWarning className="h-3.5 w-3.5 text-teal-300" aria-hidden="true" />
            Open Message Scanner
          </button>
          <span className="text-slate-700" aria-hidden="true">·</span>
          <button
            type="button"
            onClick={() => onNavigate('awareness')}
            className="inline-flex items-center gap-1.5 text-slate-300 transition-colors hover:text-teal-200"
          >
            <BookOpen className="h-3.5 w-3.5 text-teal-300" aria-hidden="true" />
            Read detection limits &amp; safety guide
          </button>
        </div>
      </section>

      {/* Aggregate metrics strip */}
      <section aria-label="Analysis metrics" className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <div className="sentlix-panel rounded-xl p-5">
          <div className="text-xs font-medium text-slate-400">Total Scans Recorded</div>
          <div className="mt-2 font-display text-3xl font-bold tabular-nums text-white">
            {loading ? '—' : (stats?.totalScans ?? 0)}
          </div>
          <div className="mt-1.5 text-xs text-slate-500 tabular-nums">
            {loading ? 'Loading...' : `${stats?.urlScans ?? 0} URLs · ${stats?.messageScans ?? 0} messages`}
          </div>
        </div>

        <div className="sentlix-panel rounded-xl p-5">
          <div className="text-xs font-medium text-slate-400">High Risk Flagged</div>
          <div className="mt-2 font-display text-3xl font-bold tabular-nums text-rose-300">
            {loading ? '—' : (stats?.highRisk ?? 0)}
          </div>
          <div className="mt-1.5 text-xs text-slate-500">Score 55 or higher</div>
        </div>

        <div className="sentlix-panel rounded-xl p-5">
          <div className="text-xs font-medium text-slate-400">Medium Risk</div>
          <div className="mt-2 font-display text-3xl font-bold tabular-nums text-amber-300">
            {loading ? '—' : (stats?.mediumRisk ?? 0)}
          </div>
          <div className="mt-1.5 text-xs text-slate-500">Score 25 to 54</div>
        </div>

        <div className="sentlix-panel rounded-xl p-5">
          <div className="text-xs font-medium text-slate-400">Low Risk</div>
          <div className="mt-2 font-display text-3xl font-bold tabular-nums text-emerald-300">
            {loading ? '—' : (stats?.lowRisk ?? 0)}
          </div>
          <div className="mt-1.5 text-xs text-slate-500">Score 0 to 24</div>
        </div>
      </section>

      {/* Primary Modules Split */}
      <section className="grid gap-5 md:grid-cols-2">
        <div className="sentlix-panel flex flex-col justify-between rounded-2xl p-6">
          <div>
            <div className="mb-4 flex items-center gap-3">
              <div className="sentlix-shield-badge flex h-10 w-10 items-center justify-center rounded-xl">
                <Link2 className="h-5 w-5 text-emerald-300" aria-hidden="true" />
              </div>
              <div>
                <h2 className="font-display text-lg font-semibold text-white">URL Scanner</h2>
                <p className="text-xs text-slate-400">Static structure &amp; impersonation checks</p>
              </div>
            </div>
            <p className="text-sm leading-relaxed text-slate-400">
              Validates link syntax and inspects transport security, raw IP hosts, Punycode domains,
              nested subdomains, brand impersonation, shorteners, suspicious paths, and executable
              extensions—without visiting the remote website.
            </p>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('url-scanner')}
            className="mt-6 inline-flex items-center gap-1.5 text-sm font-semibold text-teal-300 transition-colors hover:text-teal-200 self-start"
          >
            Launch URL Scanner
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        <div className="sentlix-panel flex flex-col justify-between rounded-2xl p-6">
          <div>
            <div className="mb-4 flex items-center gap-3">
              <div className="sentlix-shield-badge flex h-10 w-10 items-center justify-center rounded-xl">
                <MessageSquareWarning className="h-5 w-5 text-emerald-300" aria-hidden="true" />
              </div>
              <div>
                <h2 className="font-display text-lg font-semibold text-white">Message Scanner</h2>
                <p className="text-xs text-slate-400">Fraud wording &amp; embedded-link inspection</p>
              </div>
            </div>
            <p className="text-sm leading-relaxed text-slate-400">
              Evaluates SMS, email, and chat text for urgency pressure, OTP/credential requests,
              financial lures, threats, hidden Unicode characters, and embedded URLs with safe
              inline phrase highlighting.
            </p>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('message-scanner')}
            className="mt-6 inline-flex items-center gap-1.5 text-sm font-semibold text-teal-300 transition-colors hover:text-teal-200 self-start"
          >
            Launch Message Scanner
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>
      </section>

      {/* Recent Scans Table */}
      <section className="sentlix-panel rounded-2xl overflow-hidden">
        <div className="flex items-center justify-between gap-4 border-b border-slate-800/80 px-6 py-4">
          <div className="flex items-center gap-2.5">
            <History className="h-4 w-4 text-teal-300" aria-hidden="true" />
            <h2 className="font-display text-base font-semibold text-white">Your Recent Scans</h2>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('history')}
            className="text-xs font-medium text-teal-300 transition-colors hover:text-teal-200 whitespace-nowrap"
          >
            View all history
          </button>
        </div>

        {loading ? (
          <div className="px-6 py-10 text-center text-sm text-slate-500">Loading recent scans...</div>
        ) : recentScans.length === 0 ? (
          <div className="px-6 py-12 text-center">
            <p className="text-sm text-slate-300">No scans recorded in this session yet.</p>
            <p className="mt-1 text-xs text-slate-500">
              Run a URL or message check above to inspect results and build your scan history.
            </p>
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
                  <th className="px-6 py-3 text-right font-medium">Time</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/60">
                {recentScans.map((scan) => (
                  <tr
                    key={scan.id}
                    onClick={() => onOpenScan(scan)}
                    className="cursor-pointer transition-colors hover:bg-slate-800/35"
                  >
                    <td className="px-6 py-3.5 text-xs font-medium text-slate-300 uppercase whitespace-nowrap">
                      {scan.type}
                    </td>
                    <td className="max-w-xs truncate px-4 py-3.5 font-mono text-xs text-slate-200">
                      {scan.targetPreview}
                    </td>
                    <td className="px-4 py-3.5">
                      <RiskIndicator level={scan.riskLevel} compact />
                    </td>
                    <td className="px-4 py-3.5 text-right font-mono text-xs tabular-nums text-slate-200">
                      {scan.score}/100
                    </td>
                    <td className="px-6 py-3.5 text-right text-xs text-slate-500 whitespace-nowrap">
                      {formatRelativeTime(scan.createdAt)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* Honest limitation callout */}
      <section className="sentlix-info-box flex items-start gap-3.5 rounded-2xl px-5 py-4 text-sm leading-relaxed">
        <ShieldCheck className="mt-0.5 h-5 w-5 shrink-0 text-teal-300" aria-hidden="true" />
        <div>
          <span className="font-semibold text-teal-200">Detection Scope &amp; Limitations:</span>{' '}
          SENTLIX relies strictly on deterministic heuristic rules executed on the backend. It never
          opens external links or queries third-party reputation APIs. A &ldquo;Low Risk&rdquo; result
          indicates fewer suspicious patterns were matched—never treat it as proof that a website or
          message is completely safe.
        </div>
      </section>
    </div>
  );
}
