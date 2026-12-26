import type { RebaseAllBranch } from '../../../../store/slices/rebaseAll/types';
import type { PendingRun } from '../../../actions/pendingRun';
import { busyWordOf } from '../../../actions/busyWordOf';
import type { MountGitWork } from '../../../history/mountGitWorkOf';
import type { BranchRowWord } from '../../central/board/branchRowOf';

export type BranchRunWord = BranchRowWord & {
  readonly reason: string | null;
};

type Params = {
  readonly rebase: RebaseAllBranch | null;
  readonly isSettled: boolean;
  readonly isRebaseStopped: boolean;
  readonly isBatchSettled: boolean;
  readonly work: MountGitWork | null;
  readonly run: PendingRun | null;
  readonly conflictFiles: ReadonlyArray<string>;
};

type RebaseParams = Omit<Params, 'rebase'> & {
  readonly rebase: RebaseAllBranch;
};

type FilesParams = {
  readonly files: ReadonlyArray<string>;
};

const COULDNT_REBASE = "Couldn't rebase";

const leadReasonOf = ({ files }: FilesParams): string => {
  const [only] = files;
  if (files.length === 1 && only !== undefined) {
    return `The Lead resolves 1 file: ${only}`;
  }
  if (files.length > 1) {
    return `The Lead resolves ${files.length} files`;
  }
  return 'The Lead resolves it';
};

const leadWordOf = ({
  isSettled,
  isRebaseStopped,
  isBatchSettled,
  conflictFiles,
}: RebaseParams): BranchRunWord | null => {
  if (isRebaseStopped) {
    return {
      word: 'Lead resolving',
      tone: 'primary',
      reason: leadReasonOf({ files: conflictFiles }),
    };
  }
  if (!isSettled) {
    return { word: 'Rebase stopped', tone: 'danger', reason: 'Waiting for the Lead' };
  }
  return isBatchSettled ? null : { word: 'Rebased by the Lead', tone: 'success', reason: null };
};

const rebaseWordOf = ({ rebase, work, isSettled, ...rest }: RebaseParams): BranchRunWord | null => {
  switch (rebase.state) {
    case 'queued':
      return { word: 'Queued', tone: 'neutral', reason: null };
    case 'rebasing':
      return { word: work?.word ?? 'Rebasing', tone: 'info', reason: work?.detail ?? null };
    case 'conflict':
      return { word: 'Rebase stopped', tone: 'danger', reason: null };
    case 'auto':
      return leadWordOf({ rebase, work, isSettled, ...rest });
    case 'failed':
      return { word: 'Failed', tone: 'danger', reason: rebase.message ?? COULDNT_REBASE };
    case 'rebased':
      return isSettled ? null : { word: 'Rebased', tone: 'success', reason: null };
    case 'skipped':
      return null;
    default: {
      const exhaustive: never = rebase.state;
      return exhaustive;
    }
  }
};

export const branchRunWordOf = ({ rebase, ...rest }: Params): BranchRunWord | null => {
  if (rest.isRebaseStopped && rebase?.state !== 'auto') {
    return null;
  }
  if (rebase !== null) {
    return rebaseWordOf({ ...rest, rebase });
  }
  if (rest.work !== null) {
    return { word: rest.work.word, tone: 'info', reason: rest.work.detail };
  }
  if (rest.run !== null) {
    return {
      word: busyWordOf({ word: rest.run.word ?? 'Working', seconds: rest.run.seconds }).label,
      tone: 'info',
      reason: null,
    };
  }
  return null;
};
