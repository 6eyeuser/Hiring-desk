export type Role = 'admin' | 'recruiter' | 'viewer';

export type Stage = 'applied' | 'screening' | 'interview' | 'offer' | 'hired' | 'rejected';

export type JobStatus = 'draft' | 'open' | 'on_hold' | 'closed';

export interface User {
  id: number;
  email: string;
  full_name: string;
  role: Role;
  permissions: Record<string, boolean>;
}

export interface Job {
  id: number;
  title: string;
  department: string;
  location: string;
  employment_type: string;
  description: string;
  required_skills: string[];
  openings: number;
  status: JobStatus;
  owner: number | null;
  owner_name: string;
  candidate_count: number;
  created_at: string;
  updated_at: string;
}

export interface Candidate {
  id: number;
  full_name: string;
  email: string;
  phone: string;
  location: string;
  job: number | null;
  job_title: string;
  stage: Stage;
  stage_display: string;
  skills: string[];
  experience_years: string | null;
  notice_period_days: number | null;
  expected_salary: number | null;
  source: string;
  notes: string;
  created_at: string;
  updated_at: string;
}

export interface StageEvent {
  id: number;
  candidate: number;
  from_stage: string;
  to_stage: string;
  changed_by: number | null;
  changed_by_name: string;
  via: 'manual' | 'assistant' | 'import';
  created_at: string;
}

export interface AuditEntry {
  id: number;
  actor: number | null;
  actor_name: string;
  action: string;
  entity_type: string;
  entity_id: number;
  before: Record<string, unknown> | null;
  after: Record<string, unknown> | null;
  via: string;
  created_at: string;
}

export interface Paginated<T> {
  count: number;
  next: string | null;
  previous: string | null;
  results: T[];
}

export interface ActivityEntry {
  id: number;
  summary: string;
  actor_name: string;
  entity_type: string;
  entity_id: number;
  via: string;
  created_at: string;
}

export interface RecentImport {
  id: number;
  filename: string;
  status: ImportBatch['status'];
  created_at: string;
}

export interface PipelineCandidate {
  id: number;
  full_name: string;
  job_title: string;
  skills: string[];
  notice_period_days: number | null;
  updated_at: string;
}

export interface PipelineStage {
  key: Stage;
  label: string;
  count: number;
  candidates: PipelineCandidate[];
  has_more: boolean;
}

export interface PipelineResponse {
  stages: PipelineStage[];
}

export interface DashboardSummary {
  total_candidates: number;
  open_jobs: number;
  stage_counts: Record<Stage, number>;
  joinable_buckets: { immediate: number; within_15: number; within_30: number };
  joinable_total: number;
  stale_count: number;
  recent_activity: ActivityEntry[];
  recent_imports: RecentImport[];
}

export interface ImportIssue {
  field: string;
  problem: string;
  fix: string;
}

export interface ImportRow {
  id: number;
  row_number: number;
  raw: Record<string, string>;
  raw_canonical: Record<string, string>;
  cleaned: Record<string, unknown> | null;
  issues: ImportIssue[];
  outcome: 'clean' | 'fixed' | 'rejected' | 'duplicate';
}

export interface ImportBatch {
  id: number;
  filename: string;
  status: 'uploaded' | 'previewed' | 'committed' | 'discarded';
  total_rows: number;
  clean_rows: number;
  fixed_rows: number;
  rejected_rows: number;
  duplicate_rows: number;
  uploaded_by?: number;
  uploaded_by_name?: string;
  created_at: string;
}

export interface DocumentRecord {
  id: number;
  title: string;
  file: string;
  kind: string;
  uploaded_by: number;
  uploaded_by_name: string;
  page_count: number | null;
  status: 'processing' | 'ready' | 'failed';
  error_message: string;
  chunk_count: number;
  created_at: string;
}

export interface Chunk {
  id: number;
  ordinal: number;
  page: number | null;
  heading: string;
  text: string;
  token_count: number;
}

export interface Citation {
  source_id: string;
  type: 'candidate' | 'job' | 'document' | 'pipeline';
  label: string;
  route: string;
  quote?: string;
  chunk_ordinal?: number;
  document_id?: number;
}

export interface PendingAction {
  id: number;
  kind: string;
  target_type: string;
  target_id: number;
  target_label: string;
  payload: Record<string, unknown>;
  summary: string;
  status: 'pending' | 'approved' | 'rejected' | 'expired' | 'failed';
  expires_at: string;
  decided_at: string | null;
  result: Record<string, unknown> | null;
  before: unknown;
  after: unknown;
}

export interface ToolTraceEntry {
  name: string;
  arguments: Record<string, unknown>;
  result: Record<string, unknown>;
}

export interface Message {
  id: number;
  role: 'user' | 'assistant' | 'tool';
  content: string;
  citations: Citation[];
  tool_trace: ToolTraceEntry[];
  pending_actions: PendingAction[];
  known: boolean;
  missing_info: string;
  created_at: string;
}

export interface Conversation {
  id: number;
  title: string;
  message_count?: number;
  created_at: string;
  messages?: Message[];
}

export interface NewMessageResponse {
  user_message: Message;
  assistant_message: Message;
}
