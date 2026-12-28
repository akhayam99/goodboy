import { countNoun } from '../../shared/utils/countNoun';
import { MERGE_NOW_WORD } from '../review/prMergeReadiness';
import { NAMES } from '../../shared/utils/names';
import type { IconGlyph } from '@goodboy/ui/icons';
import {
  Archive,
  ArrowUp,
  Check,
  GitCommit,
  GitMerge,
  MessageSquare,
  Pencil,
  RotateCcw,
  Send,
  Trash2,
  UserPlus,
  Wrench,
} from '@goodboy/ui/icons';
import type { PullRequestPresentationState } from '../../shared/utils/pullRequestPresentation';
import type { ResolvedAction } from '../actions/types';
import { applyFixesLabel } from '../resolve/commentProjection';
import { COMMENT_RUN_COPY } from '../resolve/commentRunCopy';
import { CONCEPT_ICONS } from '../../shared/components/conceptIcons';
import {
  branchStepsOf,
  type BranchCheckFacts,
  type BranchClosingFacts,
  type BranchCommentFacts,
  type BranchDueStep,
  type BranchLifecycleStep,
  type BranchStep,
} from './branchStepOf';

type BranchPrimarySource = 'diff' | 'pullRequest' | 'review' | 'session' | 'step';

export type BranchStepAction =
  'answer' | 'apply' | 'fixComments' | 'suggestRun' | 'commit' | 'checks';

export type BranchPrimary = {
  readonly source: BranchPrimarySource;
  readonly actionId: string;
  readonly label: string;
  readonly icon: IconGlyph;
  readonly blockedReason: string | null;
  readonly pendingLabel: string | null;
  readonly isBusy: boolean;
  readonly note: string | null;
  readonly isExpanded: boolean | null;
};

export type BranchPushState = 'idle' | 'busy' | 'open';

export type BranchReviewCounts = {
  readonly accepted: number;
  readonly replies: number;
  readonly failed: number;
  readonly isPushing: boolean;
  readonly push: { readonly state: BranchPushState; readonly count: number };
};

export type BranchNextStep = BranchLifecycleStep;

type Params = {
  readonly diff: ReadonlyArray<ResolvedAction>;
  readonly pullRequest: ReadonlyArray<ResolvedAction>;
  readonly session: ReadonlyArray<ResolvedAction>;
  readonly review: BranchReviewCounts;
  readonly comments: BranchCommentFacts;
  readonly checks: BranchCheckFacts;
  readonly checkNote: string | null;
  readonly hasPullRequest: boolean;
  readonly state: PullRequestPresentationState;
  readonly nextStep: BranchNextStep;
  readonly hasConflicts: boolean;
  readonly hasOpenRebaseStop: boolean;
  readonly mergeLabel: string;
  readonly uncommitted?: number;
  readonly fixWait?: string | null;
  readonly folderWait?: string | null;
};

export type BranchStepVerbs = ReadonlyMap<BranchDueStep, BranchPrimary>;

export type BranchActions = {
  readonly steps: ReadonlyArray<BranchDueStep>;
  readonly step: BranchStep;
  readonly primary: BranchPrimary | null;
  readonly secondary: BranchPrimary | null;
  readonly byStep: BranchStepVerbs;
};

const AUTO_MERGE_NOTE = 'GitHub merges it by itself once every check passes';
const REVIEW_PUSH_ID = 'review.push';
export const BRANCH_PUSH_ROW = 'diff.push';
const SESSION_ARCHIVE_ID = 'session.archive';

export const BRANCH_STEP_ID: Readonly<Record<BranchStepAction, string>> = {
  answer: 'step.answer',
  apply: 'step.apply',
  fixComments: 'step.fixComments',
  suggestRun: 'step.suggestRun',
  commit: 'step.commit',
  checks: 'step.checks',
};

type FindParams = {
  readonly actions: ReadonlyArray<ResolvedAction>;
  readonly id: string;
};

const find = ({ actions, id }: FindParams): ResolvedAction | null =>
  actions.find((action) => action.id === id) ?? null;

type FromActionParams = {
  readonly source: BranchPrimarySource;
  readonly action: ResolvedAction;
  readonly label?: string;
  readonly icon?: IconGlyph;
};

