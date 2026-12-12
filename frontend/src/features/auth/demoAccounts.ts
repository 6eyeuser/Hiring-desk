export type Role = 'admin' | 'recruiter' | 'viewer';

/** Emails must match backend/apps/assistant/management/commands/seed_demo.py. */
export const DEMO_ACCOUNTS: Record<Role, { email: string }> = {
  admin: { email: 'admin@hiringdesk.dev' },
  recruiter: { email: 'recruiter@hiringdesk.dev' },
  viewer: { email: 'viewer@hiringdesk.dev' },
};

export const ROLES: { key: Role; label: string; index: string; caption: string }[] = [
  { key: 'admin', label: 'Admin', index: '01', caption: 'Full access: users, audit log, documents, deletes.' },
  { key: 'recruiter', label: 'Recruiter', index: '02', caption: 'Manage jobs, candidates, imports, and ask the assistant.' },
  { key: 'viewer', label: 'Viewer', index: '03', caption: 'Read-only. The assistant cannot propose changes for you.' },
];

/** The password is never written in source; it comes from the build environment. */
export const DEMO_PASSWORD: string = import.meta.env.VITE_DEMO_PASSWORD ?? '';
export const SHOW_DEMO: boolean = import.meta.env.VITE_SHOW_DEMO_LOGINS === 'true';
