import {
  CircleCheck,
  CircleDashed,
  GitMerge,
  GitPullRequest,
  GitPullRequestClosed,
  GitPullRequestDraft,
  ListChecks,
} from '@goodboy/ui/icons';
import { tintClasses } from '@goodboy/ui';
import type { PullRequestStateKind } from '@goodboy/types';
import type { StatePresentation } from './statePresentation';
import { NAMES } from './names';
import { WORK_STATE_TONE } from './workStateTone';

export type PullRequestPresentationState = PullRequestStateKind | 'none';

export type PullRequestPresentation = StatePresentation & {
  readonly textClass: string;
};

export const PULL_REQUEST_PRESENTATION = {
  none: {
    icon: CircleDashed,
    label: 'No pull request',
    reason: 'nothing has been opened yet',
    textClass: 'text-faint-foreground',
    tone: WORK_STATE_TONE['no-request'],
  },
  draft: {
    icon: GitPullRequestDraft,
    label: 'Draft',
    reason: 'open, but not ready for review',
    textClass: tintClasses(WORK_STATE_TONE.draft).text,
    tone: WORK_STATE_TONE.draft,
  },
  open: {
    icon: GitPullRequest,
    label: 'Open',
    reason: 'waiting for a reviewer',
    textClass: tintClasses(WORK_STATE_TONE.open).text,
    tone: WORK_STATE_TONE.open,
  },
  approved: {
    icon: CircleCheck,
    label: 'Approved',
    reason: 'reviewed and ready to merge',
    textClass: tintClasses(WORK_STATE_TONE.approved).text,
    tone: WORK_STATE_TONE.approved,
  },
  queued: {
    icon: ListChecks,
    label: NAMES.inMergeQueue,
    reason: 'waiting in the merge queue',
    textClass: tintClasses(WORK_STATE_TONE.queued).text,
    tone: WORK_STATE_TONE.queued,
  },
  merged: {
    icon: GitMerge,
    label: 'Merged',
    reason: 'integrated into the base branch',
    textClass: tintClasses(WORK_STATE_TONE.merged).text,
    tone: WORK_STATE_TONE.merged,
  },
  closed: {
    icon: GitPullRequestClosed,
    label: 'Closed',
    reason: 'closed without being merged',
    textClass: tintClasses(WORK_STATE_TONE.closed).text,
    tone: WORK_STATE_TONE.closed,
  },
} satisfies Record<PullRequestPresentationState, PullRequestPresentation>;
