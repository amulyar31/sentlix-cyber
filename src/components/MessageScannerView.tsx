import { ArrowRight, Info, Loader2, RotateCcw, ShieldCheck } from 'lucide-react';
import { useEffect, useMemo, useState, type FormEvent, type ReactNode } from 'react';
import { sentlixApi } from '../lib/api';
import type { MatchedSpan, ScanRecord } from '../types';
import { getRiskBarClass, getRiskTextClass, RiskIndicator, SeverityLabel } from './RiskBadge';

const SAMPLE_MESSAGES = [
  {
    label: 'Bank KYC scam SMS',
    text: 'URGENT ACTION REQUIRED! Your bank account will be blocked within 24 hours. Please update your KYC and share your OTP immediately at http://hdfc-kyc-update.example.xyz/verify or call +91-9876543210.',
  },
  {
    label: 'Prize lottery lure',
    text: 'Congratulations! You have won a $5,000 gift card lottery! Claim your prize now and pay a small processing fee. Do not tell anyone. Click the link below: http://claim-reward-fast.example.top/bonus',
  },
  {
    label: 'Routine team update',
    text: 'Hi team, the weekly project review is scheduled for Thursday at 10:30 AM in Room 204. Please share your updated slides before the meeting.',
  },
];

function renderHighlightedMessage(text: string, spans: MatchedSpan[]): ReactNode[] {
  if (!spans || spans.length === 0) {
    return [text];
  }

  const ordered = [...spans].sort((a, b) => a.start - b.start);
  const nodes: ReactNode[] = [];
  let cursor = 0;

  ordered.forEach((span, idx) => {
    const start = Math.max(cursor, span.start);
    const end = Math.min(text.length, span.end);
    if (start > cursor) {
      nodes.push(<span key={`txt-${idx}`}>{text.slice(cursor, start)}</span>);
    }
    if (end > start) {
      const highlightClass =
        span.severity === 'high'
          ? 'bg-rose-500/20 text-rose-200 border-b border-rose-400/70'
          : span.severity === 'medium'
            ? 'bg-amber-500/20 text-amber-200 border-b border-amber-400/70'
            : 'bg-sky-500/20 text-sky-200 border-b border-sky-400/70';

      nodes.push(
        <mark
          key={`hl-${idx}`}
          title={`${span.category} (${span.severity})`}
          className={`rounded-xs px-0.5 ${highlightClass}`}
        >
          {text.slice(start, end)}
        </mark>
      );
      cursor = end;
    }
  });

  if (cursor < text.length) {
    nodes.push(<span key="txt-tail">{text.slice(cursor)}</span>);
  }
  return nodes;
}

interface MessageScannerViewProps {
  initialResult?: ScanRecord | null;
}

