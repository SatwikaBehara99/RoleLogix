import { useCallback, useEffect, useState } from 'react';
import {
  ExternalLink,
  FileCode2,
  Pencil,
  Plus,
  Search,
  Sparkles,
  Trash2,
} from 'lucide-react';
import { JdModal } from '../components/jds/JdModal';
import { TagBadge } from '../components/ui/Badge';
import { Button } from '../components/ui/Button';
import { Card } from '../components/ui/Card';
import { ConfirmDialog } from '../components/ui/ConfirmDialog';
import { EmptyState } from '../components/ui/EmptyState';
import { Skeleton } from '../components/ui/Skeleton';
import { useToast } from '../context/ToastContext';
import { apiRequest } from '../lib/api';
import { formatDate } from '../lib/format';
import type { JobDescription } from '../types';

export function JobDescriptionsPage() {
  const { showToast } = useToast();
  const [jds, setJds] = useState<JobDescription[]>([]);
  const [search, setSearch] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [modalOpen, setModalOpen] = useState(false);
  const [editingJd, setEditingJd] = useState<JobDescription | null>(null);
  const [extractingId, setExtractingId] = useState<string | null>(null);
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<JobDescription | null>(null);
  const [deleting, setDeleting] = useState(false);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setDebouncedSearch(search.trim());
    }, 250);
    return () => window.clearTimeout(timer);
  }, [search]);

  const loadJds = useCallback(async () => {
    setLoading(true);
    try {
      const q = debouncedSearch
        ? `?search=${encodeURIComponent(debouncedSearch)}`
        : '';
      const res = await apiRequest<{ jobDescriptions: JobDescription[] }>(
        `/job-descriptions${q}`
      );
      setJds(res.jobDescriptions);
    } catch (err) {
      showToast('Failed to load job descriptions', {
        description: err instanceof Error ? err.message : 'Server error',
        variant: 'error',
      });
    } finally {
      setLoading(false);
    }
  }, [debouncedSearch, showToast]);

  useEffect(() => {
    void loadJds();
  }, [loadJds]);

  const handleExtractSkills = async (jd: JobDescription) => {
    setExtractingId(jd._id);
    try {
      const res = await apiRequest<{
        jobDescription: JobDescription;
        skills: string[];
      }>(`/job-descriptions/${jd._id}/extract-skills`, {
        method: 'POST',
      });
      showToast(`Extracted ${res.skills.length} skills`, { variant: 'success' });
      void loadJds();
    } catch (err) {
      showToast('AI Skill Extraction unavailable', {
        description: err instanceof Error ? err.message : 'Gemini unavailable',
        variant: 'error',
      });
    } finally {
      setExtractingId(null);
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await apiRequest(`/job-descriptions/${deleteTarget._id}`, {
        method: 'DELETE',
      });
      showToast('Job description deleted', { variant: 'success' });
      setDeleteTarget(null);
      void loadJds();
    } catch (err) {
      showToast('Delete failed', {
        description: err instanceof Error ? err.message : 'Server error',
        variant: 'error',
      });
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-white">
            Job Description Manager
          </h1>
          <p className="mt-0.5 text-sm text-slate-400">
            Save full job postings, extract required skills with Gemini AI, and
            attach them to applications.
          </p>
        </div>
        <Button
          leftIcon={<Plus className="h-4 w-4" />}
          onClick={() => {
            setEditingJd(null);
            setModalOpen(true);
          }}
        >
          Save Job Description
        </Button>
      </div>

      <Card className="p-4">
        <div className="relative max-w-md">
          <Search className="pointer-events-none absolute left-3.5 top-3 h-4 w-4 text-slate-500" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by role, company, or skill..."
            className="w-full rounded-xl border border-slate-700 bg-slate-950 py-2 pl-10 pr-3.5 text-sm text-slate-100 placeholder-slate-500 focus:border-indigo-500 focus:outline-none"
          />
        </div>
      </Card>

      {loading ? (
        <div className="space-y-4">
          {Array.from({ length: 3 }).map((_, i) => (
            <Skeleton key={i} className="h-44 rounded-2xl" />
          ))}
        </div>
      ) : jds.length === 0 ? (
        <EmptyState
          icon={<FileCode2 className="h-6 w-6" />}
          title="No saved job descriptions"
          description="Save full job descriptions before postings expire so you can review requirements before interviews."
          action={
            <Button
              leftIcon={<Plus className="h-4 w-4" />}
              onClick={() => {
                setEditingJd(null);
                setModalOpen(true);
              }}
            >
              Add Job Description
            </Button>
          }
        />
      ) : (
        <div className="space-y-4">
          {jds.map((jd) => {
            const isExpanded = expandedId === jd._id;
            return (
              <Card key={jd._id} className="p-5">
                <div className="flex flex-wrap items-start justify-between gap-4">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className="text-base font-semibold text-white">
                        {jd.title}
                      </h3>
                      <TagBadge className="border-indigo-500/30 bg-indigo-500/10 text-indigo-300">
                        {jd.companyName}
                      </TagBadge>
                      {jd.location && <TagBadge>{jd.location}</TagBadge>}
                    </div>
                    <p className="mt-1 text-xs text-slate-400">
                      Saved {formatDate(jd.createdAt)} • Linked to{' '}
                      {jd.linkedApplicationsCount || 0} application(s)
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <Button
                      size="sm"
                      variant="secondary"
                      isLoading={extractingId === jd._id}
                      leftIcon={<Sparkles className="h-3.5 w-3.5 text-indigo-400" />}
                      onClick={() => void handleExtractSkills(jd)}
                    >
                      Extract Skills
                    </Button>
                    {jd.sourceUrl && (
                      <a
                        href={jd.sourceUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 rounded-lg border border-slate-700 bg-slate-800 px-2.5 py-1.5 text-xs font-medium text-slate-200 hover:bg-slate-700"
                      >
                        <ExternalLink className="h-3.5 w-3.5" />
                        Link
                      </a>
                    )}
                    <button
                      type="button"
                      aria-label={`Edit job description ${jd.title}`}
                      onClick={() => {
                        setEditingJd(jd);
                        setModalOpen(true);
                      }}
                      className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-800 hover:text-indigo-300"
                    >
                      <Pencil className="h-4 w-4" />
                    </button>
                    <button
                      type="button"
                      aria-label={`Delete job description ${jd.title}`}
                      onClick={() => setDeleteTarget(jd)}
                      className="rounded-lg p-1.5 text-slate-400 hover:bg-rose-500/15 hover:text-rose-400"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </div>

                {jd.extractedSkills && jd.extractedSkills.length > 0 && (
                  <div className="mt-4 flex flex-wrap gap-1.5">
                    {jd.extractedSkills.map((skill) => (
                      <TagBadge
                        key={skill}
                        className="border-emerald-500/30 bg-emerald-500/10 text-emerald-300"
                      >
                        {skill}
                      </TagBadge>
                    ))}
                  </div>
                )}

                <div className="mt-4">
                  <p
                    className={`whitespace-pre-wrap text-xs leading-relaxed text-slate-300 ${
                      isExpanded ? '' : 'line-clamp-3'
                    }`}
                  >
                    {jd.rawText}
                  </p>
                  <button
                    type="button"
                    onClick={() => setExpandedId(isExpanded ? null : jd._id)}
                    className="mt-1.5 text-xs font-medium text-indigo-400 hover:text-indigo-300"
                  >
                    {isExpanded ? 'Show less' : 'Read full description'}
                  </button>
                </div>
              </Card>
            );
          })}
        </div>
      )}

      <JdModal
        isOpen={modalOpen}
        onClose={() => setModalOpen(false)}
        initialJd={editingJd}
        onSaved={() => void loadJds()}
      />

      <ConfirmDialog
        isOpen={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={() => void handleConfirmDelete()}
        isLoading={deleting}
        title="Delete Job Description"
        description={
          deleteTarget
            ? `Delete "${deleteTarget.title}" at ${deleteTarget.companyName}? Any linked applications will remain intact.`
            : ''
        }
        confirmLabel="Delete JD"
      />
    </div>
  );
}
