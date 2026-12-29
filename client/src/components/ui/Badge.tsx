import React from 'react';
import { STATUS_COLORS, PRIORITY_COLORS } from '../../lib/constants';
import type { ApplicationStatus, ReminderPriority } from '../../types';

export function StatusBadge({ status }: { status: ApplicationStatus }) {
  const palette = STATUS_COLORS[status] || STATUS_COLORS.Applied;
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-medium whitespace-nowrap ${palette.bg} ${palette.text} ${palette.border}`}
    >
      <span
        className="h-1.5 w-1.5 rounded-full"
        style={{ backgroundColor: palette.hex }}
      />
      {status}
    </span>
  );
}

export function PriorityBadge({ priority }: { priority: ReminderPriority }) {
  const palette = PRIORITY_COLORS[priority] || PRIORITY_COLORS.Medium;
  return (
    <span
      className={`inline-flex items-center rounded-md border px-2 py-0.5 text-xs font-medium ${palette.bg} ${palette.text} ${palette.border}`}
    >
      {priority}
    </span>
  );
}

export function TagBadge({
  children,
  className = '',
}: {
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <span
      className={`inline-flex items-center rounded-md border border-slate-700/80 bg-slate-800/70 px-2 py-0.5 text-xs font-medium text-slate-300 ${className}`}
    >
      {children}
    </span>
  );
}