export function MessageScannerView({ initialResult = null }: MessageScannerViewProps) {
  const [messageInput, setMessageInput] = useState(
    initialResult?.type === 'message' ? initialResult.target : ''
  );
  const [result, setResult] = useState<ScanRecord | null>(
    initialResult?.type === 'message' ? initialResult : null
  );
  const [error, setError] = useState<string | null>(null);
  const [scanning, setScanning] = useState(false);

  useEffect(() => {
    if (initialResult && initialResult.type === 'message') {
      setResult(initialResult);
      setMessageInput(initialResult.target);
    }
  }, [initialResult]);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    const trimmed = messageInput.trim();
    if (!trimmed) {
      setError('Please paste a message to inspect.');
      return;
    }

    setScanning(true);
    try {
      const response = await sentlixApi.scanMessage(trimmed);
      setResult(response.scan);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to scan the message.');
    } finally {
      setScanning(false);
    }
  };

  const analysis = result?.messageResult;
  const highlightedNodes = useMemo(() => {
    if (!result || !analysis) return [];
    return renderHighlightedMessage(result.target, analysis.matchedSpans);
  }, [result, analysis]);

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-2">
        <h1 className="font-display text-2xl font-bold tracking-tight text-white sm:text-3xl">
          Message <span className="text-slate-400">Scanner</span>
        </h1>
        <p className="max-w-2xl text-sm text-slate-400">
          Paste suspicious SMS, email, or chat messages to detect urgency tactics, credential requests,
          financial lures, hidden characters, and embedded risky links.
        </p>
      </div>

      {/* Message Input Panel */}
      <section className="sentlix-panel rounded-2xl p-6">
        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <div className="mb-2 flex items-center justify-between gap-2">
              <label htmlFor="message-scanner-input" className="text-xs font-medium text-slate-300">
                Message text
              </label>
              <span className="font-mono text-xs tabular-nums text-slate-500">
                {messageInput.length}/8000
              </span>
            </div>
            <textarea
              id="message-scanner-input"
              rows={5}
              maxLength={8000}
              value={messageInput}
              onChange={(e) => setMessageInput(e.target.value)}
              placeholder="Paste the SMS, email body, or chat message you want SENTLIX to analyze..."
              className="sentlix-input w-full resize-y rounded-xl px-4 py-3 text-sm leading-relaxed"
            />
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-xs text-slate-500">Examples:</span>
              {SAMPLE_MESSAGES.map((sample) => (
                <button
                  key={sample.label}
                  type="button"
                  onClick={() => {
                    setMessageInput(sample.text);
                    setError(null);
                  }}
                  className="rounded-lg border border-slate-700/70 bg-slate-900/50 px-3 py-1.5 text-xs text-slate-300 transition-colors hover:border-teal-400/45 hover:text-teal-200 whitespace-nowrap"
                >
                  {sample.label}
                </button>
              ))}
            </div>

            <div className="flex items-center gap-2">
              {(messageInput || result) && (
                <button
                  type="button"
                  onClick={() => {
                    setMessageInput('');
                    setResult(null);
                    setError(null);
                  }}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-slate-700/80 bg-slate-900/60 px-4 py-2.5 text-xs font-medium text-slate-300 hover:border-slate-500 hover:text-white"
                >
                  <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                  Clear
                </button>
              )}
              <button
                type="submit"
                disabled={scanning}
                className="sentlix-cta inline-flex items-center gap-2 rounded-xl px-6 py-2.5 text-sm font-semibold whitespace-nowrap"
              >
                {scanning ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    Analyzing...
                  </>
                ) : (
                  <>
                    Analyze Message
                    <ArrowRight className="h-4 w-4" aria-hidden="true" />
                  </>
                )}
              </button>
            </div>
          </div>

          {error && (
            <div role="alert" className="sentlix-error-box rounded-xl px-4 py-3 text-[13px]">
              {error}
            </div>
          )}
        </form>
      </section>

      {/* Results */}
      {analysis && result && (
        <div className="space-y-6">
          {/* Summary */}
          <section className="sentlix-panel rounded-2xl p-6">
            <div className="flex flex-col gap-5 lg:flex-row lg:items-center lg:justify-between">
              <div className="space-y-2 min-w-0">
                <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                  <RiskIndicator level={analysis.riskLevel} />
                  <span className="text-slate-700" aria-hidden="true">·</span>
                  <span className="text-xs text-slate-400 tabular-nums">
                    {analysis.findings.length} {analysis.findings.length === 1 ? 'signal' : 'signals'}
                  </span>
                  <span className="text-slate-700" aria-hidden="true">·</span>
                  <span className="text-xs text-slate-400 tabular-nums">
                    {analysis.embeddedUrls.length} embedded{' '}
                    {analysis.embeddedUrls.length === 1 ? 'link' : 'links'}
                  </span>
                </div>
                <p className="max-w-2xl text-sm leading-relaxed text-slate-200">{analysis.summary}</p>
              </div>
              <div className="shrink-0 lg:text-right">
                <div className="text-xs text-slate-400">Heuristic Risk Score</div>
                <div className={`font-display text-4xl font-bold tabular-nums ${getRiskTextClass(analysis.riskLevel)}`}>
                  {analysis.score}
                  <span className="text-lg font-medium text-slate-500">/100</span>
                </div>
              </div>
            </div>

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

          {/* Highlighted Message & Category Breakdown */}
          <section className="grid gap-6 lg:grid-cols-5">
            <div className="sentlix-panel rounded-2xl p-6 lg:col-span-3">
              <h2 className="font-display text-base font-semibold text-white">
                Highlighted Message Preview
              </h2>
              <p className="mt-1 text-xs text-slate-400">
                Matched suspicious wording and embedded URLs are highlighted inline.
              </p>
              <div className="mt-4 rounded-xl border border-slate-800/80 bg-[#07101e] p-4 text-sm leading-7 text-slate-200 whitespace-pre-wrap break-words">
                {highlightedNodes}
              </div>
            </div>

            <div className="sentlix-panel rounded-2xl p-6 lg:col-span-2">
              <h2 className="font-display text-base font-semibold text-white">Signal Categories</h2>
              <div className="mt-4 space-y-3.5">
                {analysis.categoryScores.map((cat) => {
                  const pct = Math.min(100, Math.round((cat.score / cat.maxScore) * 100));
                  return (
                    <div key={cat.category}>
                      <div className="flex items-center justify-between text-xs">
                        <span className="text-slate-300">{cat.category}</span>
                        <span className="font-mono tabular-nums text-slate-400">
                          {cat.score} pts · {cat.hits} hit{cat.hits === 1 ? '' : 's'}
                        </span>
                      </div>
                      <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-slate-800">
                        <div
                          className={`h-full rounded-full ${
                            pct >= 65
                              ? 'bg-rose-400'
                              : pct >= 30
                                ? 'bg-amber-400'
                                : cat.score > 0
                                  ? 'bg-sky-400'
                                  : 'bg-slate-700'
                          }`}
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </section>

          {/* Embedded URLs */}
          {analysis.embeddedUrls.length > 0 && (
            <section className="sentlix-panel rounded-2xl overflow-hidden">
              <div className="border-b border-slate-800/80 px-6 py-4">
                <h2 className="font-display text-base font-semibold text-white">
                  Embedded URL Analysis
                </h2>
              </div>
              <div className="divide-y divide-slate-800/60">
                {analysis.embeddedUrls.map((item) => (
                  <div key={item.url} className="px-6 py-4">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="truncate font-mono text-xs text-slate-200 max-w-xl" title={item.url}>
                        {item.url}
                      </span>
                      <div className="flex items-center gap-3">
                        <RiskIndicator level={item.riskLevel} compact />
                        <span className="font-mono text-xs tabular-nums text-slate-400">
                          {item.score}/100
                        </span>
                      </div>
                    </div>
                    {item.reasons.length > 0 && (
                      <p className="mt-1.5 text-xs text-slate-400">
                        Triggers: {item.reasons.join(' · ')}
                      </p>
                    )}
                  </div>
                ))}
              </div>
            </section>
          )}

          {/* Detailed Findings */}
          <section className="sentlix-panel rounded-2xl overflow-hidden">
            <div className="border-b border-slate-800/80 px-6 py-4">
              <h2 className="font-display text-base font-semibold text-white">
                Detailed Explanations
              </h2>
            </div>
            {analysis.findings.length === 0 ? (
              <div className="flex items-start gap-3 px-6 py-8 text-sm text-slate-300">
                <ShieldCheck className="mt-0.5 h-5 w-5 shrink-0 text-emerald-300" aria-hidden="true" />
                <div>
                  No suspicious language rules were triggered. Continue to confirm unfamiliar
                  senders independently.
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
                        +{finding.weight} pts
                      </span>
                    </div>
                    <h3 className="mt-1.5 text-sm font-semibold text-white">{finding.title}</h3>
                    <p className="mt-1 text-sm leading-relaxed text-slate-400">{finding.explanation}</p>
                  </div>
                ))}
              </div>
            )}
          </section>

          {/* Guidance & Limitations */}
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
