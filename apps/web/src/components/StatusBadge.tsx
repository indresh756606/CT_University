interface StatusBadgeProps {
  status: string;
  label?: string;
}

const STYLES: Record<string, { bg: string; text: string; dot?: string; label: string }> = {
  PUBLISHED: { bg: 'bg-success-container', text: 'text-on-success-container', dot: 'bg-success', label: 'Published' },
  COMPLETED: { bg: 'bg-success-container', text: 'text-on-success-container', dot: 'bg-success', label: 'Completed' },
  SUCCEEDED: { bg: 'bg-success-container', text: 'text-on-success-container', dot: 'bg-success', label: 'Succeeded' },
  APPROVED: { bg: 'bg-success-container', text: 'text-on-success-container', dot: 'bg-success', label: 'Approved' },
  ELIGIBLE: { bg: 'bg-success-container', text: 'text-on-success-container', dot: 'bg-success', label: 'Eligible' },
  OVERRIDDEN: { bg: 'bg-info-container', text: 'text-on-info-container', dot: 'bg-info', label: 'Overridden' },
  MATCHED: { bg: 'bg-success-container', text: 'text-on-success-container', dot: 'bg-success', label: 'Matched' },

  UNDER_REVIEW: { bg: 'bg-warning-container', text: 'text-on-warning-container', dot: 'bg-warning', label: 'Under Review' },
  VALIDATION_REQUIRED: { bg: 'bg-warning-container', text: 'text-on-warning-container', dot: 'bg-warning', label: 'Validation Required' },
  PARTIALLY_COMPLETED: { bg: 'bg-warning-container', text: 'text-on-warning-container', dot: 'bg-warning', label: 'Partial' },
  FLAGGED: { bg: 'bg-warning-container', text: 'text-on-warning-container', dot: 'bg-warning', label: 'Flagged' },
  PENDING_REVIEW: { bg: 'bg-warning-container', text: 'text-on-warning-container', dot: 'bg-warning', label: 'Pending Review' },
  PENDING: { bg: 'bg-warning-container', text: 'text-on-warning-container', dot: 'bg-warning', label: 'Pending' },
  WARNING: { bg: 'bg-warning-container', text: 'text-on-warning-container', dot: 'bg-warning', label: 'Warning' },
  UNMATCHED: { bg: 'bg-warning-container', text: 'text-on-warning-container', dot: 'bg-warning', label: 'Unmatched' },

  DATA_IMPORTED: { bg: 'bg-info-container', text: 'text-on-info-container', dot: 'bg-info', label: 'Data Imported' },
  APPROVED_FOR_GENERATION: { bg: 'bg-info-container', text: 'text-on-info-container', dot: 'bg-info', label: 'Approved for Gen' },
  APPROVED_FOR_PUBLICATION: { bg: 'bg-info-container', text: 'text-on-info-container', dot: 'bg-info', label: 'Approved to Publish' },
  PROCESSING: { bg: 'bg-info-container', text: 'text-on-info-container', dot: 'bg-info', label: 'Processing' },
  QUEUED: { bg: 'bg-info-container', text: 'text-on-info-container', dot: 'bg-info', label: 'Queued' },
  PREVIEWED: { bg: 'bg-info-container', text: 'text-on-info-container', dot: 'bg-info', label: 'Dry-Run Complete' },
  COMMITTED: { bg: 'bg-success-container', text: 'text-on-success-container', dot: 'bg-success', label: 'Committed' },

  QUARANTINED: { bg: 'bg-light-error-container', text: 'text-light-on-error-container', label: 'Quarantined' },
  REVOKED: { bg: 'bg-light-error-container', text: 'text-light-on-error-container', dot: 'bg-light-error', label: 'Revoked' },
  SUSPENDED: { bg: 'bg-light-error-container', text: 'text-light-on-error-container', dot: 'bg-light-error', label: 'Suspended' },
  FAILED: { bg: 'bg-light-error-container', text: 'text-light-on-error-container', dot: 'bg-light-error', label: 'Failed' },
  BLOCKED: { bg: 'bg-light-error-container', text: 'text-light-on-error-container', dot: 'bg-light-error', label: 'Blocked' },
  INELIGIBLE: { bg: 'bg-light-error-container', text: 'text-light-on-error-container', dot: 'bg-light-error', label: 'Ineligible' },
  REJECTED: { bg: 'bg-light-error-container', text: 'text-light-on-error-container', dot: 'bg-light-error', label: 'Rejected' },
  INVALID: { bg: 'bg-light-error-container', text: 'text-light-on-error-container', label: 'Invalid' },

  DRAFT: { bg: 'bg-light-surface-container-high', text: 'text-light-on-surface-variant', label: 'Draft' },
  SUPERSEDED: { bg: 'bg-light-surface-container-high', text: 'text-light-on-surface-variant', label: 'Superseded' },
  MISSING: { bg: 'bg-light-surface-container-high', text: 'text-light-on-surface-variant', label: 'Missing' },
  CANCELLED: { bg: 'bg-light-surface-container-high', text: 'text-light-on-surface-variant', label: 'Cancelled' },
};

export function StatusBadge({ status, label }: StatusBadgeProps) {
  const s = STYLES[status] ?? {
    bg: 'bg-light-surface-container-high',
    text: 'text-light-on-surface-variant',
    label: status,
  };
  return (
    <span className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full font-label text-label-sm ${s.bg} ${s.text}`}>
      {s.dot && <span className={`w-1.5 h-1.5 rounded-full ${s.dot}`} aria-hidden="true" />}
      {label ?? s.label}
    </span>
  );
}
