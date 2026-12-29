import { Eye, FileText, Pencil, Trash2 } from 'lucide-react';
import { formatDate } from '../../lib/format';
import {
  APPLICATION_STATUSES,
  type Application,
  type ApplicationStatus,
} from '../../types';
import { StatusBadge, TagBadge } from '../ui/Badge';

export function ApplicationsTable({
  applications,
  onView,
  onEdit,
  onDelete,
  onQuickStatusChange,
}: {
  applications: Application[];
  onView: (app: Application) => void;
  onEdit: (app: Application) => void;
  onDelete: (app: Application) => void;
  onQuickStatusChange: (appId: string, status: ApplicationStatus) => void;
}) {
  return (
    <div className="overflow-x-auto">
      <table className="w-full min-w-[820px] border-collapse text-left">
        <thead>
          <tr className="border-b border-slate-800 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
            <th className="px-4 py-3">Company & Role</th>
            <th className="px-4 py-3">Portal</th>
            <th className="px-4 py-3">Resume Version</th>
            <th className="px-4 py-3">Applied</th>
            <th className="px-4 py-3">Status</th>
            <th className="px-4 py-3 text-right">Actions</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-800/70 text-sm">
          {applications.map((app) => {
            const resume =
              typeof app.resumeId === 'object' && app.resumeId
                ? app.resumeId
                : null;
            return (
              <tr
                key={app._id}
                className="group transition-colors hover:bg-slate-800/40"
              >
                <td className="px-4 py-3.5">
                  <button
                    type="button"
                    onClick={() => onView(app)}
                    className="text-left focus:outline-none"
                  >
                    <p className="font-semibold text-slate-100 group-hover:text-indigo-300">
                      {app.companyName}
                    </p>
                    <p className="text-xs text-slate-400">
                      {app.jobRole}
                      {app.jobLocation ? ` • ${app.jobLocation}` : ''}
                    </p>
                  </button>
                </td>
                <td className="px-4 py-3.5">
                  <TagBadge>{app.applicationPortal}</TagBadge>
                </td>
                <td className="px-4 py-3.5">
                  {resume ? (
                    <span className="inline-flex items-center gap-1.5 rounded-lg border border-indigo-500/25 bg-indigo-500/10 px-2.5 py-1 text-xs font-medium text-indigo-300">
                      <FileText className="h-3.5 w-3.5" />
                      {resume.title} ({resume.versionLabel})
                    </span>
                  ) : (
                    <span className="text-xs text-slate-500">—</span>
                  )}
                </td>
                <td className="px-4 py-3.5 font-mono text-xs text-slate-300">
                  {formatDate(app.applicationDate)}
                </td>
                <td className="px-4 py-3.5">
                  <div className="inline-flex items-center gap-2">
                    <StatusBadge status={app.status} />
                    <select
                      aria-label={`Change status for ${app.companyName}`}
                      value={app.status}
                      onChange={(e) =>
                        onQuickStatusChange(
                          app._id,
                          e.target.value as ApplicationStatus
                        )
                      }
                      className="rounded-lg border border-slate-700/80 bg-slate-900 px-1.5 py-1 text-xs text-slate-300 hover:border-indigo-500/60 focus:border-indigo-500 focus:outline-none"
                    >
                      {APPLICATION_STATUSES.map((s) => (
                        <option key={s} value={s}>
                          {s}
                        </option>
                      ))}
                    </select>
                  </div>
                </td>
                <td className="px-4 py-3.5">
                  <div className="flex items-center justify-end gap-1">
                    <button
                      type="button"
                      onClick={() => onView(app)}
                      title="View details"
                      className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-800 hover:text-slate-100"
                    >
                      <Eye className="h-4 w-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => onEdit(app)}
                      title="Edit application"
                      className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-800 hover:text-indigo-300"
                    >
                      <Pencil className="h-4 w-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => onDelete(app)}
                      title="Delete application"
                      className="rounded-lg p-1.5 text-slate-400 hover:bg-rose-500/15 hover:text-rose-400"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
