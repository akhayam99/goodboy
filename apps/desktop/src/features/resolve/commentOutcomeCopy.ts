import type { Tone } from '@goodboy/ui';
import type { CommentOutcomeKind } from './commentOutcome';
import { RESOLVE_VOCAB, RESOLVE_WORD_LABEL } from './commentProjection';
import { countNoun } from '../../shared/utils/countNoun';
import { fixesReadyText } from './fixRunReadyCopy';

export const OUTCOME_LABEL: Readonly<Record<CommentOutcomeKind, string>> = {
  waiting: 'Waiting',
  working: RESOLVE_WORD_LABEL.working,
  'fix-proposed': RESOLVE_WORD_LABEL.to_review,
  fixed: RESOLVE_VOCAB.applied,
  question: RESOLVE_WORD_LABEL.question,
  'no-change': RESOLVE_VOCAB.answered,
  failed: RESOLVE_WORD_LABEL.couldnt_fix,
};

export const OUTCOME_TONE: Readonly<Record<CommentOutcomeKind, Tone>> = {
  waiting: 'neutral',
  working: 'info',
  'fix-proposed': 'primary',
  fixed: 'success',
  question: 'warning',
  'no-change': 'neutral',
  failed: 'danger',
};

export const OUTCOME_ACTION = {
  discard: 'Discard',
  postReply: 'Post reply',
  closeNote: 'Close comment',
  resolveWithoutReply: 'Resolve without reply',
  answer: 'Answer',
  retry: 'Retry',
  reply: 'Reply',
  answerField: 'Your answer',
  apply: 'Apply',
  applyAgain: 'Apply again',
  showInDiff: 'Show in diff',
  replyField: 'Your reply',
  replyPlaceholder: 'Say what to change, in your own words',
  sendReply: 'Send reply',
  cancel: 'Cancel',
  failedMenu: 'Fix actions',
  startOverNote: 'Begins a new agent on this comment',
  working: 'The agent is working on this comment.',
} as const;

type CountParams = {
  readonly count: number;
};

export const postRepliesLabel = ({ count }: CountParams): string =>
  `Post ${countNoun({ count: count, one: 'reply', many: 'replies' })}`;

export const applyFixesLabel = ({ count }: CountParams): string =>
  count === 1 ? OUTCOME_ACTION.apply : `Apply ${count} fixes`;

export const COMMENT_RESULT_COPY = {
  label: 'Result',
  agent: 'Agent',
  alsoFixes: 'Also fixes:',
  replyAfterFix: 'Apply or discard this fix before you reply',
  noReply: 'This comment has no agent to reply to. Start a new fix',
  closeFailed: "Couldn't close the comment",
  postFailed: "Couldn't post the reply",
  resolveFailed: "Couldn't resolve the comment",
} as const;

type ShaParams = {
  readonly sha: string;
};

export const fixedInLine = ({ sha }: ShaParams): string => `Fixed in ${sha}`;

export const APPLIED_IN_TREE_DETAIL = 'Applied to your working tree, not committed yet';

export const NOT_APPLIED_DETAIL =
  "I made this fix but couldn't apply it because the branch moved. Apply again tries it on the branch as it is now";

export const NOT_APPLIED_CHANGED_DETAIL =
  "I made this fix but couldn't apply it because lines or files of yours changed since. Apply again tries it on them as they are now";

type SummaryParams = {
  readonly fixes: number;
  readonly questions: number;
  readonly replies: number;
};

type PartParams = {
  readonly count: number;
  readonly one: string;
  readonly many: string;
};

const part = ({ count, one, many }: PartParams): ReadonlyArray<string> =>
  count === 0 ? [] : [`${count} ${count === 1 ? one : many}`];

export const outcomeSummaryLine = ({ fixes, questions, replies }: SummaryParams): string =>
  [
    ...(fixes === 0 ? [] : [fixesReadyText({ count: fixes })]),
    ...part({ count: questions, one: 'question', many: 'questions' }),
    ...part({ count: replies, one: 'reply', many: 'replies' }),
  ].join(', ');
