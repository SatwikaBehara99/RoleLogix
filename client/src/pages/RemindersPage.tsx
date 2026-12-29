import { useCallback, useEffect, useState } from 'react';
import { Bell, CheckCircle2, Circle, Plus, Trash2 } from 'lucide-react';
import { ReminderModal } from '../components/reminders/ReminderModal';
import { PriorityBadge } from '../components/ui/Badge';
import { Button } from '../components/ui/Button';
import { Card } from '../components/ui/Card';
import { EmptyState } from '../components/ui/EmptyState';
import { Skeleton } from '../components/ui/Skeleton';
import { useToast } from '../context/ToastContext';
import { apiRequest } from '../lib/api';
import { formatDate, formatRelativeTime } from '../lib/format';
import type { Application, Reminder } from '../types';

export function RemindersPage() {
  const { showToast } = useToast();
  const [reminders, setReminders] = useState<Reminder[]>([]);
  const [applications, setApplications] = useState<Application[]>([]);
  const [filter, setFilter] = useState<'all' | 'pending' | 'completed'>('pending');
  const [loading, setLoading] = useState(true);
  const [modalOpen, setModalOpen] = useState(false);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const q =
        filter === 'pending'
          ? '?completed=false'
          : filter === 'completed'
            ? '?completed=true'
            : '';

      const [remRes, appRes] = await Promise.all([
        apiRequest<{ reminders: Reminder[] }>(`/reminders${q}`),
        apiRequest<{ applications: Application[] }>('/applications?limit=100'),
      ]);

      setReminders(remRes.reminders);
      setApplications(appRes.applications);
    } catch (err) {
      showToast('Failed to load reminders', {
        description: err instanceof Error ? err.message : 'Server error',
        variant: 'error',
      });
    } finally {
      setLoading(false);
    }
  }, [filter, showToast]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const handleToggle = async (rem: Reminder) => {
    try {
      await apiRequest(`/reminders/${rem._id}`, {
        method: 'PATCH',
        body: JSON.stringify({ isCompleted: !rem.isCompleted }),
      });
      void loadData();
    } catch (err) {
      showToast('Failed to update reminder', {
        description: err instanceof Error ? err.message : 'Server error',
        variant: 'error',
      });
    }
  };

  const handleDelete = async (rem: Reminder) => {
    try {
      await apiRequest(`/reminders/${rem._id}`, { method: 'DELETE' });
      showToast('Reminder deleted', { variant: 'success' });
      void loadData();
    } catch (err) {
      showToast('Delete failed', {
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
            Reminders
          </h1>
          <p className="mt-0.5 text-sm text-slate-400">
            Track follow-ups, assessment deadlines, and interview prep tasks.
          </p>
        </div>
        <Button
          leftIcon={<Plus className="h-4 w-4" />}
          onClick={() => setModalOpen(true)}
        >
          Add Reminder
        </Button>
      </div>

      <div className="flex gap-2">
        {(['pending', 'completed', 'all'] as const).map((tab) => (
          <button
            key={tab}
            type="button"
            onClick={() => setFilter(tab)}
            className={`rounded-xl border px-3.5 py-1.5 text-xs font-medium capitalize transition-colors ${
              filter === tab
                ? 'border-indigo-500/40 bg-indigo-600/20 text-indigo-300'
                : 'border-slate-800 bg-slate-900 text-slate-400 hover:text-slate-200'
            }`}
          >
            {tab}
          </button>
        ))}
      </div>

      {loading ? (
        <div className="space-y-3">
          {Array.from({ length: 4 }).map((_, i) => (
            <Skeleton key={i} className="h-20 rounded-2xl" />
          ))}
        </div>
      ) : reminders.length === 0 ? (
        <EmptyState
          icon={<Bell className="h-6 w-6" />}
          title="No reminders in this view"
          description="Add a follow-up reminder to never miss a recruiter check-in or interview deadline."
          action={
            <Button
              leftIcon={<Plus className="h-4 w-4" />}
              onClick={() => setModalOpen(true)}
            >
              Create Reminder
            </Button>
          }
        />
      ) : (
        <div className="space-y-3">
          {reminders.map((rem) => {
            const linkedApp =
              typeof rem.applicationId === 'object' && rem.applicationId
                ? rem.applicationId
                : null;

            return (
              <Card
                key={rem._id}
                className="flex items-start justify-between gap-4 p-4"
              >
                <div className="flex items-start gap-3">
                  <button
                    type="button"
                    onClick={() => void handleToggle(rem)}
                    aria-label={
                      rem.isCompleted ? 'Mark incomplete' : 'Mark complete'
                    }
                    className="mt-0.5 text-slate-400 transition-colors hover:text-emerald-400"
                  >
                    {rem.isCompleted ? (
                      <CheckCircle2 className="h-5 w-5 text-emerald-400" />
                    ) : (
                      <Circle className="h-5 w-5" />
                    )}
                  </button>
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <p
                        className={`text-sm font-semibold ${
                          rem.isCompleted
                            ? 'text-slate-500 line-through'
                            : 'text-slate-100'
                        }`}
                      >
                        {rem.title}
                      </p>
                      <PriorityBadge priority={rem.priority} />
                    </div>
                    {linkedApp && (
                      <p className="mt-1 text-xs font-medium text-indigo-400">
                        {linkedApp.companyName} — {linkedApp.jobRole} (
                        {linkedApp.status})
                      </p>
                    )}
                    {rem.description && (
                      <p className="mt-1 text-xs text-slate-400">
                        {rem.description}
                      </p>
                    )}
                    <p className="mt-1.5 font-mono text-[11px] text-slate-500">
                      Due {formatDate(rem.dueDate)} •{' '}
                      {formatRelativeTime(rem.dueDate)}
                    </p>
                  </div>
                </div>

                <button
                  type="button"
                  aria-label={`Delete reminder ${rem.title}`}
                  onClick={() => void handleDelete(rem)}
                  className="rounded-lg p-1.5 text-slate-400 hover:bg-rose-500/15 hover:text-rose-400"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </Card>
            );
          })}
        </div>
      )}

      <ReminderModal
        isOpen={modalOpen}
        onClose={() => setModalOpen(false)}
        applications={applications}
        onCreated={() => void loadData()}
      />
    </div>
  );
}
