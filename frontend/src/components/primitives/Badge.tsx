interface BadgeProps {
  value: string;
  label?: string;
}

const STAGE_LABELS: Record<string, string> = {
  applied: 'Applied',
  screening: 'Screening',
  interview: 'Interview',
  offer: 'Offer',
  hired: 'Hired',
  rejected: 'Rejected',
  draft: 'Draft',
  open: 'Open',
  on_hold: 'On hold',
  closed: 'Closed',
};

export function Badge({ value, label }: BadgeProps) {
  const known = ['applied', 'screening', 'interview', 'offer', 'hired', 'rejected'];
  const cls = known.includes(value) ? `badge--${value}` : 'badge--neutral';
  return (
    <span className={`badge ${cls}`}>
      <span className="badge__dot" aria-hidden />
      {label ?? STAGE_LABELS[value] ?? value}
    </span>
  );
}
