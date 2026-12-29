import { useCallback, useEffect, useState } from 'react';
import {
  AlertTriangle,
  Download,
  Eye,
  FileText,
  Plus,
  ShieldCheck,
  Trash2,
} from 'lucide-react';
import { PdfPreviewModal } from '../components/resumes/PdfPreviewModal';
import { ResumeUploadModal } from '../components/resumes/ResumeUploadModal';
import { TagBadge } from '../components/ui/Badge';
import { Button } from '../components/ui/Button';
import { Card } from '../components/ui/Card';
import { ConfirmDialog } from '../components/ui/ConfirmDialog';
import { EmptyState } from '../components/ui/EmptyState';
import { Skeleton } from '../components/ui/Skeleton';
import { useToast } from '../context/ToastContext';
import { apiFetchBlob, apiRequest } from '../lib/api';
import { formatDate, formatFileSize } from '../lib/format';
import type { IntegrationHealth, Resume } from '../types';

export function ResumesPage() {
  const { showToast } = useToast();
  const [resumes, setResumes] = useState<Resume[]>([]);
  const [health, setHealth] = useState<IntegrationHealth | null>(null);
  const [loading, setLoading] = useState(true);
  const [uploadOpen, setUploadOpen] = useState(false);
  const [defaultTitle, setDefaultTitle] = useState('');
  const [previewResume, setPreviewResume] = useState<Resume | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<Resume | null>(null);
  const [deleting, setDeleting] = useState(false);

  const loadResumes = useCallback(async () => {
    setLoading(true);
    try {
      const [resumesRes, healthRes] = await Promise.all([
        apiRequest<{ resumes: Resume[] }>('/resumes'),
        apiRequest<IntegrationHealth>('/health'),
      ]);
      setResumes(resumesRes.resumes);
      setHealth(healthRes);
    } catch (err) {
      showToast('Failed to load resumes', {
        description: err instanceof Error ? err.message : 'Server error',
        variant: 'error',
      });
    } finally {
      setLoading(false);
    }
  }, [showToast]);

  useEffect(() => {
    void loadResumes();
  }, [loadResumes]);

  const handleDownload = async (resume: Resume) => {
    try {
      const blob = await apiFetchBlob(`/resumes/${resume._id}/file?download=1`);
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = resume.originalFileName || `${resume.title}.pdf`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
    } catch (err) {
      showToast('Download failed', {
        description: err instanceof Error ? err.message : 'Could not fetch PDF.',
        variant: 'error',
      });
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await apiRequest(`/resumes/${deleteTarget._id}`, { method: 'DELETE' });
      showToast('Resume version deleted', { variant: 'success' });
      setDeleteTarget(null);
      void loadResumes();
    } catch (err) {
      showToast('Cannot delete resume version', {
        description: err instanceof Error ? err.message : 'Operation blocked.',
        variant: 'warning',
      });
    } finally {
      setDeleting(false);
    }
  };

  const cloudinaryReady = health?.integrations.cloudinary.configured ?? true;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-white">
            Resume Manager
          </h1>
          <p className="mt-0.5 text-sm text-slate-400">
            Immutable PDF resume versioning backed by Cloudinary. Historical
            versions are never overwritten.
          </p>
        </div>
        <Button
          leftIcon={<Plus className="h-4 w-4" />}
          onClick={() => {
            setDefaultTitle('');
            setUploadOpen(true);
          }}
        >
          Upload PDF Resume
        </Button>
      </div>

      {!cloudinaryReady && (
        <div className="flex items-start gap-3 rounded-2xl border border-amber-500/30 bg-amber-500/10 p-4 text-sm text-amber-200">
          <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-amber-400" />
          <div>
            <p className="font-semibold">Cloudinary PDF Storage Not Configured</p>
            <p className="mt-1 text-xs text-amber-200/80">
              Set <code className="rounded bg-slate-900 px-1.5 py-0.5">CLOUDINARY_CLOUD_NAME</code>,{' '}
              <code className="rounded bg-slate-900 px-1.5 py-0.5">CLOUDINARY_API_KEY</code>, and{' '}
              <code className="rounded bg-slate-900 px-1.5 py-0.5">CLOUDINARY_API_SECRET</code> in{' '}
              <code className="rounded bg-slate-900 px-1.5 py-0.5">server/.env</code> to enable PDF uploads.
            </p>
          </div>
        </div>
      )}

      {loading ? (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {Array.from({ length: 4 }).map((_, i) => (
            <Skeleton key={i} className="h-48 rounded-2xl" />
          ))}
        </div>
      ) : resumes.length === 0 ? (
        <EmptyState
          icon={<FileText className="h-6 w-6" />}
          title="No PDF resumes uploaded yet"
          description="Upload your resume PDFs here and link the exact version used for every job application."
          action={
            <Button
              leftIcon={<Plus className="h-4 w-4" />}
              onClick={() => {
                setDefaultTitle('');
                setUploadOpen(true);
              }}
            >
              Upload First Resume
            </Button>
          }
        />
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {resumes.map((resume) => (
            <Card key={resume._id} className="flex flex-col justify-between p-5">
              <div>
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-start gap-3">
                    <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-indigo-500/30 bg-indigo-500/10 text-indigo-400">
                      <FileText className="h-5 w-5" />
                    </div>
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <h3 className="text-base font-semibold text-white">
                          {resume.title}
                        </h3>
                        <span className="rounded-md border border-indigo-500/30 bg-indigo-500/15 px-2 py-0.5 font-mono text-xs font-medium text-indigo-300">
                          v{resume.versionNumber} • {resume.versionLabel}
                        </span>
                      </div>
                      <p className="mt-1 text-xs text-slate-400">
                        {resume.originalFileName} • {formatFileSize(resume.fileSize)} •{' '}
                        Uploaded {formatDate(resume.createdAt)}
                      </p>
                    </div>
                  </div>
                </div>

                {resume.notes && (
                  <p className="mt-3 text-xs text-slate-300">{resume.notes}</p>
                )}

                <div className="mt-4">
                  <p className="mb-1.5 flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                    <ShieldCheck className="h-3.5 w-3.5 text-emerald-400" />
                    Used in {resume.linkedApplicationsCount || 0} Application(s)
                  </p>
                  {resume.linkedApplications &&
                  resume.linkedApplications.length > 0 ? (
                    <div className="flex flex-wrap gap-1.5">
                      {resume.linkedApplications.slice(0, 5).map((app) => (
                        <TagBadge key={app.id}>
                          {app.companyName} ({app.jobRole})
                        </TagBadge>
                      ))}
                      {resume.linkedApplications.length > 5 && (
                        <TagBadge>
                          +{resume.linkedApplications.length - 5} more
                        </TagBadge>
                      )}
                    </div>
                  ) : (
                    <p className="text-xs text-slate-500">
                      Not attached to any application yet.
                    </p>
                  )}
                </div>
              </div>

              <div className="mt-5 flex flex-wrap items-center justify-between gap-2 border-t border-slate-800/80 pt-3">
                <Button
                  size="sm"
                  variant="ghost"
                  onClick={() => {
                    setDefaultTitle(resume.title);
                    setUploadOpen(true);
                  }}
                >
                  + New Version
                </Button>
                <div className="flex items-center gap-1.5">
                  <Button
                    size="sm"
                    variant="secondary"
                    leftIcon={<Eye className="h-3.5 w-3.5" />}
                    onClick={() => setPreviewResume(resume)}
                  >
                    Preview
                  </Button>
                  <Button
                    size="sm"
                    variant="secondary"
                    leftIcon={<Download className="h-3.5 w-3.5" />}
                    onClick={() => void handleDownload(resume)}
                  >
                    Download
                  </Button>
                  <button
                    type="button"
                    aria-label={`Delete resume ${resume.title} ${resume.versionLabel}`}
                    onClick={() => setDeleteTarget(resume)}
                    title="Delete version"
                    className="rounded-lg p-1.5 text-slate-400 hover:bg-rose-500/15 hover:text-rose-400"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              </div>
            </Card>
          ))}
        </div>
      )}

      <ResumeUploadModal
        isOpen={uploadOpen}
        onClose={() => setUploadOpen(false)}
        defaultTitle={defaultTitle}
        onUploaded={() => void loadResumes()}
      />

      <PdfPreviewModal
        resume={previewResume}
        onClose={() => setPreviewResume(null)}
      />

      <ConfirmDialog
        isOpen={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={() => void handleConfirmDelete()}
        isLoading={deleting}
        title="Delete Resume Version"
        description={
          deleteTarget
            ? `Delete "${deleteTarget.title}" (${deleteTarget.versionLabel})? Versions linked to applications are protected and cannot be deleted without unlinking.`
            : ''
        }
        confirmLabel="Delete Version"
      />
    </div>
  );
}
