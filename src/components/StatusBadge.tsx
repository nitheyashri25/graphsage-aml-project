import React from 'react';

interface StatusBadgeProps {
  label: string;
  variant: 'error' | 'warning' | 'success' | 'info' | 'neutral';
}

const VARIANT_CLASSES: Record<StatusBadgeProps['variant'], string> = {
  error: 'bg-light-error-container text-light-on-error-container',
  warning: 'bg-warning-container text-on-warning-container',
  success: 'bg-success-container text-on-success-container',
  info: 'bg-info-container text-on-info-container',
  neutral: 'bg-light-surface-container-high text-light-on-surface-variant',
};

export const StatusBadge: React.FC<StatusBadgeProps> = ({ label, variant }) => {
  return (
    <span
      role="status"
      className={`inline-flex items-center gap-gutter-xs px-gutter-sm py-0.5 rounded-full whitespace-nowrap ${VARIANT_CLASSES[variant]}`}
    >
      <span className="font-label text-label-sm">{label}</span>
    </span>
  );
};

export function getBadgeVariantForLabel(label: string): StatusBadgeProps['variant'] {
  if (
    label === 'Suspicious' ||
    label === 'Alert Generated' ||
    label === 'Pending Review' ||
    label === 'Escalated'
  ) {
    return 'error';
  }
  if (
    label === 'Requires Investigation' ||
    label === 'Under Review' ||
    label === 'Flagged' ||
    label === 'Elevated'
  ) {
    return 'warning';
  }
  return 'success';
}
