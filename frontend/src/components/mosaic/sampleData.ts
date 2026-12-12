export const NOTIFICATION = {
  title: 'Change approved',
  detail: 'Ananya Iyer moved to Interview',
  time: '2:34 PM',
};

export const DATA_IN = {
  heading: ['Bring your', 'data in.'],
  sub: 'CSV, PDF, DOCX and Markdown',
  chips: [
    [{ name: 'candidates', ext: '.csv' }],
    [
      { name: 'leave_policy', ext: '.pdf' },
      { name: 'offer_terms', ext: '.docx' },
    ],
    [
      { name: 'handbook', ext: '.md' },
      { name: 'export', ext: '.json' },
    ],
  ],
  floating: { name: 'messy', ext: '.csv' },
};

export const CLEAN_ROWS = [
  {
    raw: ['  rAHUL sharma ', '98765 43210', '2 months', 'python;django', 'rahul@@gmail', '12 LPA'],
    clean: ['Rahul Sharma', '30 days', 'python, django'],
    fixed: [{ column: 1, was: '98765 43210' }, { column: 2, was: '2 months' }],
  },
];

export const CLEANED_TABLE = [
  { name: 'Rahul Sharma', notice: '30 days', skills: 'python, django' },
  { name: 'Meera Nair', notice: '15 days', skills: 'react, typescript' },
  { name: 'Imran Qureshi', notice: '60 days', skills: 'sql, tableau' },
];

export const PIPELINE = [
  { stage: 'applied', label: 'APPLIED', count: 14, height: 235 },
  { stage: 'screening', label: 'SCREENING', count: 11, height: 190 },
  { stage: 'interview', label: 'INTERVIEW', count: 9, height: 265 },
  { stage: 'offer', label: 'OFFER', count: 3, height: 90 },
  { stage: 'hired', label: 'HIRED', count: 2, height: 62 },
  { stage: 'rejected', label: 'REJECTED', count: 1, height: 38 },
];

export const SEARCH_EXAMPLES = [
  'Who can join within 30 days?',
  'What is the offer validity?',
  'Move Ananya Iyer to Offer',
];
