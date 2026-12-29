import React, { useEffect, useState } from 'react';
import { apiRequest } from '../../lib/api';
import { formatDateInputValue } from '../../lib/format';
import { useToast } from '../../context/ToastContext';
import {
  APPLICATION_PORTALS,
  APPLICATION_STATUSES,
  JOB_TYPES,
  type Application,
  type ApplicationPortal,
  type ApplicationStatus,
  type JobDescription,
  type JobType,
  type Resume,
} from '../../types';
import { Button } from '../ui/Button';
import { Modal } from '../ui/Modal';

export function ApplicationModal({
  isOpen,
  onClose,
  initialApplication,
  resumes,
  jobDescriptions,
  onSaved,
}: {
  isOpen: boolean;
  onClose: () => void;
  initialApplication: Application | null;
  resumes: Resume[];
  jobDescriptions: JobDescription[];
  onSaved: (app: Application) => void;
}) {
  const { showToast } = useToast();
  const [companyName, setCompanyName] = useState('');
  const [jobRole, setJobRole] = useState('');
  const [jobLocation, setJobLocation] = useState('');
  const [jobType, setJobType] = useState<JobType>('Full-time');
  const [salary, setSalary] = useState('');
  const [applicationDate, setApplicationDate] = useState(formatDateInputValue());
  const [applicationPortal, setApplicationPortal] =
    useState<ApplicationPortal>('LinkedIn');
  const [jobPostingUrl, setJobPostingUrl] = useState('');
  const [status, setStatus] = useState<ApplicationStatus>('Applied');
  const [resumeId, setResumeId] = useState('');
  const [jobDescriptionId, setJobDescriptionId] = useState('');
  const [jobDescription, setJobDescription] = useState('');
  const [notes, setNotes] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (initialApplication) {
      setCompanyName(initialApplication.companyName);
      setJobRole(initialApplication.jobRole);
      setJobLocation(initialApplication.jobLocation || '');
      setJobType(initialApplication.jobType || 'Full-time');
      setSalary(initialApplication.salary || '');
      setApplicationDate(
        formatDateInputValue(initialApplication.applicationDate)
      );
      setApplicationPortal(initialApplication.applicationPortal || 'LinkedIn');
      setJobPostingUrl(initialApplication.jobPostingUrl || '');
      setStatus(initialApplication.status || 'Applied');
      setResumeId(
        typeof initialApplication.resumeId === 'object' &&
          initialApplication.resumeId
          ? initialApplication.resumeId._id
          : (initialApplication.resumeId as string) || ''
      );
      setJobDescriptionId(
        typeof initialApplication.jobDescriptionId === 'object' &&
          initialApplication.jobDescriptionId
          ? initialApplication.jobDescriptionId._id
          : (initialApplication.jobDescriptionId as string) || ''
      );
      setJobDescription(initialApplication.jobDescription || '');
      setNotes(initialApplication.notes || '');
    } else {
      setCompanyName('');
      setJobRole('');
      setJobLocation('');
      setJobType('Full-time');
      setSalary('');
      setApplicationDate(formatDateInputValue());
      setApplicationPortal('LinkedIn');
      setJobPostingUrl('');
      setStatus('Applied');
      setResumeId('');
      setJobDescriptionId('');
      setJobDescription('');
      setNotes('');
    }
  }, [initialApplication, isOpen]);

  const handleSelectSavedJd = (selectedId: string) => {
    setJobDescriptionId(selectedId);
    if (!selectedId) return;
    const found = jobDescriptions.find((jd) => jd._id === selectedId);
    if (found) {
      if (!companyName.trim()) setCompanyName(found.companyName);
      if (!jobRole.trim()) setJobRole(found.title);
      if (!jobLocation.trim() && found.location) setJobLocation(found.location);
      if (!jobPostingUrl.trim() && found.sourceUrl) {
        setJobPostingUrl(found.sourceUrl);
      }
      if (!jobDescription.trim()) setJobDescription(found.rawText);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const payload = {
        companyName: companyName.trim(),
        jobRole: jobRole.trim(),
        jobLocation: jobLocation.trim(),
        jobType,
        salary: salary.trim(),
        applicationDate,
        applicationPortal,
        jobPostingUrl: jobPostingUrl.trim(),
        status,
        resumeId: resumeId || null,
        jobDescriptionId: jobDescriptionId || null,
        jobDescription: jobDescription.trim(),
        notes: notes.trim(),
      };

      const res = initialApplication
        ? await apiRequest<{ application: Application }>(
            `/applications/${initialApplication._id}`,
            { method: 'PATCH', body: JSON.stringify(payload) }
          )
        : await apiRequest<{ application: Application }>('/applications', {
            method: 'POST',
            body: JSON.stringify(payload),
          });

      showToast(
        initialApplication ? 'Application updated' : 'Application added',
        {
          description: `${res.application.companyName} — ${res.application.jobRole}`,
          variant: 'success',
        }
      );
      onSaved(res.application);
      onClose();
    } catch (err) {
      showToast('Could not save application', {
        description: err instanceof Error ? err.message : 'Validation failed',
        variant: 'error',
      });
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={initialApplication ? 'Edit Job Application' : 'Add Job Application'}
      subtitle="Track company details, exact resume version used, and pipeline status."
      maxWidthClass="max-w-3xl"
    >
      <form onSubmit={(e) => void handleSubmit(e)} className="space-y-4">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <label className="mb-1.5 block text-xs font-medium text-slate-300">
              Company Name *
            </label>
            <input
              type="text"
              required
              value={companyName}
              onChange={(e) => setCompanyName(e.target.value)}
              placeholder="e.g., Google"
              className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-2 text-sm text-slate-100 focus:border-indigo-500 focus:outline-none"
            />
          </div>
          <div>
            <label className="mb-1.5 block text-xs font-medium text-slate-300">
              Job Role *
            </label>
            <input
              type="text"
              required
              value={jobRole}
              onChange={(e) => setJobRole(e.target.value)}
              placeholder="e.g., Software Engineer II"
              className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-2 text-sm text-slate-100 focus:border-indigo-500 focus:outline-none"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          <div>
            <label className="mb-1.5 block text-xs font-medium text-slate-300">
              Application Status
            </label>
            <select
              value={status}
              onChange={(e) => setStatus(e.target.value as ApplicationStatus)}
              className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-slate-100 focus:border-indigo-500 focus:outline-none"
            >
              {APPLICATION_STATUSES.map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="mb-1.5 block text-xs font-medium text-slate-300">
              Application Portal
            </label>
            <select
              value={applicationPortal}
              onChange={(e) =>
                setApplicationPortal(e.target.value as ApplicationPortal)
              }
              className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-slate-100 focus:border-indigo-500 focus:outline-none"
            >
              {APPLICATION_PORTALS.map((p) => (
                <option key={p} value={p}>
                  {p}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="mb-1.5 block text-xs font-medium text-slate-300">
              Application Date
            </label>
            <input
              type="date"
              required
              value={applicationDate}
              onChange={(e) => setApplicationDate(e.target.value)}
              className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-slate-100 focus:border-indigo-500 focus:outline-none"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          <div>
            <label className="mb-1.5 block text-xs font-medium text-slate-300">
              Job Location
            </label>
            <input
              type="text"
              value={jobLocation}
              onChange={(e) => setJobLocation(e.target.value)}
              placeholder="Remote / Bengaluru / NYC"
              className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-2 text-sm text-slate-100 focus:border-indigo-500 focus:outline-none"
            />
          </div>
          <div>
            <label className="mb-1.5 block text-xs font-medium text-slate-300">
              Job Type
            </label>
            <select
              value={jobType}
              onChange={(e) => setJobType(e.target.value as JobType)}
              className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-slate-100 focus:border-indigo-500 focus:outline-none"
            >
              {JOB_TYPES.map((jt) => (
                <option key={jt} value={jt}>
                  {jt}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="mb-1.5 block text-xs font-medium text-slate-300">
              Salary / Compensation
            </label>
            <input
              type="text"
              value={salary}
              onChange={(e) => setSalary(e.target.value)}
              placeholder="e.g., $150k - $180k / 28 LPA"
              className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-2 text-sm text-slate-100 focus:border-indigo-500 focus:outline-none"
            />
          </div>
        </div>

        <div>
          <label className="mb-1.5 block text-xs font-medium text-slate-300">
            Job Posting URL
          </label>
          <input
            type="url"
            value={jobPostingUrl}
            onChange={(e) => setJobPostingUrl(e.target.value)}
            placeholder="https://careers.company.com/jobs/12345"
            className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-2 text-sm text-slate-100 focus:border-indigo-500 focus:outline-none"
          />
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <label className="mb-1.5 block text-xs font-medium text-slate-300">
              Associated Resume Version
            </label>
            <select
              value={resumeId}
              onChange={(e) => setResumeId(e.target.value)}
              className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-slate-100 focus:border-indigo-500 focus:outline-none"
            >
              <option value="">No resume attached</option>
              {resumes.map((r) => (
                <option key={r._id} value={r._id}>
                  {r.title} ({r.versionLabel} • v{r.versionNumber})
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="mb-1.5 block text-xs font-medium text-slate-300">
              Saved Job Description (optional)
            </label>
            <select
              value={jobDescriptionId}
              onChange={(e) => handleSelectSavedJd(e.target.value)}
              className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-slate-100 focus:border-indigo-500 focus:outline-none"
            >
              <option value="">None (enter JD below)</option>
              {jobDescriptions.map((jd) => (
                <option key={jd._id} value={jd._id}>
                  {jd.companyName} — {jd.title}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div>
          <label className="mb-1.5 block text-xs font-medium text-slate-300">
            Job Description
          </label>
          <textarea
            rows={4}
            value={jobDescription}
            onChange={(e) => setJobDescription(e.target.value)}
            placeholder="Paste role responsibilities, qualifications, or tech stack..."
            className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-2.5 text-sm text-slate-100 placeholder-slate-500 focus:border-indigo-500 focus:outline-none"
          />
        </div>

        <div>
          <label className="mb-1.5 block text-xs font-medium text-slate-300">
            Notes
          </label>
          <textarea
            rows={3}
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="Referral details, recruiter contact, interview feedback..."
            className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-2.5 text-sm text-slate-100 placeholder-slate-500 focus:border-indigo-500 focus:outline-none"
          />
        </div>

        <div className="flex justify-end gap-3 pt-2">
          <Button type="button" variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" isLoading={saving}>
            {initialApplication ? 'Save Changes' : 'Create Application'}
          </Button>
        </div>
      </form>
    </Modal>
  );
}
