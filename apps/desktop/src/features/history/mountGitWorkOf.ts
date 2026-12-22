import type { HistoryRun } from '../../store/slices/history/types';
import { pendingSecondsOf } from '../actions/pendingSecondsOf';
import type { RebaseJob } from './rebaseJob';

type Params = {
  readonly job: RebaseJob;
  readonly run: HistoryRun;
  readonly now: number;
};

export type MountGitWork = {
  readonly word: string;
  readonly step: string | null;
  readonly seconds: number | null;
  readonly detail: string | null;
  readonly label: string;
  readonly canStop: boolean;
};

const STOPPABLE_STATES: ReadonlySet<RebaseJob['state']> = new Set<RebaseJob['state']>([
  'merging',
  'auto-resolving',
  'fixing-push',
]);

export const mountGitWorkOf = ({ job, run, now }: Params): MountGitWork | null => {
  if (!job.isRunning) {
    return null;
  }
  const seconds = pendingSecondsOf({ startedAt: run.startedAt ?? null, now });
  const detail = [job.progress, seconds === null ? null : `${seconds}s`]
    .filter((part) => part !== null)
    .join(' · ');
  return {
    word: job.word,
    step: job.progress,
    seconds,
    detail: detail === '' ? null : detail,
    label: detail === '' ? job.word : `${job.word} ${detail}`,
    canStop: run.agentId !== null && STOPPABLE_STATES.has(job.state),
  };
};
