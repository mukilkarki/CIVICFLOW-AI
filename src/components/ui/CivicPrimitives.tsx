import React, { useState } from 'react';
import { ImageOff, Inbox } from 'lucide-react';
import type { PriorityLevel, ReportStatus } from '../../types/civic';
import { PRIORITY_LABELS, STATUS_LABELS } from '../../types/civic';

const PRIORITY_TEXT_COLOR: Record<PriorityLevel, string> = {
  critical: 'text-red-400',
  high: 'text-amber-400',
  medium: 'text-sky-400',
  low: 'text-emerald-400',
  unassigned: 'text-slate-400',
};

const STATUS_TEXT_COLOR: Record<ReportStatus, string> = {
  submitted: 'text-slate-300',
  ai_processing: 'text-cyan-400',
  human_review: 'text-amber-300',
  assigned: 'text-blue-400',
  in_progress: 'text-sky-300',
  resolved: 'text-emerald-400',
  rejected: 'text-red-400',
};

export function PriorityText({
  priority,
  score,
}: {
  priority: PriorityLevel;
  score?: number;
}) {
  return (
    <span className={`text-xs font-medium whitespace-nowrap tabular-nums ${PRIORITY_TEXT_COLOR[priority]}`}>
      {PRIORITY_LABELS[priority]}
      {typeof score === 'number' && score > 0 ? ` (${Math.round(score)})` : ''}
    </span>
  );
}

export function StatusText({ status }: { status: ReportStatus }) {
  return (
    <span className={`text-xs font-medium whitespace-nowrap ${STATUS_TEXT_COLOR[status]}`}>
      {STATUS_LABELS[status]}
    </span>
  );
}

export function MetaLine({ items }: { items: (string | number | undefined | null)[] }) {
  const valid = items.filter((v) => v !== undefined && v !== null && String(v).trim() !== '');
  return (
    <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-slate-400">
      {valid.map((item, idx) => (
        <React.Fragment key={idx}>
          {idx > 0 && <span aria-hidden="true" className="text-slate-600">·</span>}
          <span className="tabular-nums">{item}</span>
        </React.Fragment>
      ))}
    </div>
  );
}

export function SafeEvidenceImage({
  src,
  alt,
  className = 'w-full h-44 object-cover rounded-lg',
  fallbackLabel = 'No photo attached',
}: {
  src?: string;
  alt: string;
  className?: string;
  fallbackLabel?: string;
}) {
  const [failed, setFailed] = useState(false);

  if (!src || failed) {
    return (
      <div
        className={`${className} bg-[#111C32] border border-[#1E2E4E] flex flex-col items-center justify-center gap-2 text-slate-500`}
        role="img"
        aria-label={alt}
      >
        <ImageOff className="w-5 h-5" />
        <span className="text-xs">{fallbackLabel}</span>
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={alt}
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className={className}
    />
  );
}

export function EmptyState({
  title,
  description,
  actionLabel,
  onAction,
}: {
  title: string;
  description: string;
  actionLabel?: string;
  onAction?: () => void;
}) {
  return (
    <div className="bg-[#0C1425] border border-[#1E2E4E] rounded-xl p-10 text-center flex flex-col items-center gap-3">
      <Inbox className="w-7 h-7 text-slate-500" />
      <h3 className="text-base font-semibold text-white">{title}</h3>
      <p className="text-sm text-slate-400 max-w-md">{description}</p>
      {actionLabel && onAction && (
        <button
          type="button"
          onClick={onAction}
          className="mt-2 px-4 py-2 text-sm font-medium bg-blue-600 hover:bg-blue-500 text-white rounded-lg transition-colors whitespace-nowrap"
        >
          {actionLabel}
        </button>
      )}
    </div>
  );
}

export function KpiCard({
  label,
  value,
  detail,
  accentClass = 'text-white',
}: {
  label: string;
  value: string | number;
  detail?: string;
  accentClass?: string;
}) {
  return (
    <div className="bg-[#0C1425] border border-[#1E2E4E] rounded-xl p-5 flex flex-col gap-1.5 min-w-0">
      <span className="text-xs font-medium text-slate-400 truncate">{label}</span>
      <span className={`text-2xl font-semibold tracking-tight tabular-nums font-display ${accentClass}`}>
        {value}
      </span>
      {detail && <span className="text-xs text-slate-500 truncate">{detail}</span>}
    </div>
  );
}

export function LoadingRows({ count = 4 }: { count?: number }) {
  return (
    <div className="space-y-3" aria-label="Loading records">
      {Array.from({ length: count }).map((_, i) => (
        <div
          key={i}
          className="h-14 rounded-lg bg-[#0C1425] border border-[#1E2E4E] animate-pulse"
        />
      ))}
    </div>
  );
}

export function formatShortDate(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return 'Recent';
  return date.toLocaleDateString(undefined, {
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}