const fromAction = ({ source, action, label, icon }: FromActionParams): BranchPrimary => ({
  source,
  actionId: action.id,
  label: label ?? action.shortLabel,
  icon: icon ?? action.icon,
  blockedReason: action.blockedReason,
  pendingLabel: action.pendingLabel,
  isBusy: action.isBusy,
  note: action.description,
  isExpanded: null,
});

type StepActionParams = {
  readonly action: BranchStepAction;
  readonly label: string;
  readonly icon: IconGlyph;
  readonly note?: string | null;
  readonly blockedReason?: string | null;
};

const stepAction = ({
  action,
  label,
  icon,
  note = null,
  blockedReason = null,
}: StepActionParams): BranchPrimary => ({
  source: 'step',
  actionId: BRANCH_STEP_ID[action],
  label,
  icon,
  blockedReason,
  pendingLabel: null,
  isBusy: false,
  note,
  isExpanded: null,
});

type SuggestParams = Pick<Params, 'comments'>;

const suggestRunOf = ({ comments }: SuggestParams): BranchPrimary =>
  stepAction({
    action: 'suggestRun',
    label: COMMENT_RUN_COPY.startRun,
    icon: CONCEPT_ICONS.runs,
    note: COMMENT_RUN_COPY.runSuggested({ count: comments.runSuggested }),
  });

const fixCommentsOf = ({ comments }: SuggestParams): BranchPrimary =>
  stepAction({
    action: 'fixComments',
    label: `Fix ${countNoun({ count: comments.fixable, one: 'comment', many: 'comments' })}`,
    icon: Wrench,
    note:
      comments.runSuggested > 0
        ? COMMENT_RUN_COPY.runSuggested({ count: comments.runSuggested })
        : null,
  });

type ReviewActionParams = {
  readonly label: string;
  readonly icon: IconGlyph;
  readonly blockedReason?: string | null;
  readonly isBusy?: boolean;
  readonly isExpanded?: boolean | null;
};

const reviewAction = ({
  label,
  icon,
  blockedReason = null,
  isBusy = false,
  isExpanded = null,
}: ReviewActionParams): BranchPrimary => ({
  source: 'review',
  actionId: REVIEW_PUSH_ID,
  label,
  icon,
  blockedReason,
  pendingLabel: null,
  isBusy,
  note: null,
  isExpanded,
});

type HostParams = Pick<Params, 'hasPullRequest' | 'state'>;

type PushParams = HostParams & Pick<Params, 'diff' | 'review' | 'hasOpenRebaseStop' | 'folderWait'>;

const hasPullRequestPush = ({ hasPullRequest, state }: HostParams): boolean =>
  hasPullRequest && state !== 'merged' && state !== 'closed' && state !== 'none';

const isReviewPushInFlight = ({ review }: Pick<Params, 'review'>): boolean =>
  review.isPushing || review.push.state !== 'idle';

type ReviewPushLeadParams = HostParams & Pick<Params, 'review'>;

export const isReviewPushLeading = ({
  review,
  hasPullRequest,
  state,
}: ReviewPushLeadParams): boolean =>
  hasPullRequestPush({ hasPullRequest, state }) &&
  (review.accepted > 0 || isReviewPushInFlight({ review }));

const pushOf = ({
  diff,
  review,
  hasOpenRebaseStop,
  hasPullRequest,
  state,
  folderWait = null,
}: PushParams): BranchPrimary | null => {
  if (!hasPullRequestPush({ hasPullRequest, state })) {
    return null;
  }
  if (isReviewPushLeading({ review, hasPullRequest, state })) {
    const isBusy = review.isPushing || review.push.state === 'busy';
    const isOpen = review.push.state === 'open';
    const wait = isOpen ? null : folderWait;
    const count = review.push.count;
    return reviewAction({
      label: `${isBusy ? 'Pushing' : NAMES.push}${count > 0 ? ` ${countNoun({ count, one: 'commit', many: 'commits' })}` : ''}`,
      icon: ArrowUp,
      blockedReason: isBusy ? 'Pushing now.' : wait,
      isBusy,
      isExpanded: isOpen,
    });
  }
  const push = find({ actions: diff, id: 'diff.push' });
  if (push !== null && push.slot !== 'menu' && !hasOpenRebaseStop) {
    return fromAction({ source: 'diff', action: push, icon: ArrowUp });
  }
  return null;
};

type CheckStepParams = Pick<Params, 'checkNote' | 'folderWait'> & {
  readonly step: BranchStep;
};

