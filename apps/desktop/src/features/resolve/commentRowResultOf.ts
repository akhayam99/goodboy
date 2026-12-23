import type { ItemWorkState } from '../live-state/itemWork/itemWorkWords';
import {
  APPLIED_IN_TREE_DETAIL,
  fixedInLine,
  NOT_APPLIED_CHANGED_DETAIL,
  NOT_APPLIED_DETAIL,
} from './commentOutcomeCopy';
import type { ResolveCommentOutcome, ResolveWord } from './commentProjection';
import type { ReviewCommentState } from './reviewCommentState';
import type { RowFix } from './rowFix';

export type CommentRowResultKind = 'fixReady' | 'notApplied' | 'answered' | 'applied' | 'failed';

export type CommentRowResult = {
  readonly kind: CommentRowResultKind;
  readonly state: ItemWorkState;
  readonly detail: string | null;
};

type Params = {
  readonly state: ReviewCommentState;
  readonly resolveWord: ResolveWord;
  readonly fix: RowFix | null;
  readonly isStopped: boolean;
  readonly isPushing: boolean;
  readonly isNotApplied?: boolean;
  readonly isChangedByYou?: boolean;
  readonly outcome?: ResolveCommentOutcome | null;
  readonly isNote?: boolean;
};

const APPLIED_DETAIL = 'the next push sends it';

const ANSWERED: CommentRowResult = { kind: 'answered', state: 'answered', detail: null };

const APPLIED: CommentRowResult = { kind: 'applied', state: 'applied', detail: null };

export const commentRowResultOf = ({
  state,
  resolveWord,
  fix,
  isStopped,
  isPushing,
  isNotApplied = false,
  isChangedByYou = false,
  outcome = null,
  isNote = false,
}: Params): CommentRowResult | null => {
  if (resolveWord === 'answered' && state !== 'outdated') {
    return ANSWERED;
  }
  if (isNote && resolveWord === 'done' && outcome !== null) {
    return outcome === 'answer' ? ANSWERED : APPLIED;
  }
  if (fix === null) {
    return null;
  }
  if (
    isNotApplied &&
    fix.kind === 'fixed' &&
    resolveWord === 'to_review' &&
    (state === 'ready' || state === 'edited')
  ) {
    return {
      kind: 'notApplied',
      state: 'fixReady',
      detail: isChangedByYou ? NOT_APPLIED_CHANGED_DETAIL : NOT_APPLIED_DETAIL,
    };
  }
  if (fix.kind === 'failed') {
    return resolveWord === 'couldnt_fix'
      ? { kind: 'failed', state: isStopped ? 'stopped' : 'failed', detail: fix.sentence }
      : null;
  }
  if (resolveWord === 'to_review' && (state === 'ready' || state === 'edited')) {
    return { kind: 'fixReady', state: 'fixReady', detail: fixedInLine({ sha: fix.sha }) };
  }
  if (resolveWord === 'applied' && state === 'accepted' && !isPushing) {
    return {
      kind: 'applied',
      state: 'appliedNotPushed',
      detail:
        fix.isInWorkingTree === true
          ? APPLIED_IN_TREE_DETAIL
          : `${fixedInLine({ sha: fix.sha })}, ${APPLIED_DETAIL}`,
    };
  }
  return null;
};
