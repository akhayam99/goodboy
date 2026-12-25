import type { MountId, ProjectId, WorkspaceId } from '@goodboy/types';
import { WATCH } from './hooks/useGithubPolling/WATCH';
import { rerunFailedJobs } from './rerunFailedJobs';
import { rerunNotes } from './rerunNotes';

export type CheckRerunPhase = 'idle' | 'asking' | 'asked';

type Entry = {
  readonly phase: Exclude<CheckRerunPhase, 'idle'>;
  readonly at: number;
};

type AskParams = {
  readonly urls: ReadonlyArray<string>;
  readonly runId: string;
  readonly mountId: MountId;
  readonly cwd: string;
  readonly workspaceId: WorkspaceId;
  readonly projectId: ProjectId;
};

type UrlParams = {
  readonly url: string;
};

type MarkParams = {
  readonly urls: ReadonlyArray<string>;
  readonly entry: Entry | null;
};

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

const mark = ({ urls, entry }: MarkParams): void => {
  for (const url of urls) {
    if (entry === null) {
      entries.delete(url);
      continue;
    }
    entries.set(url, entry);
  }
  tellRows();
};

const rerunPhaseOf = ({ url }: UrlParams): CheckRerunPhase => {
  const entry = entries.get(url);
  if (entry === undefined) {
    return 'idle';
  }
  return entry.phase === 'asked' && Date.now() - entry.at >= WATCH.rerunGraceMs
    ? 'idle'
    : entry.phase;
};

export const checkReruns = {
  ask: async ({ urls, runId, mountId, ...place }: AskParams): Promise<void> => {
    if (urls.some((url) => rerunPhaseOf({ url }) !== 'idle')) {
      return;
    }
    mark({ urls, entry: { phase: 'asking', at: Date.now() } });
    try {
      await rerunFailedJobs({ runId, ...place });
    } catch (error) {
      mark({ urls, entry: null });
      throw error;
    }
    mark({ urls, entry: { phase: 'asked', at: Date.now() } });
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
