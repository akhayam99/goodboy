import type { MountId, PrCheckRun, ProjectId, WorkspaceId } from '@goodboy/types';
import { actionsJobOf, type ActionsJob } from '../../suggestions/signals/actionsJobOf';
import { WATCH } from './hooks/useGithubPolling/WATCH';
import { rerunFailedJobs } from './rerunFailedJobs';
import { rerunNotes } from './rerunNotes';

export type CheckRerunPhase = 'idle' | 'asking' | 'asked';

type Entry = {
  readonly lastJobId: number;
  readonly phase: Exclude<CheckRerunPhase, 'idle'>;
  readonly at: number;
};

type AskParams = {
  readonly url: string;
  readonly checks: ReadonlyArray<Pick<PrCheckRun, 'detailsUrl'>>;
  readonly mountId: MountId;
  readonly cwd: string;
  readonly workspaceId: WorkspaceId;
  readonly projectId: ProjectId;
};

type UrlParams = {
  readonly url: string;
};

type MarkParams = {
  readonly key: string;
  readonly entry: Entry | null;
};

type JobsParams = Pick<AskParams, 'url' | 'checks'>;

type ListenParams = {
  readonly onChange: () => void;
};

const entries = new Map<string, Entry>();
const listeners = new Set<() => void>();

const tellRows = (): void => {
  for (const listener of listeners) {
    listener();
  }
};

const runKeyOf = ({ repository, runId }: ActionsJob): string => `${repository}/${runId}`;

const mark = ({ key, entry }: MarkParams): void => {
  if (entry === null) {
    entries.delete(key);
  }
  if (entry !== null) {
    entries.set(key, entry);
  }
  tellRows();
};

const rerunPhaseOf = ({ url }: UrlParams): CheckRerunPhase => {
  const job = actionsJobOf({ detailsUrl: url });
  const entry = job === null ? undefined : entries.get(runKeyOf(job));
  if (job === null || entry === undefined || Number(job.jobId) > entry.lastJobId) {
    return 'idle';
  }
  return entry.phase === 'asked' && Date.now() - entry.at >= WATCH.rerunGraceMs
    ? 'idle'
    : entry.phase;
};

const lastJobIdOf = ({ url, checks }: JobsParams): number => {
  const own = actionsJobOf({ detailsUrl: url });
  const ids = [url, ...checks.map((check) => check.detailsUrl)].flatMap((detailsUrl) => {
    const job = actionsJobOf({ detailsUrl });
    return job !== null && own !== null && runKeyOf(job) === runKeyOf(own)
      ? [Number(job.jobId)]
      : [];
  });
  return Math.max(...ids);
};

export const checkReruns = {
  ask: async ({ url, checks, mountId, ...place }: AskParams): Promise<void> => {
    const job = actionsJobOf({ detailsUrl: url });
    if (job === null || rerunPhaseOf({ url }) !== 'idle') {
      return;
    }
    const key = runKeyOf(job);
    const lastJobId = lastJobIdOf({ url, checks });
    mark({ key, entry: { phase: 'asking', at: Date.now(), lastJobId } });
    try {
      await rerunFailedJobs({ runId: job.runId, ...place });
    } catch (error) {
      mark({ key, entry: null });
      throw error;
    }
    mark({ key, entry: { phase: 'asked', at: Date.now(), lastJobId } });
    rerunNotes.note({ mountId, at: Date.now() });
    setTimeout(tellRows, WATCH.rerunGraceMs + 1);
  },
  phaseOf: rerunPhaseOf,
  listen: ({ onChange }: ListenParams): (() => void) => {
    listeners.add(onChange);
    return () => {
      listeners.delete(onChange);
    };
  },
  reset: (): void => {
    entries.clear();
    tellRows();
  },
};
