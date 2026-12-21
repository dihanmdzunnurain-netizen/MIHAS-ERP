import React from 'react';
import { X } from 'lucide-react';

export function PageHeader({
  title,
  subtitle,
  actions,
}: {
  title: string;
  subtitle?: string;
  actions?: React.ReactNode;
}) {
  return (
    <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between border-b border-slate-200 dark:border-slate-800 pb-4 mb-6">
      <div className="min-w-0">
        <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
          {title}
        </h1>
        {subtitle && (
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            {subtitle}
          </p>
        )}
      </div>
      {actions && (
        <div className="flex flex-wrap items-center gap-2 shrink-0">{actions}</div>
      )}
    </div>
  );
}

export function KpiCard({
  label,
  value,
  meta,
  tone = 'neutral',
  onClick,
}: {
  label: string;
  value: string | number;
  meta?: string;
  tone?: 'neutral' | 'positive' | 'warning' | 'danger';
  onClick?: () => void;
}) {
  const metaColor =
    tone === 'positive'
      ? 'text-emerald-700 dark:text-emerald-400'
      : tone === 'warning'
      ? 'text-amber-700 dark:text-amber-400'
      : tone === 'danger'
      ? 'text-rose-700 dark:text-rose-400'
      : 'text-slate-500 dark:text-slate-400';

  const Wrapper = onClick ? 'button' : 'div';
  return (
    <Wrapper
      type={onClick ? 'button' : undefined}
      onClick={onClick}
      className={`text-left w-full min-w-0 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-3.5 transition-colors ${
        onClick
          ? 'hover:border-navy-600 dark:hover:border-slate-600 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-navy-700'
          : ''
      }`}
    >
      <div className="text-xs font-medium text-slate-500 dark:text-slate-400 truncate">
        {label}
      </div>
      <div className="mt-1.5 text-base xl:text-[17px] 2xl:text-xl font-semibold tracking-tight text-slate-900 dark:text-white font-mono tabular-nums truncate" title={String(value)}>
        {value}
      </div>
      {meta && (
        <div className={`mt-1 text-[11px] font-medium ${metaColor} truncate`}>
          {meta}
        </div>
      )}
    </Wrapper>
  );
}

export function StatusText({
  status,
  tone,
}: {
  status: string;
  tone?: 'positive' | 'warning' | 'danger' | 'info' | 'neutral';
}) {
  const resolved =
    tone ??
    (/Completed|Paid|Valid|Pass|Approved|Posted|Operational|Active|Delivered|Present|Booked/i.test(status)
      ? 'positive'
      : /Pending|Cutting|Sewing|Washing|Finishing|Packing|Material|Revised|Late|Conditional|Expiring|Planned|Under Maintenance|Partially|Draft|Ordered|Costing|Sampling|Quotation/i.test(
          status
        )
      ? 'warning'
      : /Cancelled|Expired|Fail|Breakdown|Absent|Reversed|Resigned|Returned|Critical/i.test(status)
      ? 'danger'
      : 'info');

  const cls =
    resolved === 'positive'
      ? 'text-emerald-700 dark:text-emerald-400'
      : resolved === 'warning'
      ? 'text-amber-700 dark:text-amber-400'
      : resolved === 'danger'
      ? 'text-rose-700 dark:text-rose-400'
      : resolved === 'info'
      ? 'text-sky-700 dark:text-sky-400'
      : 'text-slate-600 dark:text-slate-300';

  return <span className={`text-xs font-semibold ${cls} whitespace-nowrap`}>{status}</span>;
}

export function Modal({
  open,
  title,
  onClose,
  children,
  maxWidth = 'max-w-2xl',
}: {
  open: boolean;
  title: string;
  onClose: () => void;
  children: React.ReactNode;
  maxWidth?: string;
}) {
  if (!open) return null;
  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-[1px]"
      role="dialog"
      aria-modal="true"
      aria-label={title}
    >
      <div
        className={`w-full ${maxWidth} max-h-[90vh] flex flex-col rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 shadow-2xl`}
      >
        <div className="flex items-center justify-between border-b border-slate-200 dark:border-slate-800 px-5 py-4 shrink-0">
          <h2 className="text-base font-semibold text-slate-900 dark:text-white">{title}</h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close dialog"
            className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
        <div className="overflow-y-auto px-5 py-4">{children}</div>
      </div>
    </div>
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
    <div className="rounded-lg border border-dashed border-slate-300 dark:border-slate-700 bg-white/50 dark:bg-slate-900/40 px-6 py-10 text-center">
      <h3 className="text-sm font-semibold text-slate-900 dark:text-white">{title}</h3>
      <p className="mt-1 text-xs text-slate-500 dark:text-slate-400 max-w-md mx-auto">
        {description}
      </p>
      {actionLabel && onAction && (
        <button
          type="button"
          onClick={onAction}
          className="mt-4 inline-flex items-center rounded-lg bg-navy-800 px-4 py-2 text-xs font-medium text-white hover:bg-navy-700"
        >
          {actionLabel}
        </button>
      )}
    </div>
  );
}

export const inputCls =
  'w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:border-navy-700 focus:outline-none focus:ring-2 focus:ring-navy-700/20 dark:focus:border-sky-500';

export const labelCls =
  'block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1';

export const primaryBtnCls =
  'inline-flex items-center justify-center gap-1.5 rounded-lg bg-navy-800 hover:bg-navy-700 dark:bg-sky-600 dark:hover:bg-sky-500 px-4 py-2 text-xs font-semibold text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-50';

export const secondaryBtnCls =
  'inline-flex items-center justify-center gap-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-slate-50 dark:hover:bg-slate-800 px-3.5 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-50';

export const tableThCls =
  'px-3.5 py-2.5 text-left text-xs font-semibold text-slate-600 dark:text-slate-300 bg-slate-50 dark:bg-slate-800/70 border-b border-slate-200 dark:border-slate-700 whitespace-nowrap';

export const tableTdCls =
  'px-3.5 py-2.5 text-xs text-slate-800 dark:text-slate-200 border-b border-slate-100 dark:border-slate-800/80 whitespace-nowrap';
