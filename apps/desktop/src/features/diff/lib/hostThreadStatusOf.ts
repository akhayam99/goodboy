import type { Tone } from '@goodboy/ui';
import type { ResolveQueueRow } from '../../resolve/buildResolveQueueRows';
import {
  REVIEW_COMMENT_TONE,
  commentOutcomeOfRow,
  reviewCommentStateOf,
  reviewCommentToneKeyOf,
  reviewCommentWord,
} from '../../resolve/reviewCommentState';
import type { ThreadWork, WaitingResult } from '../components/DiffView/types';
import { FIX_GROUP_OF_STATE, type NoteFixGroup } from './noteFixes';
import { threadWorkOf } from './threadWorkOf';
import { waitingOf } from './waitingOf';

export type HostThreadStatus = {
  readonly label: string;
  readonly tone: Tone;
  readonly isDone: boolean;
  readonly hasResult: boolean;
  readonly waiting: WaitingResult | null;
  readonly work: ThreadWork | null;
};

type Params = {
  readonly row: ResolveQueueRow | null;
  readonly isResolved: boolean;
  readonly isOutdated: boolean;
};

const RESULT_GROUPS: ReadonlySet<NoteFixGroup> = new Set(['needs', 'ready', 'failed']);

const RESOLVED: HostThreadStatus = {
  label: 'Resolved',
  tone: 'neutral',
  isDone: true,
  hasResult: false,
  waiting: null,
  work: null,
};

const OUTDATED: HostThreadStatus = {
  label: 'Outdated',
  tone: 'neutral',
  isDone: false,
  hasResult: false,
  waiting: null,
  work: null,
};

const OPEN: HostThreadStatus = {
  label: '',
  tone: 'neutral',
  isDone: false,
  hasResult: false,
  waiting: null,
  work: null,
};

export const hostThreadStatusOf = ({ row, isResolved, isOutdated }: Params): HostThreadStatus => {
  if (isResolved) {
    return RESOLVED;
  }
  const state = row === null ? null : reviewCommentStateOf({ row });
  if (row !== null && state !== null && state !== 'new' && state !== 'resolved') {
    const group = FIX_GROUP_OF_STATE[state];
    return {
      label: reviewCommentWord({ state, row }),
      tone: REVIEW_COMMENT_TONE[reviewCommentToneKeyOf({ state, row })],
      isDone: group === 'done',
      hasResult: RESULT_GROUPS.has(group) || state === 'accepted',
      waiting: waitingOf({ group, outcome: commentOutcomeOfRow({ row }) }),
      work: threadWorkOf({ row, state }),
    };
  }
  return isOutdated ? OUTDATED : OPEN;
};
