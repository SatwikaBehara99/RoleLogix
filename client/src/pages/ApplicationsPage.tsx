import { useCallback, useEffect, useState } from 'react';
import { Briefcase, Filter, Plus, Search } from 'lucide-react';
import { ApplicationDetailModal } from '../components/applications/ApplicationDetailDrawer';
import { ApplicationModal } from '../components/applications/ApplicationModal';
import { ApplicationsTable } from '../components/applications/ApplicationsTable';
import { PdfPreviewModal } from '../components/resumes/PdfPreviewModal';
import { Button } from '../components/ui/Button';
import { Card } from '../components/ui/Card';
import { ConfirmDialog } from '../components/ui/ConfirmDialog';
import { EmptyState } from '../components/ui/EmptyState';
import { Skeleton } from '../components/ui/Skeleton';
import { useToast } from '../context/ToastContext';
import { apiRequest } from '../lib/api';
import {
  APPLICATION_PORTALS,
  APPLICATION_STATUSES,
  JOB_TYPES,
  type Application,
  type ApplicationStatus,
  type JobDescription,
  type Resume,
} from '../types';

export function ApplicationsPage() {
  const { showToast } = useToast();
  const [applications, setApplications] = useState<Application[]>([]);
  const [resumes, setResumes] = useState<Resume[]>([]);
  const [jds, setJds] = useState<JobDescription[]>([]);
  const [loading, setLoading] = useState(true);

  const [search, setSearch] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [portalFilter, setPortalFilter] = useState('');
  const [jobTypeFilter, setJobTypeFilter] = useState('');
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [totalCount, setTotalCount] = useState(0);

  const [modalOpen, setModalOpen] = useState(false);
  const [editingApp, setEditingApp] = useState<Application | null>(null);
  const [viewingApp, setViewingApp] = useState<Application | null>(null);
  const [previewResume, setPreviewResume] = useState<Resume | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<Application | null>(null);
  const [deleting, setDeleting] = useState(false);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setDebouncedSearch(search.trim());
    }, 250);
    return () => window.clearTimeout(timer);
  }, [search]);

  const fetchAll = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      params.set('page', String(page));
      params.set('limit', '15');
      if (debouncedSearch) params.set('search', debouncedSearch);
      if (statusFilter) params.set('status', statusFilter);
      if (portalFilter) params.set('portal', portalFilter);
      if (jobTypeFilter) params.set('jobType', jobTypeFilter);

      const [appsRes, resumesRes, jdsRes] = await Promise.all([
        apiRequest<{
          applications: Application[];
          pagination: { total: number; page: number; totalPages: number };
        }>(`/applications?${params.toString()}`),
        apiRequest<{ resumes: Resume[] }>('/resumes'),
        apiRequest<{ jobDescriptions: JobDescription[] }>('/job-descriptions'),
      ]);

      setApplications(appsRes.applications);
      setTotalPages(appsRes.pagination.totalPages);
      setTotalCount(appsRes.pagination.total);
      setResumes(resumesRes.resumes);
      setJds(jdsRes.jobDescriptions);
    } catch (err) {
      showToast('Failed to load applications', {
        description: err instanceof Error ? err.message : 'Server error',
        variant: 'error',
      });
    } finally {
      setLoading(false);
    }
  }, [page, debouncedSearch, statusFilter, portalFilter, jobTypeFilter, showToast]);

  useEffect(() => {
    void fetchAll();
  }, [fetchAll]);

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await apiRequest(`/applications/${deleteTarget._id}`, { method: 'DELETE' });
      showToast('Application deleted', { variant: 'success' });
      setDeleteTarget(null);
      void fetchAll();
    } catch (err) {
      showToast('Delete failed', {
        description: err instanceof Error ? err.message : 'Server error',
        variant: 'error',
      });
    } finally {
      setDeleting(false);
    }
  };

  const handleQuickStatusChange = async (
    appId: string,
    status: ApplicationStatus
  ) => {
    try {
      await apiRequest(`/applications/${appId}`, {
        method: 'PATCH',
        body: JSON.stringify({ status }),
      });
      showToast(`Status updated to ${status}`, { variant: 'success' });
      void fetchAll();
    } catch (err) {
      showToast('Could not update status', {
        description: err instanceof Error ? err.message : 'Server error',
        variant: 'error',
      });
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-white">
            Job Applications
          </h1>
          <p className="mt-0.5 text-sm text-slate-400">
            {totalCount} tracked application{totalCount === 1 ? '' : 's'} across
            all portals.
          </p>
        </div>
        <Button
          leftIcon={<Plus className="h-4 w-4" />}
          onClick={() => {
            setEditingApp(null);
            setModalOpen(true);
          }}
        >
          Add Application
        </Button>
      </div>

      {/* Filters Bar */}
      <Card className="p-4">
        <div className="grid grid-cols-1 gap-3 md:grid-cols-2 lg:grid-cols-5">
          <div className="relative lg:col-span-2">
            <Search className="pointer-events-none absolute left-3.5 top-3 h-4 w-4 text-slate-500" />
            <input
              type="text"
              value={search}
              onChange={(e) => {
                setPage(1);
                setSearch(e.target.value);
              }}
              placeholder="Search company, role, location..."
              className="w-full rounded-xl border border-slate-700 bg-slate-950 py-2 pl-10 pr-3.5 text-sm text-slate-100 placeholder-slate-500 focus:border-indigo-500 focus:outline-none"
            />
          </div>

          <select
            value={statusFilter}
            onChange={(e) => {
              setPage(1);
              setStatusFilter(e.target.value);
            }}
            className="rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-slate-100 focus:border-indigo-500 focus:outline-none"
          >
            <option value="">All Statuses</option>
            {APPLICATION_STATUSES.map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </select>

          <select
            value={portalFilter}
            onChange={(e) => {
              setPage(1);
              setPortalFilter(e.target.value);
            }}
            className="rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-slate-100 focus:border-indigo-500 focus:outline-none"
          >
            <option value="">All Portals</option>
            {APPLICATION_PORTALS.map((p) => (
              <option key={p} value={p}>
                {p}
              </option>
            ))}
          </select>

          <div className="flex gap-2">
            <select
              value={jobTypeFilter}
              onChange={(e) => {
                setPage(1);
                setJobTypeFilter(e.target.value);
              }}
              className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-slate-100 focus:border-indigo-500 focus:outline-none"
            >
              <option value="">All Types</option>
              {JOB_TYPES.map((jt) => (
                <option key={jt} value={jt}>
                  {jt}
                </option>
              ))}
            </select>
            {(search || statusFilter || portalFilter || jobTypeFilter) && (
              <Button
                variant="ghost"
                size="sm"
                title="Clear filters"
                onClick={() => {
                  setSearch('');
                  setStatusFilter('');
                  setPortalFilter('');
                  setJobTypeFilter('');
                  setPage(1);
                }}
              >
                <Filter className="h-4 w-4" />
              </Button>
            )}
          </div>
        </div>
      </Card>

      {/* Applications Table */}
      <Card>
        {loading ? (
          <div className="space-y-3 p-5">
            {Array.from({ length: 5 }).map((_, i) => (
              <Skeleton key={i} className="h-12 w-full" />
            ))}
          </div>
        ) : applications.length === 0 ? (
          <div className="p-6">
            <EmptyState
              icon={<Briefcase className="h-6 w-6" />}
              title="No matching applications"
              description={
                search || statusFilter || portalFilter || jobTypeFilter
                  ? 'Try adjusting or clearing your filters to see more applications.'
                  : 'Create your first application record to start tracking your pipeline.'
              }
              action={
                <Button
                  leftIcon={<Plus className="h-4 w-4" />}
                  onClick={() => {
                    setEditingApp(null);
                    setModalOpen(true);
                  }}
                >
                  Add Application
                </Button>
              }
            />
          </div>
        ) : (
          <>
            <ApplicationsTable
              applications={applications}
              onView={(app) => setViewingApp(app)}
              onEdit={(app) => {
                setEditingApp(app);
                setModalOpen(true);
              }}
              onDelete={(app) => setDeleteTarget(app)}
              onQuickStatusChange={(id, status) =>
                void handleQuickStatusChange(id, status)
              }
            />

            {totalPages > 1 && (
              <div className="flex items-center justify-between border-t border-slate-800 px-4 py-3 text-xs text-slate-400">
                <span>
                  Page {page} of {totalPages}
                </span>
                <div className="flex gap-2">
                  <Button
                    size="sm"
                    variant="secondary"
                    disabled={page <= 1}
                    onClick={() => setPage((p) => p - 1)}
                  >
                    Previous
                  </Button>
                  <Button
                    size="sm"
                    variant="secondary"
                    disabled={page >= totalPages}
                    onClick={() => setPage((p) => p + 1)}
                  >
                    Next
                  </Button>
                </div>
              </div>
            )}
          </>
        )}
      </Card>

      <ApplicationModal
        isOpen={modalOpen}
        onClose={() => setModalOpen(false)}
        initialApplication={editingApp}
        resumes={resumes}
        jobDescriptions={jds}
        onSaved={() => void fetchAll()}
      />

      <ApplicationDetailModal
        application={viewingApp}
        onClose={() => setViewingApp(null)}
        onEdit={(app) => {
          setEditingApp(app);
          setModalOpen(true);
        }}
        onPreviewResume={(resume) => setPreviewResume(resume)}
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
        title="Delete Application"
        description={
          deleteTarget
            ? `Are you sure you want to delete your ${deleteTarget.jobRole} application at ${deleteTarget.companyName}? Associated reminders will be unlinked.`
            : ''
        }
        confirmLabel="Delete Application"
      />
    </div>
  );
}