const checkStepOf = ({ step, checkNote, folderWait = null }: CheckStepParams): BranchPrimary => {
  if (step === 'pushCheckFix') {
    return stepAction({
      action: 'checks',
      label: 'Push fix',
      icon: ArrowUp,
      blockedReason: folderWait,
    });
  }
  if (step === 'startCheckFix') {
    return stepAction({ action: 'checks', label: NAMES.applyFix, icon: Wrench });
  }
  return stepAction({ action: 'checks', label: 'Fix checks', icon: Wrench, note: checkNote });
};

type StepParams = Params & {
  readonly step: Exclude<BranchStep, null | 'working'>;
};

type RequestActionParams = Pick<FindParams, 'id'> & {
  readonly label?: string;
  readonly icon: IconGlyph;
};

const stepPrimaryOf = ({
  step,
  diff,
  pullRequest,
  session,
  mergeLabel,
  comments,
  review,
  checkNote,
  hasOpenRebaseStop,
  hasPullRequest,
  state,
  uncommitted = 0,
  fixWait = null,
  folderWait = null,
}: StepParams): BranchPrimary | null => {
  const push = (): BranchPrimary | null =>
    pushOf({ diff, review, hasOpenRebaseStop, hasPullRequest, state, folderWait });
  const diffAction = ({ id }: Pick<FindParams, 'id'>) => {
    const action = find({ actions: diff, id });
    return action === null ? null : fromAction({ source: 'diff', action });
  };
  const closeAction = ({ id, label, icon }: RequestActionParams) => {
    const action = find({ actions: diff, id });
    return action === null ? null : fromAction({ source: 'diff', action, label, icon });
  };
  const sessionArchive = () => {
    const action = find({ actions: session, id: SESSION_ARCHIVE_ID });
    return action === null
      ? null
      : fromAction({ source: 'session', action, label: 'Archive session', icon: Archive });
  };
  const requestAction = ({ id, label, icon }: RequestActionParams) => {
    const action = find({ actions: pullRequest, id });
    return action === null ? null : fromAction({ source: 'pullRequest', action, label, icon });
  };
  switch (step) {
    case 'answer':
      return stepAction({ action: 'answer', label: 'Answer the question', icon: MessageSquare });
    case 'apply':
      return stepAction({
        action: 'apply',
        label: applyFixesLabel({ count: comments.waitingFixes }),
        icon: Check,
        blockedReason: fixWait,
      });
    case 'retryPush':
      return review.accepted > 0
        ? push()
        : reviewAction({ label: NAMES.retryPush, icon: RotateCcw, blockedReason: folderWait });
    case 'fixComments':
      return fixCommentsOf({ comments });
    case 'suggestRun':
      return suggestRunOf({ comments });
    case 'publish':
      return reviewAction({
        label: `Publish ${countNoun({ count: review.replies, one: 'reply', many: 'replies' })}`,
        icon: ArrowUp,
      });
    case 'commit':
      return stepAction({
        action: 'commit',
        label: `Commit ${countNoun({ count: uncommitted, one: 'file' })}`,
        icon: GitCommit,
      });
    case 'push':
      return push() ?? diffAction({ id: 'diff.push' });
    case 'pushCheckFix':
    case 'startCheckFix':
    case 'fixChecks':
      return checkStepOf({ step, checkNote, folderWait });
    case 'bringIn':
      return diffAction({ id: 'diff.bringOriginIn' });
    case 'openRequest':
      return (
        diffAction({ id: 'diff.createPullRequest' }) ??
        (canDiffPush({ diff, hasOpenRebaseStop }) ? diffAction({ id: BRANCH_PUSH_ROW }) : null)
      );
    case 'resolve':
      return diffAction({ id: 'diff.resolveConflicts' });
    case 'markReady':
      return requestAction({
        id: 'pullRequest.markReady',
        label: 'Mark ready for review',
        icon: Send,
      });
    case 'requestReview':
      return (
        requestAction({ id: 'pullRequest.askAgain', icon: UserPlus }) ??
        requestAction({
          id: 'pullRequest.requestReview',
          label: 'Ask for a review',
          icon: UserPlus,
        })
      );
    case 'merge':
      return requestAction({ id: 'pullRequest.merge', label: mergeLabel, icon: GitMerge });
    case 'review':
      return requestAction({
        id: 'pullRequest.writeReview',
        label: 'Write a review',
        icon: Pencil,
      });
    case 'reopen':
      return requestAction({ id: 'pullRequest.reopen', label: 'Reopen', icon: RotateCcw });
    case 'removeWorktree':
      return closeAction({
        id: 'diff.removeWorktree',
        label: NAMES.deleteFolderAndBranch,
        icon: Trash2,
      });
    case 'archiveSession':
      return (
        closeAction({ id: 'diff.archiveSession', label: 'Archive session', icon: Archive }) ??
        sessionArchive()
      );
    default: {
      const unexpected: never = step;
      return unexpected;
    }
  }
};

