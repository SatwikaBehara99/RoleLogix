import { useCallback, useEffect, useState } from 'react';
import {
  ArrowRight,
  Award,
  Bell,
  Briefcase,
  CalendarClock,
  CheckCircle2,
  Clock,
  Plus,
  Send,
  XCircle,
} from 'lucide-react';
import { Link } from 'react-router-dom';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { ApplicationModal } from '../components/applications/ApplicationModal';
import { PriorityBadge, StatusBadge } from '../components/ui/Badge';
import { Button } from '../components/ui/Button';
import { Card, CardHeader } from '../components/ui/Card';
import { EmptyState } from '../components/ui/EmptyState';
import { DashboardSkeleton } from '../components/ui/Skeleton';
import { useToast } from '../context/ToastContext';
import { apiRequest } from '../lib/api';
import { STATUS_COLORS } from '../lib/constants';
import { formatDate, formatRelativeTime } from '../lib/format';
import type { DashboardData, JobDescription, Resume } from '../types';

export function DashboardPage() {
  const { showToast } = useToast();
  const [data, setData] = useState<DashboardData | null>(null);
  const [resumes, setResumes] = useState<Resume[]>([]);
  const [jds, setJds] = useState<JobDescription[]>([]);
  const [loading, setLoading] = useState(true);
  const [modalOpen, setModalOpen] = useState(false);

  const loadDashboard = useCallback(async () => {
    try {
      const [dashRes, resumesRes, jdsRes] = await Promise.all([
        apiRequest<DashboardData>('/dashboard'),
        apiRequest<{ resumes: Resume[] }>('/resumes'),
        apiRequest<{ jobDescriptions: JobDescription[] }>('/job-descriptions'),
      ]);
      setData(dashRes);
      setResumes(resumesRes.resumes);
      setJds(jdsRes.jobDescriptions);
    } catch (err) {
      showToast('Failed to load dashboard', {
        description: err instanceof Error ? err.message : 'Server error',
        variant: 'error',
      });
    } finally {
      setLoading(false);
    }
  }, [showToast]);

  useEffect(() => {
    void loadDashboard();
  }, [loadDashboard]);

  if (loading) {
    return <DashboardSkeleton />;
  }

  const summary = data?.summary || {
    total: 0,
    applied: 0,
    inProgress: 0,
    interviews: 0,
    offers: 0,
    rejected: 0,
    wishlist: 0,
    withdrawn: 0,
    noResponse: 0,
  };

  const kpiCards = [
    {
      label: 'Total Applications',
      value: summary.total,
      icon: Briefcase,
      accent: 'text-indigo-400 bg-indigo-500/15 border-indigo-500/30',
    },
    {
      label: 'Applied',
      value: summary.applied,
      icon: Send,
      accent: 'text-sky-400 bg-sky-500/15 border-sky-500/30',
    },
    {
      label: 'In Progress',
      value: summary.inProgress,
      icon: Clock,
      accent: 'text-amber-400 bg-amber-500/15 border-amber-500/30',
    },
    {
      label: 'Interviews',
      value: summary.interviews,
      icon: CalendarClock,
      accent: 'text-purple-400 bg-purple-500/15 border-purple-500/30',
    },
    {
      label: 'Offers',
      value: summary.offers,
      icon: Award,
      accent: 'text-emerald-400 bg-emerald-500/15 border-emerald-500/30',
    },
    {
      label: 'Rejected',
      value: summary.rejected,
      icon: XCircle,
      accent: 'text-rose-400 bg-rose-500/15 border-rose-500/30',
    },
  ];

  const nonZeroStatusData = (data?.statusBreakdown || []).filter(
    (item) => item.count > 0
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-white">
            Dashboard
          </h1>
          <p className="mt-0.5 text-sm text-slate-400">
            Live pipeline metrics computed directly from your MongoDB records.
          </p>
        </div>
        <Button
          leftIcon={<Plus className="h-4 w-4" />}
          onClick={() => setModalOpen(true)}
        >
          Add Application
        </Button>
      </div>

      {/* KPI Summary Grid */}
      <div className="grid grid-cols-2 gap-4 md:grid-cols-3 xl:grid-cols-6">
        {kpiCards.map(({ label, value, icon: Icon, accent }) => (
          <Card key={label} className="p-4">
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium text-slate-400">{label}</span>
              <span
                className={`flex h-8 w-8 items-center justify-center rounded-lg border ${accent}`}
              >
                <Icon className="h-4 w-4" />
              </span>
            </div>
            <p className="mt-3 font-mono text-2xl font-bold text-white">
              {value}
            </p>
          </Card>
        ))}
      </div>

      {/* Charts Row */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader
            title="Application Status Breakdown"
            subtitle="Distribution across all tracked pipeline stages"
          />
          <div className="h-72 p-4">
            {nonZeroStatusData.length === 0 ? (
              <div className="flex h-full items-center justify-center text-sm text-slate-500">
                Add your first application to visualize status distribution.
              </div>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  data={nonZeroStatusData}
                  layout="vertical"
                  margin={{ top: 4, right: 20, left: 20, bottom: 4 }}
                >
                  <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
                  <XAxis
                    type="number"
                    allowDecimals={false}
                    stroke="#94a3b8"
                    fontSize={12}
                  />
                  <YAxis
                    type="category"
                    dataKey="status"
                    width={130}
                    stroke="#94a3b8"
                    fontSize={11}
                  />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: '#0f172a',
                      borderColor: '#334155',
                      borderRadius: '0.75rem',
                      color: '#f8fafc',
                    }}
                  />
                  <Bar dataKey="count" radius={[0, 6, 6, 0]}>
                    {nonZeroStatusData.map((entry) => (
                      <Cell
                        key={entry.status}
                        fill={STATUS_COLORS[entry.status]?.hex || '#6366f1'}
                      />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            )}
          </div>
        </Card>

        <Card>
          <CardHeader
            title="Weekly Application Activity"
            subtitle="Applications submitted over the past 8 weeks"
          />
          <div className="h-72 p-4">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart
                data={data?.weeklyActivity || []}
                margin={{ top: 10, right: 20, left: 0, bottom: 4 }}
              >
                <defs>
                  <linearGradient id="weeklyFill" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#6366f1" stopOpacity={0.45} />
                    <stop offset="95%" stopColor="#6366f1" stopOpacity={0.02} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
                <XAxis dataKey="label" stroke="#94a3b8" fontSize={12} />
                <YAxis
                  allowDecimals={false}
                  stroke="#94a3b8"
                  fontSize={12}
                />
                <Tooltip
                  contentStyle={{
                    backgroundColor: '#0f172a',
                    borderColor: '#334155',
                    borderRadius: '0.75rem',
                    color: '#f8fafc',
                  }}
                />
                <Area
                  type="monotone"
                  dataKey="count"
                  name="Applications"
                  stroke="#818cf8"
                  strokeWidth={2.5}
                  fill="url(#weeklyFill)"
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </Card>
      </div>

      {/* Bottom Grid: Recent Applications & Upcoming Reminders */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardHeader
            title="Recent Applications"
            subtitle="Your latest tracked submissions"
            action={
              <Link
                to="/applications"
                className="inline-flex items-center gap-1 text-xs font-medium text-indigo-400 hover:text-indigo-300"
              >
                View all <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            }
          />
          <div className="p-4">
            {!data?.recentApplications.length ? (
              <EmptyState
                icon={<Briefcase className="h-6 w-6" />}
                title="No applications tracked yet"
                description="Start by adding your first job application and linking a PDF resume version."
                action={
                  <Button
                    size="sm"
                    leftIcon={<Plus className="h-4 w-4" />}
                    onClick={() => setModalOpen(true)}
                  >
                    Add Application
                  </Button>
                }
              />
            ) : (
              <div className="divide-y divide-slate-800/70">
                {data.recentApplications.map((app) => (
                  <div
                    key={app._id}
                    className="flex flex-wrap items-center justify-between gap-3 py-3 first:pt-0 last:pb-0"
                  >
                    <div>
                      <p className="text-sm font-semibold text-slate-100">
                        {app.companyName}
                      </p>
                      <p className="text-xs text-slate-400">
                        {app.jobRole} • {app.applicationPortal} •{' '}
                        {formatDate(app.applicationDate)}
                      </p>
                    </div>
                    <StatusBadge status={app.status} />
                  </div>
                ))}
              </div>
            )}
          </div>
        </Card>

        <Card>
          <CardHeader
            title="Upcoming Reminders"
            subtitle="Follow-ups & prep"
            action={
              <Link
                to="/reminders"
                className="inline-flex items-center gap-1 text-xs font-medium text-indigo-400 hover:text-indigo-300"
              >
                Manage <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            }
          />
          <div className="p-4">
            {!data?.upcomingReminders.length ? (
              <div className="flex flex-col items-center py-8 text-center">
                <Bell className="mb-2 h-7 w-7 text-slate-600" />
                <p className="text-sm font-medium text-slate-300">
                  No pending reminders
                </p>
                <p className="mt-1 text-xs text-slate-500">
                  Create follow-up reminders from the Reminders tab.
                </p>
              </div>
            ) : (
              <div className="space-y-3">
                {data.upcomingReminders.map((rem) => {
                  const linkedApp =
                    typeof rem.applicationId === 'object' && rem.applicationId
                      ? rem.applicationId
                      : null;
                  return (
                    <div
                      key={rem._id}
                      className="rounded-xl border border-slate-800 bg-slate-950/60 p-3"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <p className="text-sm font-medium text-slate-100">
                          {rem.title}
                        </p>
                        <PriorityBadge priority={rem.priority} />
                      </div>
                      {linkedApp && (
                        <p className="mt-1 text-xs text-indigo-400">
                          {linkedApp.companyName} — {linkedApp.jobRole}
                        </p>
                      )}
                      <div className="mt-2 flex items-center gap-1.5 text-xs text-slate-400">
                        <CheckCircle2 className="h-3.5 w-3.5 text-slate-500" />
                        <span>
                          {formatDate(rem.dueDate)} ({formatRelativeTime(rem.dueDate)})
                        </span>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </Card>
      </div>

      <ApplicationModal
        isOpen={modalOpen}
        onClose={() => setModalOpen(false)}
        initialApplication={null}
        resumes={resumes}
        jobDescriptions={jds}
        onSaved={() => {
          void loadDashboard();
        }}
      />
    </div>
  );
}
