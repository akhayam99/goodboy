import type { ProviderRunId, SessionId } from '@goodboy/types';
import type { CreatedTask } from '../../tracker-create/trackerCreateTypes';

export type BugAccount = {
  readonly happens: string;
  readonly expected: string;
  readonly when: string;
  readonly repeat: string;
  readonly names: ReadonlyArray<string>;
};

export type LineChange =
  | {
      readonly kind: 'committed';
      readonly sha: string;
      readonly author: string;
      readonly changedAt: number;
      readonly subject: string;
    }
  | { readonly kind: 'local' };

export type NamedPlace = {
  readonly path: string;
  readonly line: number | null;
};

export type BugPlace = NamedPlace & {
  readonly project: string;
  readonly root: string;
  readonly change: LineChange | null;
};

export type BugSureness = 'sure' | 'likely' | 'guess';

type Told<Place> = {
  readonly cause: string | null;
  readonly sure: BugSureness | null;
  readonly places: ReadonlyArray<Place>;
  readonly proof: string | null;
  readonly unknown: string | null;
  readonly lookedAt: string | null;
};

export type ToldFinding = Told<NamedPlace>;

export type BugBranch = {
  readonly project: string;
  readonly branch: string;
};

export type BugFinding = Told<BugPlace> & { readonly branches: ReadonlyArray<BugBranch> };

export type ReadTask = {
  readonly key: string;
  readonly recordKey: string;
  readonly url: string;
};

export type LookHold = 'not-asked' | 'held' | 'none-held';

export type BugStage = 'telling' | 'offered' | 'checking' | 'done';

export type BugLook = {
  readonly stage: BugStage;
  readonly startedAt: number;
  readonly tookMs: number;
  readonly runId: ProviderRunId | null;
  readonly hold: LookHold;
  readonly account: BugAccount | null;
  readonly finding: BugFinding | null;
  readonly readTask: ReadTask | null;
  readonly task: CreatedTask | null;
  readonly sessionId: SessionId | null;
};
