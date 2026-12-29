import React, { useState } from 'react';
import { UploadCloud } from 'lucide-react';
import { apiRequest } from '../../lib/api';
import { useToast } from '../../context/ToastContext';
import type { Resume } from '../../types';
import { Button } from '../ui/Button';
import { Modal } from '../ui/Modal';

export function ResumeUploadModal({
  isOpen,
  onClose,
  onUploaded,
  defaultTitle = '',
}: {
  isOpen: boolean;
  onClose: () => void;
  onUploaded: (resume: Resume) => void;
  defaultTitle?: string;
}) {
  const { showToast } = useToast();
  const [title, setTitle] = useState(defaultTitle);
  const [versionLabel, setVersionLabel] = useState('');
  const [notes, setNotes] = useState('');
  const [file, setFile] = useState<File | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!file) {
      showToast('Please select a PDF file.', { variant: 'error' });
      return;
    }
    if (!title.trim()) {
      showToast('Resume title is required.', { variant: 'error' });
      return;
    }

    setSubmitting(true);
    try {
      const formData = new FormData();
      formData.append('title', title.trim());
      if (versionLabel.trim()) formData.append('versionLabel', versionLabel.trim());
      if (notes.trim()) formData.append('notes', notes.trim());
      formData.append('file', file);

      const res = await apiRequest<{ resume: Resume }>('/resumes', {
        method: 'POST',
        body: formData,
      });

      showToast('Resume version uploaded', {
        description: `${res.resume.title} (${res.resume.versionLabel}) stored safely.`,
        variant: 'success',
      });
      setTitle('');
      setVersionLabel('');
      setNotes('');
      setFile(null);
      onUploaded(res.resume);
      onClose();
    } catch (err) {
      showToast('Upload failed', {
        description:
          err instanceof Error ? err.message : 'Could not upload PDF resume.',
        variant: 'error',
      });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title="Upload New Resume Version"
      subtitle="Uploading with an existing title automatically creates a new immutable version (v1, v2, ...)."
      maxWidthClass="max-w-lg"
    >
      <form onSubmit={(e) => void handleSubmit(e)} className="space-y-4">
        <div>
          <label className="mb-1.5 block text-xs font-medium text-slate-300">
            Resume Title *
          </label>
          <input
            type="text"
            required
            placeholder="e.g., Full-Stack Engineer Resume"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-2.5 text-sm text-slate-100 placeholder-slate-500 focus:border-indigo-500 focus:outline-none"
          />
        </div>

        <div>
          <label className="mb-1.5 block text-xs font-medium text-slate-300">
            Version Label (optional)
          </label>
          <input
            type="text"
            placeholder="e.g., v2 - Backend & Cloud Focus (auto-numbered if blank)"
            value={versionLabel}
            onChange={(e) => setVersionLabel(e.target.value)}
            className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-2.5 text-sm text-slate-100 placeholder-slate-500 focus:border-indigo-500 focus:outline-none"
          />
        </div>

        <div>
          <label className="mb-1.5 block text-xs font-medium text-slate-300">
            PDF File (Max 5 MB) *
          </label>
          <label className="flex cursor-pointer flex-col items-center justify-center rounded-xl border border-dashed border-slate-700 bg-slate-950/70 px-4 py-6 text-center transition-colors hover:border-indigo-500/70">
            <UploadCloud className="mb-2 h-7 w-7 text-indigo-400" />
            <span className="text-sm font-medium text-slate-200">
              {file ? file.name : 'Click to choose a PDF file'}
            </span>
            <span className="mt-1 text-xs text-slate-500">
              {file
                ? `${(file.size / 1024).toFixed(1)} KB`
                : 'Strict PDF validation enforced'}
            </span>
            <input
              type="file"
              accept=".pdf,application/pdf"
              className="hidden"
              onChange={(e) => setFile(e.target.files?.[0] || null)}
            />
          </label>
        </div>

        <div>
          <label className="mb-1.5 block text-xs font-medium text-slate-300">
            Version Notes
          </label>
          <textarea
            rows={3}
            placeholder="What changed in this version?"
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-2.5 text-sm text-slate-100 placeholder-slate-500 focus:border-indigo-500 focus:outline-none"
          />
        </div>

        <div className="flex justify-end gap-3 pt-2">
          <Button type="button" variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" isLoading={submitting}>
            Upload PDF
          </Button>
        </div>
      </form>
    </Modal>
  );
}