type DiffStopParams = Pick<Params, 'diff' | 'hasOpenRebaseStop'>;

const canDiffPush = ({ diff, hasOpenRebaseStop }: DiffStopParams): boolean => {
  const push = find({ actions: diff, id: 'diff.push' });
  return push !== null && push.slot !== 'menu' && !hasOpenRebaseStop;
};

const replaceOf = ({ diff }: Pick<Params, 'diff'>): BranchPrimary | null => {
  const push = find({ actions: diff, id: BRANCH_PUSH_ROW });
  return push === null || push.blockedReason !== null
    ? null
    : {
        ...fromAction({ source: 'diff', action: push, label: 'Replace it', icon: ArrowUp }),
        note: null,
      };
};

const isRebaseStopped = ({ diff, hasOpenRebaseStop }: DiffStopParams): boolean =>
  hasOpenRebaseStop || find({ actions: diff, id: 'diff.continueRebase' }) !== null;

const isWorktreeGone = ({ session }: Pick<Params, 'session'>): boolean =>
  find({ actions: session, id: SESSION_ARCHIVE_ID }) !== null;

const closingOf = ({ diff, session }: Pick<Params, 'diff' | 'session'>): BranchClosingFacts => ({
  canRemove: find({ actions: diff, id: 'diff.removeWorktree' }) !== null,
  canArchive:
    find({ actions: diff, id: 'diff.archiveSession' }) !== null || isWorktreeGone({ session }),
});

const stepsFor = ({
  diff,
  session,
  review,
  comments,
  checks,
  hasPullRequest,
  state,
  nextStep,
  hasConflicts,
  hasOpenRebaseStop,
  uncommitted = 0,
}: Params): ReadonlyArray<BranchDueStep> => {
  const isPullRequestPush = hasPullRequestPush({ hasPullRequest, state });
  return branchStepsOf({
    state: isWorktreeGone({ session }) || !(hasPullRequest || state === 'none') ? 'merged' : state,
    lifecycle: nextStep,
    hasConflicts,
    comments,
    checks,
    closing: closingOf({ diff, session }),
    push: {
      uncommitted,
      isInFlight: isPullRequestPush && isReviewPushInFlight({ review }),
      failed: isPullRequestPush ? review.failed : 0,
      canPush:
        isPullRequestPush && (review.accepted > 0 || canDiffPush({ diff, hasOpenRebaseStop })),
      canBringIn:
        isPullRequestPush &&
        !hasOpenRebaseStop &&
        find({ actions: diff, id: 'diff.bringOriginIn' }) !== null,
      replies: isPullRequestPush ? review.replies : 0,
    },
  });
};

type SecondaryParams = {
  readonly step: BranchStep;
  readonly facts: Params;
};

const secondaryOf = ({ step, facts }: SecondaryParams): BranchPrimary | null => {
  if (step === 'bringIn') {
    return replaceOf({ diff: facts.diff });
  }
  return step === 'fixComments' && facts.comments.runSuggested > 0
    ? suggestRunOf({ comments: facts.comments })
    : null;
};

const PUSH_STEPS: ReadonlySet<BranchStep> = new Set<BranchStep>([
  'push',
  'retryPush',
  'pushCheckFix',
]);

type HeadActions = Omit<BranchActions, 'byStep'>;

