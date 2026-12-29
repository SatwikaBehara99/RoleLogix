import React, { useEffect, useState } from 'react';
import { Sparkles } from 'lucide-react';
import { apiRequest } from '../../lib/api';
import { useToast } from '../../context/ToastContext';
import type { JobDescription } from '../../types';
import { Button } from '../ui/Button';
import { Modal } from '../ui/Modal';

export function JdModal({
  isOpen,
  onClose,
  initialJd,
  onSaved,
}: {
  isOpen: boolean;
  onClose: () => void;
  initialJd: JobDescription | null;
  onSaved: (jd: JobDescription) => void;
}) {
  const { showToast } = useToast();
  const [title, setTitle] = useState('');
  const [companyName, setCompanyName] = useState('');
  const [location, setLocation] = useState('');
  const [jobType, setJobType] = useState('Full-time');
  const [sourceUrl, setSourceUrl] = useState('');
  const [rawText, setRawText] = useState('');
  const [skillsText, setSkillsText] = useState('');
  const [notes, setNotes] = useState('');
  const [saving, setSaving] = useState(false);
  const [extracting, setExtracting] = useState(false);

  useEffect(() => {
    if (initialJd) {
      setTitle(initialJd.title);
      setCompanyName(initialJd.companyName);
      setLocation(initialJd.location || '');
      setJobType(initialJd.jobType || 'Full-time');
      setSourceUrl(initialJd.sourceUrl || '');
      setRawText(initialJd.rawText);
      setSkillsText((initialJd.extractedSkills || []).join(', '));
      setNotes(initialJd.notes || '');
    } else {
      setTitle('');
      setCompanyName('');
      setLocation('');
      setJobType('Full-time');
      setSourceUrl('');
      setRawText('');
      setSkillsText('');
      setNotes('');
    }
  }, [initialJd, isOpen]);

  const handleExtractPreview = async () => {
    if (rawText.trim().length < 10) {
      showToast('Paste a job description first (at least 10 characters).', {
        variant: 'warning',
      });
      return;
    }

    setExtracting(true);
    try {
      const res = await apiRequest<{ skills: string[]; modelUsed: string }>(
        '/job-descriptions/extract-preview',
        {
          method: 'POST',
          body: JSON.stringify({ rawText }),
        }
      );
      setSkillsText(res.skills.join(', '));
      showToast(`Extracted ${res.skills.length} skills`, {
        description: `Model: ${res.modelUsed}`,
        variant: 'success',
      });
    } catch (err) {
      showToast('Skill extraction unavailable', {
        description:
          err instanceof Error ? err.message : 'Failed to extract skills.',
        variant: 'error',
      });
    } finally {
      setExtracting(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    const extractedSkills = skillsText
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);

    try {
      const payload = {
        title: title.trim(),
        companyName: companyName.trim(),
        location: location.trim(),
        jobType: jobType.trim(),
        sourceUrl: sourceUrl.trim(),
        rawText: rawText.trim(),
        extractedSkills,
        notes: notes.trim(),
      };

      const res = initialJd
        ? await apiRequest<{ jobDescription: JobDescription }>(
            `/job-descriptions/${initialJd._id}`,
            { method: 'PATCH', body: JSON.stringify(payload) }
          )
        : await apiRequest<{ jobDescription: JobDescription }>(
            '/job-descriptions',
            { method: 'POST', body: JSON.stringify(payload) }
          );

      showToast(initialJd ? 'Job description updated' : 'Job description saved', {
        variant: 'success',
      });
      onSaved(res.jobDescription);
      onClose();
    } catch (err) {
      showToast('Failed to save job description', {
        description: err instanceof Error ? err.message : 'Unknown error',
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
      title={initialJd ? 'Edit Job Description' : 'Save Job Description'}
      subtitle="Store full job descriptions and link them directly to applications."
      maxWidthClass="max-w-2xl"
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
              placeholder="e.g., Stripe"
              className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-2 text-sm text-slate-100 focus:border-indigo-500 focus:outline-none"
            />
          </div>
          <div>
            <label className="mb-1.5 block text-xs font-medium text-slate-300">
              Job Title *
            </label>
            <input
              type="text"
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g., Senior Full-Stack Engineer"
              className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-2 text-sm text-slate-100 focus:border-indigo-500 focus:outline-none"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          <div>
            <label className="mb-1.5 block text-xs font-medium text-slate-300">
              Location
            </label>
            <input
              type="text"
              value={location}
              onChange={(e) => setLocation(e.target.value)}
              placeholder="Remote / Bengaluru"
              className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-2 text-sm text-slate-100 focus:border-indigo-500 focus:outline-none"
            />
          </div>
          <div>
            <label className="mb-1.5 block text-xs font-medium text-slate-300">
              Job Type
            </label>
            <input
              type="text"
              value={jobType}
              onChange={(e) => setJobType(e.target.value)}
              placeholder="Full-time"
              className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-2 text-sm text-slate-100 focus:border-indigo-500 focus:outline-none"
            />
          </div>
          <div>
            <label className="mb-1.5 block text-xs font-medium text-slate-300">
              Posting URL
            </label>
            <input
              type="url"
              value={sourceUrl}
              onChange={(e) => setSourceUrl(e.target.value)}
              placeholder="https://..."
              className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-2 text-sm text-slate-100 focus:border-indigo-500 focus:outline-none"
            />
          </div>
        </div>

        <div>
          <div className="mb-1.5 flex items-center justify-between">
            <label className="block text-xs font-medium text-slate-300">
              Full Job Description *
            </label>
            <Button
              type="button"
              size="sm"
              variant="secondary"
              isLoading={extracting}
              leftIcon={<Sparkles className="h-3.5 w-3.5 text-indigo-400" />}
              onClick={() => void handleExtractPreview()}
            >
              Extract Skills with AI
            </Button>
          </div>
          <textarea
            rows={7}
            required
            value={rawText}
            onChange={(e) => setRawText(e.target.value)}
            placeholder="Paste the complete job description here..."
            className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-2.5 text-sm text-slate-100 placeholder-slate-500 focus:border-indigo-500 focus:outline-none"
          />
        </div>

        <div>
          <label className="mb-1.5 block text-xs font-medium text-slate-300">
            Required Skills (comma-separated)
          </label>
          <input
            type="text"
            value={skillsText}
            onChange={(e) => setSkillsText(e.target.value)}
            placeholder="TypeScript, React, Node.js, MongoDB, AWS"
            className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-2 text-sm text-slate-100 focus:border-indigo-500 focus:outline-none"
          />
        </div>

        <div>
          <label className="mb-1.5 block text-xs font-medium text-slate-300">
            Notes
          </label>
          <textarea
            rows={2}
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="Team context, recruiter notes, compensation bands..."
            className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-2 text-sm text-slate-100 focus:border-indigo-500 focus:outline-none"
          />
        </div>

        <div className="flex justify-end gap-3 pt-2">
          <Button type="button" variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" isLoading={saving}>
            {initialJd ? 'Save Changes' : 'Save Job Description'}
          </Button>
        </div>
      </form>
    </Modal>
  );
}
