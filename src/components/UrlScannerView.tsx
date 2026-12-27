import { ArrowRight, Info, Link2, Loader2, RotateCcw, ShieldCheck } from 'lucide-react';
import { useEffect, useState, type FormEvent } from 'react';
import { sentlixApi } from '../lib/api';
import type { ScanRecord } from '../types';
import { getRiskBarClass, getRiskTextClass, RiskIndicator, SeverityLabel } from './RiskBadge';

const SAMPLE_URLS = [
  {
    label: 'Brand impersonation sample',
    url: 'http://paypal-secure-verify.account-update.example.xyz/login?redirect=http://203.0.113.10',
  },
  {
    label: 'Raw IP executable sample',
    url: 'http://198.51.100.42:8080/invoice.pdf.exe',
  },
  {
    label: 'Standard documentation URL',
    url: 'https://developer.mozilla.org/en-US/docs/Web/Security',
  },
];

interface UrlScannerViewProps {
  initialUrl?: string;
  initialResult?: ScanRecord | null;
  onInitialConsumed?: () => void;
}

export function UrlScannerView({
  initialUrl = '',
  initialResult = null,
  onInitialConsumed,
}: UrlScannerViewProps) {
  const [urlInput, setUrlInput] = useState(initialUrl);
  const [result, setResult] = useState<ScanRecord | null>(initialResult);
  const [error, setError] = useState<string | null>(null);
  const [scanning, setScanning] = useState(false);

  const runScan = async (value: string) => {
    setError(null);
    const trimmed = value.trim();
    if (!trimmed) {
      setError('Please enter a website URL to inspect.');
      return;
    }

    setScanning(true);
    try {
      const response = await sentlixApi.scanUrl(trimmed);
      setResult(response.scan);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to scan the URL.');
    } finally {
      setScanning(false);
    }
  };

  useEffect(() => {
    if (initialUrl) {
      setUrlInput(initialUrl);
      void runScan(initialUrl);
      onInitialConsumed?.();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initialUrl]);

  useEffect(() => {
    if (initialResult && initialResult.type === 'url') {
      setResult(initialResult);
      setUrlInput(initialResult.target);
    }
  }, [initialResult]);

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    void runScan(urlInput);
  };

  const analysis = result?.urlResult;

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-2">
        <h1 className="font-display text-2xl font-bold tracking-tight text-white sm:text-3xl">
          URL <span className="text-slate-400">Scanner</span>
        </h1>
        <p className="max-w-2xl text-sm text-slate-400">
          Enter any http:// or https:// website link to run static heuristic inspection for phishing,
          impersonation, obfuscation, and unsafe transport indicators.
        </p>
      </div>

      {/* Input Panel */}
      <section className="sentlix-panel rounded-2xl p-6">
        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label htmlFor="url-scanner-input" className="mb-2 block text-xs font-medium text-slate-300">
              Website URL
            </label>
            <div className="flex flex-col gap-3 sm:flex-row">
              <div className="relative min-w-0 flex-1">
                <Link2
                  className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500"
                  aria-hidden="true"
                />
                <input
                  id="url-scanner-input"
                  type="text"
                  value={urlInput}
                  onChange={(e) => setUrlInput(e.target.value)}
                  placeholder="https://example.com/login"
                  spellCheck={false}
                  autoComplete="off"
                  className="sentlix-input w-full rounded-xl py-3 pl-10 pr-4 text-sm font-mono"
                />
              </div>
              <button
                type="submit"
                disabled={scanning}
                className="sentlix-cta inline-flex items-center justify-center gap-2 rounded-xl px-6 py-3 text-sm font-semibold whitespace-nowrap shrink-0"
              >
                {scanning ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    Scanning...
                  </>
                ) : (
                  <>
                    Analyze URL
                    <ArrowRight className="h-4 w-4" aria-hidden="true" />
                  </>
                )}
              </button>
              {(urlInput || result) && (
                <button
                  type="button"
                  onClick={() => {
                    setUrlInput('');
                    setResult(null);
                    setError(null);
                  }}
                  className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-slate-700/80 bg-slate-900/60 px-4 py-3 text-xs font-medium text-slate-300 transition-colors hover:border-slate-500 hover:text-white whitespace-nowrap shrink-0"
                >
                  <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                  Clear
                </button>
              )}
            </div>
          </div>

          {/* Safe test samples */}
          <div className="flex flex-wrap items-center gap-2 pt-1">
            <span className="text-xs text-slate-500">Test examples:</span>
            {SAMPLE_URLS.map((sample) => (
              <button
                key={sample.label}
                type="button"
                onClick={() => {
                  setUrlInput(sample.url);
                  setError(null);
                }}
                className="rounded-lg border border-slate-700/70 bg-slate-900/50 px-3 py-1.5 text-xs text-slate-300 transition-colors hover:border-teal-400/45 hover:text-teal-200 whitespace-nowrap"
              >
                {sample.label}
              </button>
            ))}
          </div>

          {error && (
            <div role="alert" className="sentlix-error-box rounded-xl px-4 py-3 text-[13px]">
              {error}
            </div>
          )}
        </form>
      </section>

      {/* Results View */}
      {analysis && (
        <div className="space-y-6">
          {/* Risk Classification Summary */}
          <section className="sentlix-panel rounded-2xl p-6">
            <div className="flex flex-col gap-5 lg:flex-row lg:items-center lg:justify-between">
              <div className="space-y-2 min-w-0">
                <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                  <RiskIndicator level={analysis.riskLevel} />
                  <span className="text-slate-700" aria-hidden="true">·</span>
                  <span className="text-xs text-slate-400 tabular-nums">
                    {analysis.findings.length} {analysis.findings.length === 1 ? 'finding' : 'findings'}
                  </span>
                  <span className="text-slate-700" aria-hidden="true">·</span>
                  <span className="text-xs text-slate-400">{analysis.parsed.protocol}</span>
                </div>
                <p className="max-w-2xl text-sm leading-relaxed text-slate-200">{analysis.summary}</p>
                <div className="truncate font-mono text-xs text-slate-400" title={analysis.parsed.normalizedUrl}>
                  {analysis.parsed.normalizedUrl}
                </div>
              </div>

              <div className="shrink-0 lg:text-right">
                <div className="text-xs text-slate-400">Heuristic Risk Score</div>
                <div className={`font-display text-4xl font-bold tabular-nums ${getRiskTextClass(analysis.riskLevel)}`}>
                  {analysis.score}
                  <span className="text-lg font-medium text-slate-500">/100</span>
                </div>
              </div>
            </div>

            {/* Score bar */}
            <div className="mt-5">
              <div className="h-2.5 w-full overflow-hidden rounded-full bg-slate-800">
                <div
                  className={`h-full rounded-full transition-all duration-300 ${getRiskBarClass(analysis.riskLevel)}`}
                  style={{ width: `${Math.max(4, analysis.score)}%` }}
                />
              </div>
              <div className="mt-2 flex justify-between text-[11px] text-slate-500 tabular-nums">
                <span>0 · Low (0–24)</span>
                <span>Medium (25–54)</span>
                <span>High (55–100) · 100</span>
              </div>
            </div>
          </section>

          {/* Parsed URL Anatomy */}
          <section className="sentlix-panel rounded-2xl overflow-hidden">
            <div className="border-b border-slate-800/80 px-6 py-4">
              <h2 className="font-display text-base font-semibold text-white">Parsed URL Breakdown</h2>
            </div>
            <div className="grid grid-cols-1 divide-y divide-slate-800/60 sm:grid-cols-2 sm:divide-y-0 lg:grid-cols-3">
              {[
                { label: 'Root Domain', value: analysis.parsed.rootDomain },
                { label: 'Full Hostname', value: analysis.parsed.hostname },
                { label: 'Protocol & Port', value: `${analysis.parsed.protocol} (port ${analysis.parsed.port})` },
                { label: 'Top-Level Domain', value: analysis.parsed.tld },
                { label: 'Subdomain Depth', value: String(analysis.parsed.subdomainCount) },
                { label: 'URL Length', value: `${analysis.parsed.urlLength} characters` },
                { label: 'Path', value: analysis.parsed.pathname },
                {
                  label: 'Query Parameters',
                  value: analysis.parsed.queryKeys.length > 0 ? analysis.parsed.queryKeys.join(', ') : 'None',
                },
              ].map((row) => (
                <div key={row.label} className="border-b border-slate-800/60 px-6 py-3.5 sm:border-r">
                  <div className="text-[11px] font-medium text-slate-500">{row.label}</div>
                  <div className="mt-1 truncate font-mono text-xs text-slate-200" title={row.value}>
                    {row.value}
                  </div>
                </div>
              ))}
            </div>
          </section>

          {/* Triggered Findings */}
          <section className="sentlix-panel rounded-2xl overflow-hidden">
            <div className="border-b border-slate-800/80 px-6 py-4">
              <h2 className="font-display text-base font-semibold text-white">Heuristic Findings</h2>
            </div>
            {analysis.findings.length === 0 ? (
              <div className="flex items-start gap-3 px-6 py-8 text-sm text-slate-300">
                <ShieldCheck className="mt-0.5 h-5 w-5 shrink-0 text-emerald-300" aria-hidden="true" />
                <div>
                  No suspicious structural indicators matched the active rule set. Always double-check
                  the sender and domain before entering credentials.
                </div>
              </div>
            ) : (
              <div className="divide-y divide-slate-800/60">
                {analysis.findings.map((finding) => (
                  <div key={finding.id} className="px-6 py-4">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                        <SeverityLabel severity={finding.severity} />
                        <span className="text-slate-700" aria-hidden="true">·</span>
                        <span className="text-xs text-slate-400">{finding.category}</span>
                      </div>
                      <span className="font-mono text-xs tabular-nums text-slate-400">
                        {finding.weight > 0 ? `+${finding.weight} pts` : 'Info'}
                      </span>
                    </div>
                    <h3 className="mt-1.5 text-sm font-semibold text-white">{finding.title}</h3>
                    <p className="mt-1 text-sm leading-relaxed text-slate-400">{finding.explanation}</p>
                    {finding.evidence && (
                      <div className="mt-2 inline-block max-w-full truncate rounded-md border border-slate-800 bg-slate-950/60 px-2.5 py-1 font-mono text-xs text-slate-300">
                        Matched: {finding.evidence}
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}
          </section>

          {/* Guidance & Honest Limitations */}
          <section className="grid gap-5 lg:grid-cols-2">
            <div className="sentlix-panel rounded-2xl p-6">
              <h2 className="font-display text-base font-semibold text-white">Recommended Next Steps</h2>
              <ul className="mt-3 space-y-2.5 text-sm text-slate-300">
                {analysis.guidance.map((tip) => (
                  <li key={tip} className="flex items-start gap-2.5">
                    <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-teal-300/80" aria-hidden="true" />
                    <span>{tip}</span>
                  </li>
                ))}
              </ul>
            </div>

            <div className="sentlix-info-box rounded-2xl p-6 text-sm leading-relaxed">
              <div className="mb-2 flex items-center gap-2 font-semibold text-teal-200">
                <Info className="h-4 w-4 shrink-0" aria-hidden="true" />
                Analysis Limitations
              </div>
              <p>{analysis.limitations}</p>
            </div>
          </section>
        </div>
      )}
    </div>
  );
}
