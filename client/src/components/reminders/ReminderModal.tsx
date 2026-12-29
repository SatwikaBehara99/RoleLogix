import React, { useState } from 'react';
import { apiRequest } from '../../lib/api';
import { formatDateInputValue } from '../../lib/format';
import { useToast } from '../../context/ToastContext';
import {
  REMINDER_PRIORITIES,
  type Application,
  type Reminder,
  type ReminderPriority,
} from '../../types';
import { Button } from '../ui/Button';
import { Modal } from '../ui/Modal';

export function ReminderModal({
  isOpen,
  onClose,
  applications,
  onCreated,
}: {
  isOpen: boolean;
  onClose: () => void;
  applications: Application[];
  onCreated: (reminder: Reminder) => void;
}) {
  const { showToast } = useToast();
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [dueDate, setDueDate] = useState(formatDateInputValue());
  const [priority, setPriority] = useState<ReminderPriority>('Medium');
  const [applicationId, setApplicationId] = useState('');
  const [saving, setSaving] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await apiRequest<{ reminder: Reminder }>('/reminders', {
        method: 'POST',
        body: JSON.stringify({
          title: title.trim(),
          description: description.trim(),
          dueDate,
          priority,
          applicationId: applicationId || null,
        }),
      });
      showToast('Reminder added', { variant: 'success' });
      setTitle('');
      setDescription('');
      setApplicationId('');
      onCreated(res.reminder);
      onClose();
    } catch (err) {
      showToast('Failed to add reminder', {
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
      title="New Follow-up Reminder"
      subtitle="Stay on top of recruiter follow-ups, assessments, and interviews."
      maxWidthClass="max-w-lg"
    >
      <form onSubmit={(e) => void handleSubmit(e)} className="space-y-4">
        <div>
          <label className="mb-1.5 block text-xs font-medium text-slate-300">
            Reminder Title *
          </label>
          <input
            type="text"
            required
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="e.g., Follow up with Google recruiter"
            className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-2.5 text-sm text-slate-100 focus:border-indigo-500 focus:outline-none"
          />
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <label className="mb-1.5 block text-xs font-medium text-slate-300">
              Due Date *
            </label>
            <input
              type="date"
              required
              value={dueDate}
              onChange={(e) => setDueDate(e.target.value)}
              className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-2.5 text-sm text-slate-100 focus:border-indigo-500 focus:outline-none"
            />
          </div>
          <div>
            <label className="mb-1.5 block text-xs font-medium text-slate-300">
              Priority
            </label>
            <select
              value={priority}
              onChange={(e) => setPriority(e.target.value as ReminderPriority)}
              className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-2.5 text-sm text-slate-100 focus:border-indigo-500 focus:outline-none"
            >
              {REMINDER_PRIORITIES.map((p) => (
                <option key={p} value={p}>
                  {p}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div>
          <label className="mb-1.5 block text-xs font-medium text-slate-300">
            Link to Application (optional)
          </label>
          <select
            value={applicationId}
            onChange={(e) => setApplicationId(e.target.value)}
            className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-2.5 text-sm text-slate-100 focus:border-indigo-500 focus:outline-none"
          >
            <option value="">None</option>
            {applications.map((app) => (
              <option key={app._id} value={app._id}>
                {app.companyName} — {app.jobRole}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label className="mb-1.5 block text-xs font-medium text-slate-300">
            Notes
          </label>
          <textarea
            rows={3}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Prep checklist, questions to ask..."
            className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-2.5 text-sm text-slate-100 focus:border-indigo-500 focus:outline-none"
          />
        </div>

        <div className="flex justify-end gap-3 pt-2">
          <Button type="button" variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" isLoading={saving}>
            Create Reminder
          </Button>
        </div>
      </form>
    </Modal>
  );
}
