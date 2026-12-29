import type { ApplicationStatus, ReminderPriority } from '../types';

export const STATUS_COLORS: Record<
  ApplicationStatus,
  { bg: string; text: string; border: string; hex: string }
> = {
  Wishlist: {
    bg: 'bg-slate-800/80',
    text: 'text-slate-300',
    border: 'border-slate-700',
    hex: '#94a3b8',
  },
  Applied: {
    bg: 'bg-sky-500/15',
    text: 'text-sky-300',
    border: 'border-sky-500/30',
    hex: '#38bdf8',
  },
  Viewed: {
    bg: 'bg-cyan-500/15',
    text: 'text-cyan-300',
    border: 'border-cyan-500/30',
    hex: '#22d3ee',
  },
  'Recruiter Contacted': {
    bg: 'bg-indigo-500/15',
    text: 'text-indigo-300',
    border: 'border-indigo-500/30',
    hex: '#818cf8',
  },
  Shortlisted: {
    bg: 'bg-violet-500/15',
    text: 'text-violet-300',
    border: 'border-violet-500/30',
    hex: '#a78bfa',
  },
  Assessment: {
    bg: 'bg-amber-500/15',
    text: 'text-amber-300',
    border: 'border-amber-500/30',
    hex: '#fbbf24',
  },
  'Interview Scheduled': {
    bg: 'bg-purple-500/15',
    text: 'text-purple-300',
    border: 'border-purple-500/30',
    hex: '#c084fc',
  },
  'Interview Completed': {
    bg: 'bg-fuchsia-500/15',
    text: 'text-fuchsia-300',
    border: 'border-fuchsia-500/30',
    hex: '#e879f9',
  },
  'Offer Received': {
    bg: 'bg-emerald-500/15',
    text: 'text-emerald-300',
    border: 'border-emerald-500/30',
    hex: '#34d399',
  },
  Rejected: {
    bg: 'bg-rose-500/15',
    text: 'text-rose-300',
    border: 'border-rose-500/30',
    hex: '#fb7185',
  },
  Withdrawn: {
    bg: 'bg-zinc-700/40',
    text: 'text-zinc-300',
    border: 'border-zinc-600/50',
    hex: '#a1a1aa',
  },
  'No Response': {
    bg: 'bg-orange-500/15',
    text: 'text-orange-300',
    border: 'border-orange-500/30',
    hex: '#fb923c',
  },
};

export const PRIORITY_COLORS: Record<
  ReminderPriority,
  { bg: string; text: string; border: string }
> = {
  Low: {
    bg: 'bg-slate-800',
    text: 'text-slate-300',
    border: 'border-slate-700',
  },
  Medium: {
    bg: 'bg-amber-500/15',
    text: 'text-amber-300',
    border: 'border-amber-500/30',
  },
  High: {
    bg: 'bg-rose-500/15',
    text: 'text-rose-300',
    border: 'border-rose-500/30',
  },
};

export const AI_SAMPLE_PROMPTS = [
  'How many jobs have I applied for?',
  'How many interviews do I have?',
  'Which companies contacted me?',
  'Which resume did I upload for Google?',
  'Which applications have no response?',
  'Show my weekly application statistics.',
];
