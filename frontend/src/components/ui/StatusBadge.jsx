import {
  Clock,
  CheckCircle2,
  AlertCircle,
  XCircle,
  EyeOff,
  Package,
  Archive,
  ShieldCheck,
} from 'lucide-react';

const STATUS_MAP = {
  // Report statuses
  under_review: { label: 'Under Review', icon: Clock, tone: 'bg-[var(--color-sage)] text-[var(--color-charcoal)]' },
  published: { label: 'Published', icon: CheckCircle2, tone: 'bg-[var(--color-sage)] text-[var(--color-forest)]' },
  changes_requested: { label: 'Changes Requested', icon: AlertCircle, tone: 'bg-[#F5EEDB] text-[var(--color-ochre)]' },
  rejected: { label: 'Rejected', icon: XCircle, tone: 'bg-[#F9E6E6] text-[var(--color-danger)]' },
  hidden: { label: 'Hidden', icon: EyeOff, tone: 'bg-[var(--color-stone)] text-[var(--color-muted)]' },
  expired: { label: 'Expired', icon: Clock, tone: 'bg-[var(--color-stone)] text-[var(--color-muted)]' },
  returned: { label: 'Returned', icon: ShieldCheck, tone: 'bg-[var(--color-forest)] text-[var(--color-paper)]' },
  resolved: { label: 'Resolved', icon: CheckCircle2, tone: 'bg-[var(--color-forest)] text-[var(--color-paper)]' },
  // Custody statuses
  awaiting_deposit: { label: 'Awaiting Office Deposit', icon: Clock, tone: 'bg-[#F5EEDB] text-[var(--color-ochre)]' },
  stored: { label: 'Stored at Office', icon: Package, tone: 'bg-[var(--color-sage)] text-[var(--color-forest)]' },
  handed_over: { label: 'Handed Over', icon: ShieldCheck, tone: 'bg-[var(--color-forest)] text-[var(--color-paper)]' },
  // Claim statuses
  submitted: { label: 'Submitted', icon: Clock, tone: 'bg-[var(--color-sage)] text-[var(--color-charcoal)]' },
  approved: { label: 'Approved', icon: CheckCircle2, tone: 'bg-[var(--color-sage)] text-[var(--color-forest)]' },
  withdrawn: { label: 'Withdrawn', icon: Archive, tone: 'bg-[var(--color-stone)] text-[var(--color-muted)]' },
  completed: { label: 'Completed', icon: ShieldCheck, tone: 'bg-[var(--color-forest)] text-[var(--color-paper)]' },
  closed: { label: 'Closed', icon: Archive, tone: 'bg-[var(--color-stone)] text-[var(--color-muted)]' },
  // Kind badges
  lost: { label: 'Lost', icon: AlertCircle, tone: 'bg-[#F6EAE5] text-[var(--color-clay)]' },
  found: { label: 'Found', icon: Package, tone: 'bg-[#F5EEDB] text-[var(--color-ochre)]' },
};

export function StatusBadge({ status }) {
  const cfg = STATUS_MAP[status] || {
    label: status || 'Unknown',
    icon: AlertCircle,
    tone: 'bg-[var(--color-stone)] text-[var(--color-charcoal)]',
  };
  const Icon = cfg.icon;

  return (
    <span className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-medium ${cfg.tone}`}>
      <Icon className="h-3.5 w-3.5" aria-hidden="true" />
      <span>{cfg.label}</span>
    </span>
  );
}
