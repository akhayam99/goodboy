import type { Tone } from '@goodboy/ui';
import type { PrCheckRun } from '@goodboy/types';
import type { BranchTab } from '../../../../../store/slices/navigation/types';
import type { BranchDueStep } from '../../../branchStepOf';

export type MergeBoxRowId =
  | 'work'
  | 'comments'
  | 'threads'
  | 'push'
  | 'online'
  | 'rebase'
  | 'conflicts'
  | 'checks'
  | 'review';

export type MergeBoxGlyph =
  | 'failing'
  | 'running'
  | 'unknown'
  | 'comments'
  | 'fixes'
  | 'question'
  | 'waiting'
  | 'ask'
  | 'conflicts'
  | 'push'
  | 'online'
  | 'rebasing';

export type MergeBoxRow = {
  readonly id: MergeBoxRowId;
  readonly glyph: MergeBoxGlyph;
  readonly title: string;
  readonly detail: string | null;
  readonly tone: Tone;
  readonly opens: BranchTab;
  readonly steps: ReadonlyArray<BranchDueStep>;
  readonly verbTarget: string | null;
  readonly failingRuns: ReadonlyArray<PrCheckRun>;
};

export type MergeBox = {
  readonly rows: ReadonlyArray<MergeBoxRow>;
  readonly passing: ReadonlyArray<string>;
};
