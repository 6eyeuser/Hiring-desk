import type { ActivityEntry, Candidate, RecentImport, Stage } from '../../api/types';

export type MosaicVariant = 'marketing' | 'live';

export interface MosaicLiveData {
  stages: Record<Stage, number>;
  total: number;
  activity: ActivityEntry | null;
  activities?: ActivityEntry[];
  imports: RecentImport[];
  candidates: Candidate[];
}

export interface MosaicQueryState {
  loading?: boolean;
  error?: string | null;
  onRetry?: () => void;
}

export interface MosaicProps extends MosaicQueryState {
  variant: MosaicVariant;
  data?: MosaicLiveData;
  canWrite?: boolean;
  onOpenImport?: (id: number) => void;
  onNewImport?: () => void;
  onOpenCandidate?: (id: number) => void;
  onAsk?: (question: string) => void;
}
