import {
  Briefcase,
  Calendar,
  ExternalLink,
  FileText,
  MapPin,
  Pencil,
  Wallet,
} from 'lucide-react';
import { formatDate } from '../../lib/format';
import type { Application, Resume } from '../../types';
import { StatusBadge, TagBadge } from '../ui/Badge';
import { Button } from '../ui/Button';
import { Modal } from '../ui/Modal';

export function ApplicationDetailModal({
  application,
  onClose,
  onEdit,
  onPreviewResume,
}: {
  application: Application | null;
  onClose: () => void;
  onEdit: (app: Application) => void;
  onPreviewResume: (resume: Resume) => void;
}) {
  if (!application) return null;

  const resume =
    typeof application.resumeId === 'object' && application.resumeId
      ? application.resumeId
      : null;

  const jd =
    typeof application.jobDescriptionId === 'object' &&
    application.jobDescriptionId
      ? application.jobDescriptionId
      : null;

  return (
    <Modal
      isOpen={Boolean(application)}
      onClose={onClose}
      title={application.jobRole}
      subtitle={`${application.companyName} • Applied via ${application.applicationPortal}`}
      maxWidthClass="max-w-3xl"
    >
      <div className="space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-800 bg-slate-950/70 p-4">
          <div className="flex flex-wrap items-center gap-3">
            <StatusBadge status={application.status} />
            <TagBadge>{application.jobType}</TagBadge>
            <TagBadge>{application.applicationPortal}</TagBadge>
          </div>
          <div className="flex items-center gap-2">
            {application.jobPostingUrl && (
              <a
                href={application.jobPostingUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-800 px-3 py-1.5 text-xs font-medium text-slate-200 hover:bg-slate-700"
              >
                <ExternalLink className="h-3.5 w-3.5" />
                Job Posting
              </a>
            )}
            <Button
              size="sm"
              variant="secondary"
              leftIcon={<Pencil className="h-3.5 w-3.5" />}
              onClick={() => {
                onClose();
                onEdit(application);
              }}
            >
              Edit
            </Button>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          <div className="rounded-xl border border-slate-800/80 bg-slate-950/50 p-3">
            <div className="flex items-center gap-2 text-xs text-slate-400">
              <MapPin className="h-3.5 w-3.5 text-indigo-400" />
              Location
            </div>
            <p className="mt-1 text-sm font-medium text-slate-100">
              {application.jobLocation || 'Not specified'}
            </p>
          </div>
          <div className="rounded-xl border border-slate-800/80 bg-slate-950/50 p-3">
            <div className="flex items-center gap-2 text-xs text-slate-400">
              <Wallet className="h-3.5 w-3.5 text-emerald-400" />
              Salary
            </div>
            <p className="mt-1 text-sm font-medium text-slate-100">
              {application.salary || 'Not specified'}
            </p>
          </div>
          <div className="rounded-xl border border-slate-800/80 bg-slate-950/50 p-3">
            <div className="flex items-center gap-2 text-xs text-slate-400">
              <Calendar className="h-3.5 w-3.5 text-sky-400" />
              Applied On
            </div>
            <p className="mt-1 text-sm font-medium text-slate-100">
              {formatDate(application.applicationDate)}
            </p>
          </div>
        </div>

        <div className="rounded-xl border border-slate-800/80 bg-slate-950/50 p-4">
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <FileText className="h-4 w-4 text-indigo-400" />
              <div>
                <p className="text-xs font-medium text-slate-400">
                  Associated Resume Version
                </p>
                <p className="text-sm font-semibold text-slate-100">
                  {resume
                    ? `${resume.title} (${resume.versionLabel} • v${resume.versionNumber})`
                    : 'No resume version linked'}
                </p>
                {resume && (
                  <p className="text-xs text-slate-500">
                    {resume.originalFileName}
                  </p>
                )}
              </div>
            </div>
            {resume && (
              <Button
                size="sm"
                variant="secondary"
                onClick={() => onPreviewResume(resume as unknown as Resume)}
              >
                Preview PDF
              </Button>
            )}
          </div>
        </div>

        {jd && jd.extractedSkills && jd.extractedSkills.length > 0 && (
          <div>
            <h4 className="mb-2 text-xs font-semibold uppercase tracking-wider text-slate-400">
              Linked JD Skills ({jd.title})
            </h4>
            <div className="flex flex-wrap gap-1.5">
              {jd.extractedSkills.map((skill) => (
                <TagBadge
                  key={skill}
                  className="border-indigo-500/30 bg-indigo-500/10 text-indigo-300"
                >
                  {skill}
                </TagBadge>
              ))}
            </div>
          </div>
        )}

        {application.notes && (
          <div>
            <h4 className="mb-1.5 text-xs font-semibold uppercase tracking-wider text-slate-400">
              Notes
            </h4>
            <p className="whitespace-pre-wrap rounded-xl border border-slate-800 bg-slate-950/50 p-3.5 text-sm text-slate-300">
              {application.notes}
            </p>
          </div>
        )}

        {application.jobDescription && (
          <div>
            <h4 className="mb-1.5 text-xs font-semibold uppercase tracking-wider text-slate-400">
              Job Description
            </h4>
            <div className="max-h-56 overflow-y-auto whitespace-pre-wrap rounded-xl border border-slate-800 bg-slate-950/50 p-3.5 text-xs leading-relaxed text-slate-300">
              {application.jobDescription}
            </div>
          </div>
        )}

        {application.statusHistory && application.statusHistory.length > 0 && (
          <div>
            <h4 className="mb-2 flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-slate-400">
              <Briefcase className="h-3.5 w-3.5" />
              Status Timeline
            </h4>
            <div className="space-y-2">
              {application.statusHistory.map((entry, idx) => (
                <div
                  key={`${entry.status}-${idx}`}
                  className="flex items-center justify-between rounded-lg border border-slate-800/70 bg-slate-950/40 px-3 py-2 text-xs"
                >
                  <StatusBadge status={entry.status} />
                  <span className="font-mono text-slate-400">
                    {formatDate(entry.changedAt)}
                  </span>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </Modal>
  );
}
