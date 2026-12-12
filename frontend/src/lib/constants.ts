export const STAGES = [
  { value: 'applied', label: 'Applied' },
  { value: 'screening', label: 'Screening' },
  { value: 'interview', label: 'Interview' },
  { value: 'offer', label: 'Offer' },
  { value: 'hired', label: 'Hired' },
  { value: 'rejected', label: 'Rejected' },
] as const;

export const JOB_STATUSES = [
  { value: 'draft', label: 'Draft' },
  { value: 'open', label: 'Open' },
  { value: 'on_hold', label: 'On hold' },
  { value: 'closed', label: 'Closed' },
] as const;

export const EMPLOYMENT_TYPES = [
  { value: 'full_time', label: 'Full time' },
  { value: 'part_time', label: 'Part time' },
  { value: 'contract', label: 'Contract' },
  { value: 'internship', label: 'Internship' },
] as const;

export const DOCUMENT_KINDS = [
  { value: 'policy', label: 'Policy' },
  { value: 'jd', label: 'Job description' },
  { value: 'other', label: 'Other' },
] as const;

export const SUGGESTED_PROMPTS = [
  'Who can join within 30 days?',
  'How many candidates are in interview?',
  'What is our notice period buyout policy?',
  'Move Ananya Iyer to offer',
  "What is the CEO's favorite color?",
] as const;