const stepActionsOf = ({ ...facts }: Params): HeadActions => {
  const steps = stepsFor(facts);
  const step = steps[0] ?? null;
  if (step === null || step === 'working') {
    return { steps, step, primary: null, secondary: null };
  }
  const primary = stepPrimaryOf({ ...facts, step });
  if (primary === null) {
    return { steps, step, primary: null, secondary: null };
  }
  if (step === 'removeWorktree' || step === 'archiveSession') {
    return { steps, step, primary: null, secondary: null };
  }
  if (step === 'reopen') {
    return { steps, step, primary: null, secondary: primary };
  }
  const isPushStep = step === 'push' || (step === 'retryPush' && facts.state === 'queued');
  if (isPushStep && hasPullRequestPush(facts)) {
    return primary.blockedReason !== null || facts.hasOpenRebaseStop || facts.state === 'queued'
      ? { steps, step, primary: null, secondary: primary }
      : { steps, step, primary, secondary: null };
  }
  if (isRebaseStopped(facts)) {
    return { steps, step, primary: null, secondary: null };
  }
  if (primary.blockedReason !== null) {
    return { steps, step, primary: null, secondary: PUSH_STEPS.has(step) ? primary : null };
  }
  return { steps, step, primary, secondary: secondaryOf({ step, facts }) };
};

type ByStepParams = {
  readonly steps: ReadonlyArray<BranchDueStep>;
  readonly facts: Params;
};

const byStepOf = ({ steps, facts }: ByStepParams): BranchStepVerbs =>
  new Map(
    isRebaseStopped(facts)
      ? []
      : steps.flatMap((step): ReadonlyArray<readonly [BranchDueStep, BranchPrimary]> => {
          const action = step === 'working' ? null : stepPrimaryOf({ ...facts, step });
          return action === null ? [] : [[step, action]];
        }),
  );

type AutoMergeParams = DiffStopParams & Pick<Params, 'pullRequest' | 'mergeLabel'>;

const autoMergeOf = ({
  pullRequest,
  mergeLabel,
  ...stop
}: AutoMergeParams): BranchPrimary | null => {
  const cancel = find({ actions: pullRequest, id: 'pullRequest.cancelAutoMerge' });
  if (cancel !== null) {
    return fromAction({ source: 'pullRequest', action: cancel });
  }
  const merge = find({ actions: pullRequest, id: 'pullRequest.mergeWhenGreen' });
  if (isRebaseStopped(stop)) {
    return null;
  }
  if (merge === null) {
    const early = find({ actions: pullRequest, id: 'pullRequest.merge' });
    return early !== null && early.blockedReason === null && early.description === MERGE_NOW_WORD
      ? fromAction({ source: 'pullRequest', action: early, label: mergeLabel, icon: GitMerge })
      : null;
  }
  return merge.blockedReason === null
    ? { ...fromAction({ source: 'pullRequest', action: merge }), note: AUTO_MERGE_NOTE }
    : null;
};

export const branchActionsOf = ({ ...facts }: Params): BranchActions => {
  const actions = stepActionsOf(facts);
  const byStep = byStepOf({ steps: actions.steps, facts });
  const secondary = actions.secondary ?? (actions.step === null ? autoMergeOf(facts) : null);
  return { ...actions, secondary, byStep };
};

export type BranchMenuSource = 'pullRequest' | 'diff';

type BranchMenuRow = {
  readonly source: BranchMenuSource;
  readonly id: string;
};

export const BRANCH_MENU: ReadonlyArray<ReadonlyArray<BranchMenuRow>> = [
  [
    { source: 'pullRequest', id: 'pullRequest.openOnGithub' },
    { source: 'pullRequest', id: 'pullRequest.copyLink' },
    { source: 'diff', id: 'diff.copyBranch' },
  ],
  [
    { source: 'pullRequest', id: 'pullRequest.convertToDraft' },
    { source: 'pullRequest', id: 'pullRequest.markReady' },
    { source: 'pullRequest', id: 'pullRequest.cancelAutoMerge' },
    { source: 'diff', id: BRANCH_PUSH_ROW },
    { source: 'diff', id: 'diff.rebaseOnto' },
    { source: 'diff', id: 'diff.copySetupFiles' },
    { source: 'diff', id: 'diff.archiveSession' },
  ],
  [{ source: 'pullRequest', id: 'pullRequest.close' }],
];

type ShownIdsParams = Pick<BranchActions, 'primary' | 'secondary' | 'step'>;

export const branchShownIdsOf = ({
  primary,
  secondary,
  step,
}: ShownIdsParams): ReadonlyArray<string> => {
  const shown = [primary, secondary].flatMap((action) =>
    action === null ? [] : [action.actionId],
  );
  return shown.length > 0 && PUSH_STEPS.has(step) ? [...shown, 'diff.push'] : shown;
};
