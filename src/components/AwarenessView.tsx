import { CheckSquare, Loader2, ShieldCheck, Square } from 'lucide-react';
import { useEffect, useState } from 'react';
import { sentlixApi } from '../lib/api';
import type { AwarenessTopic } from '../types';

export function AwarenessView() {
  const [topics, setTopics] = useState<AwarenessTopic[]>([]);
  const [checklist, setChecklist] = useState<string[]>([]);
  const [checked, setChecked] = useState<Record<number, boolean>>({});
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    sentlixApi
      .getAwareness()
      .then((res) => {
        if (!active) return;
        setTopics(res.topics);
        setChecklist(res.checklist);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const toggleItem = (idx: number) => {
    setChecked((prev) => ({ ...prev, [idx]: !prev[idx] }));
  };

  return (
    <div className="space-y-8">
      <div>
        <h1 className="font-display text-2xl font-bold tracking-tight text-white sm:text-3xl">
          Security <span className="text-slate-400">Awareness</span>
        </h1>
        <p className="mt-2 max-w-2xl text-sm text-slate-400">
          Practical guidance for spotting phishing links, evaluating suspicious messages, and
          understanding the boundaries of heuristic threat detection.
        </p>
      </div>

      {loading ? (
        <div className="flex items-center justify-center py-12 text-sm text-slate-400">
          <Loader2 className="mr-2 h-4 w-4 animate-spin text-teal-300" />
          Loading security guidance...
        </div>
      ) : (
        <>
          <section className="grid gap-5 md:grid-cols-2">
            {topics.map((topic) => (
              <article key={topic.id} className="sentlix-panel flex flex-col rounded-2xl p-6">
                <div className="text-xs font-medium text-teal-300/90">{topic.category}</div>
                <h2 className="mt-1.5 font-display text-lg font-semibold text-white">
                  {topic.title}
                </h2>
                <p className="mt-2 text-sm leading-relaxed text-slate-400">{topic.summary}</p>

                <div className="mt-5 border-t border-slate-800/80 pt-4">
                  <h3 className="text-xs font-semibold text-slate-200">Common Warning Signs</h3>
                  <ul className="mt-2.5 space-y-2 text-xs leading-relaxed text-slate-400">
                    {topic.indicators.map((item) => (
                      <li key={item} className="flex items-start gap-2">
                        <span className="mt-1.5 h-1 w-1 shrink-0 rounded-full bg-amber-300/80" aria-hidden="true" />
                        <span>{item}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                <div className="mt-4 border-t border-slate-800/80 pt-4">
                  <h3 className="text-xs font-semibold text-slate-200">Protective Habits</h3>
                  <ul className="mt-2.5 space-y-2 text-xs leading-relaxed text-slate-300">
                    {topic.actions.map((item) => (
                      <li key={item} className="flex items-start gap-2">
                        <span className="mt-1.5 h-1 w-1 shrink-0 rounded-full bg-emerald-300/80" aria-hidden="true" />
                        <span>{item}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              </article>
            ))}
          </section>

          {/* Interactive Verification Checklist */}
          <section className="sentlix-panel rounded-2xl p-6">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="font-display text-base font-semibold text-white">
                  Pre-Click Verification Checklist
                </h2>
                <p className="mt-1 text-xs text-slate-400">
                  Use these five quick checks before opening an unexpected link or replying to an alert.
                </p>
              </div>
              <span className="font-mono text-xs tabular-nums text-teal-300">
                {Object.values(checked).filter(Boolean).length}/{checklist.length} checked
              </span>
            </div>

            <div className="mt-5 space-y-2.5">
              {checklist.map((item, idx) => {
                const isDone = Boolean(checked[idx]);
                return (
                  <button
                    key={item}
                    type="button"
                    onClick={() => toggleItem(idx)}
                    className={`flex w-full items-start gap-3 rounded-xl border px-4 py-3 text-left text-sm transition-colors ${
                      isDone
                        ? 'border-teal-400/35 bg-teal-400/[0.08] text-teal-100'
                        : 'border-slate-800 bg-[#081221]/70 text-slate-300 hover:border-slate-700'
                    }`}
                  >
                    {isDone ? (
                      <CheckSquare className="mt-0.5 h-4 w-4 shrink-0 text-teal-300" aria-hidden="true" />
                    ) : (
                      <Square className="mt-0.5 h-4 w-4 shrink-0 text-slate-500" aria-hidden="true" />
                    )}
                    <span className={isDone ? 'line-through decoration-teal-400/50' : ''}>{item}</span>
                  </button>
                );
              })}
            </div>
          </section>

          {/* Risk Classification Scale Reference */}
          <section className="sentlix-info-box rounded-2xl p-6 text-sm leading-relaxed">
            <div className="mb-3 flex items-center gap-2 font-semibold text-teal-200">
              <ShieldCheck className="h-4 w-4 shrink-0" aria-hidden="true" />
              How SENTLIX Classifies Risk
            </div>
            <div className="grid gap-4 sm:grid-cols-3 text-xs">
              <div>
                <div className="font-semibold text-emerald-300">Low Risk (0–24 points)</div>
                <p className="mt-1 text-slate-300">
                  Few or no heuristic warning patterns matched. Still verify unknown senders—static
                  checks cannot guarantee a site or message is safe.
                </p>
              </div>
              <div>
                <div className="font-semibold text-amber-300">Medium Risk (25–54 points)</div>
                <p className="mt-1 text-slate-300">
                  Notable caution indicators detected, such as HTTP login keywords, shorteners,
                  high-abuse TLDs, or urgency phrasing.
                </p>
              </div>
              <div>
                <div className="font-semibold text-rose-300">High Risk (55–100 points)</div>
                <p className="mt-1 text-slate-300">
                  Multiple severe signals triggered, including brand impersonation, raw IP hosts,
                  executable extensions, or OTP/credential harvesting.
                </p>
              </div>
            </div>
          </section>
        </>
      )}
    </div>
  );
}
