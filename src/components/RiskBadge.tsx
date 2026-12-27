import { AlertTriangle, CheckCircle2, Info, ShieldAlert } from 'lucide-react';
import type { FindingSeverity, RiskLevel } from '../types';

export function getRiskTextClass(level: RiskLevel): string {
  if (level === 'High') return 'text-rose-300';
  if (level === 'Medium') return 'text-amber-300';
  return 'text-emerald-300';
}

export function getRiskBarClass(level: RiskLevel): string {
  if (level === 'High') return 'bg-rose-400';
  if (level === 'Medium') return 'bg-amber-400';
  return 'bg-emerald-400';
}

export function RiskIndicator({ level, compact = false }: { level: RiskLevel; compact?: boolean }) {
  const Icon =
    level === 'High' ? ShieldAlert : level === 'Medium' ? AlertTriangle : CheckCircle2;
  const colorClass =
    level === 'High'
      ? 'text-rose-300'
      : level === 'Medium'
        ? 'text-amber-300'
        : 'text-emerald-300';

  return (
    <span className={`inline-flex items-center gap-1.5 font-medium whitespace-nowrap ${colorClass} ${compact ? 'text-xs' : 'text-sm'}`}>
      <Icon className={compact ? 'h-3.5 w-3.5 shrink-0' : 'h-4 w-4 shrink-0'} aria-hidden="true" />
      <span>{level} Risk</span>
    </span>
  );
}

export function SeverityLabel({ severity }: { severity: FindingSeverity }) {
  if (severity === 'high') {
    return (
      <span className="inline-flex items-center gap-1 text-xs font-medium text-rose-300 whitespace-nowrap">
        <ShieldAlert className="h-3.5 w-3.5" aria-hidden="true" />
        High
      </span>
    );
  }
  if (severity === 'medium') {
    return (
      <span className="inline-flex items-center gap-1 text-xs font-medium text-amber-300 whitespace-nowrap">
        <AlertTriangle className="h-3.5 w-3.5" aria-hidden="true" />
        Medium
      </span>
    );
  }
  if (severity === 'low') {
    return (
      <span className="inline-flex items-center gap-1 text-xs font-medium text-sky-300 whitespace-nowrap">
        <Info className="h-3.5 w-3.5" aria-hidden="true" />
        Low
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1 text-xs font-medium text-slate-400 whitespace-nowrap">
      <Info className="h-3.5 w-3.5" aria-hidden="true" />
      Note
    </span>
  );
}

export function formatRelativeTime(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  const diffSec = Math.floor((Date.now() - date.getTime()) / 1000);
  if (diffSec < 60) return 'Just now';
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `${diffMin}m ago`;
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return `${diffHr}h ago`;
  return date.toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' });
}
