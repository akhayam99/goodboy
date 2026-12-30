import { REVIEW_SOURCE_LABEL } from '@goodboy/core/review-source';
import type { PrCheckRun, PullRequestReviewer } from '@goodboy/types';
import { countNoun } from '../../../../../shared/utils/countNoun';
import { namedListOf } from '../../../../../shared/utils/namedListOf';
import { WORK_STATE_TONE } from '../../../../../shared/utils/workStateTone';
import { checksCountsOf, checksGroupsOf } from '../../../../integrations/github/checksRollup';
import type { BranchDueStep } from '../../../branchStepOf';
import { onlineAheadLineOf } from '../../../onlineAheadLineOf';
import type { RequestVerdictFacts } from '../../../requestVerdictOf';
import type { MergeBox, MergeBoxRow } from './mergeBox';
import { computerWord } from '../../../../../shared/platform/computerWord';

export type MergeBoxParams = {
  readonly facts: RequestVerdictFacts;
  readonly steps: ReadonlyArray<BranchDueStep>;
  readonly runs: ReadonlyArray<PrCheckRun> | null;
  readonly failingNames: ReadonlyArray<string>;
  readonly isChecksUnread: boolean;
  readonly reviewers: ReadonlyArray<PullRequestReviewer>;
  readonly unresolved: number;
  readonly unread: number;
  readonly conflictPaths: ReadonlyArray<string>;
  readonly isFitting: boolean;
  readonly canAskAgain: boolean;
};

type RowParams = Omit<MergeBoxRow, 'steps' | 'verbTarget' | 'failingRuns'> &
  Partial<Pick<MergeBoxRow, 'steps' | 'verbTarget' | 'failingRuns'>>;

const listRowOf = ({
  steps = [],
  verbTarget = null,
  failingRuns = [],
  ...row
}: RowParams): MergeBoxRow => ({ ...row, steps, verbTarget, failingRuns });

const workRowOf = ({ facts, steps }: MergeBoxParams): MergeBoxRow | null =>
  facts.work === null
    ? null
    : listRowOf({
        id: 'work',
        glyph: 'running',
        title: facts.work,
        detail: null,
        tone: 'info',
        opens: facts.comments > 0 || facts.checks !== 'failing' ? 'comments' : 'checks',
        steps: steps.filter((step) => step === 'working'),
      });

const COMMENT_STEPS: ReadonlySet<BranchDueStep> = new Set<BranchDueStep>([
  'answer',
  'apply',
  'fixComments',
  'suggestRun',
]);

const commentsRowOf = ({
  facts,
  steps,
  unresolved,
  unread,
}: MergeBoxParams): MergeBoxRow | null => {
  const own = steps.filter((step) => COMMENT_STEPS.has(step));
  const open = countNoun({ count: unresolved, one: 'open comment' });
  const seen = unread > 0 ? `${unread} unread` : null;
  if (own.includes('answer')) {
    return listRowOf({
      id: 'comments',
      glyph: 'question',
      title: 'An agent asks you something',
      detail: unresolved > 0 ? [open, seen].filter((part) => part !== null).join(' · ') : null,
      tone: 'warning',
      opens: 'comments',
      steps: own.filter((step) => step === 'answer'),
    });
  }
  if (own.includes('apply')) {
    return listRowOf({
      id: 'comments',
      glyph: 'fixes',
      title: countNoun({
        count: facts.waitingFixes,
        one: 'fix is ready',
        many: 'fixes are ready',
      }),
      detail: 'Read them, then apply them to the branch',
      tone: 'warning',
      opens: 'comments',
      steps: own.filter((step) => step === 'apply'),
    });
  }
  if (facts.comments > 0) {
    const hasAsked = facts.review === 'changes_requested' && facts.changesBy.length > 0;
    const count = countNoun({ count: facts.comments, one: 'comment' });
    const verb = facts.comments === 1 ? 'waits' : 'wait';
    return listRowOf({
      id: 'comments',
      glyph: 'comments',
      title: hasAsked
        ? `${namedListOf({ items: facts.changesBy })} asked for changes`
        : `${count} ${verb} for you`,
      detail: [hasAsked ? `${count} ${verb} for you` : null, seen]
        .filter((part) => part !== null)
        .join(' · '),
      tone: 'warning',
      opens: 'comments',
      steps: own,
    });
  }
  return unresolved === 0 || facts.isHeldByThreads
    ? null
    : listRowOf({
        id: 'comments',
        glyph: 'comments',
        title: open,
        detail: seen ?? 'None waits for you',
        tone: 'neutral',
        opens: 'comments',
      });
};

const PUSH_STEPS: ReadonlySet<BranchDueStep> = new Set<BranchDueStep>([
  'retryPush',
  'push',
  'publish',
]);

type WaitingPushParams = Pick<RequestVerdictFacts, 'replies'> & {
  readonly step: BranchDueStep;
};

const waitingPushOf = ({ step, replies }: WaitingPushParams): string => {
  if (step === 'retryPush') {
    return "The last push didn't go through";
  }
  return step === 'publish'
    ? `${countNoun({ count: replies, one: 'reply', many: 'replies' })} ${replies === 1 ? 'waits' : 'wait'} to go online`
    : 'The fixes you applied wait to go online';
};

const pushRowOf = ({ facts, steps }: MergeBoxParams): MergeBoxRow | null => {
  const own = steps.filter((step) => PUSH_STEPS.has(step)).slice(0, 1);
  const commits = countNoun({ count: facts.unpushed, one: 'commit' });
  const replies = countNoun({ count: facts.replies, one: 'reply', many: 'replies' });
  if (facts.isPushing) {
    return listRowOf({
      id: 'push',
      glyph: 'running',
      title: facts.unpushed > 0 ? `Pushing ${commits}` : 'Pushing',
      detail: facts.replies > 0 ? `Then ${replies}` : null,
      tone: 'info',
      opens: 'commits',
    });
  }
  if (facts.onlineCommits.length > 0) {
    return null;
  }
  if (facts.unpushed > 0) {
    return listRowOf({
      id: 'push',
      glyph: 'push',
      title: `${commits} ${facts.unpushed === 1 ? 'is' : 'are'} only on this ${computerWord()}`,
      detail: facts.replies > 0 ? `The push also sends ${replies}` : null,
      tone: 'warning',
      opens: 'commits',
      steps: own,
    });
  }
  const [step] = own;
  if (step === undefined) {
    return null;
  }
  return listRowOf({
    id: 'push',
    glyph: 'push',
    title: waitingPushOf({ step, replies: facts.replies }),
    detail: null,
    tone: 'warning',
    opens: 'comments',
    steps: own,
  });
};

const onlineRowOf = ({ facts, steps }: MergeBoxParams): MergeBoxRow | null =>
  facts.onlineCommits.length === 0
    ? null
    : listRowOf({
        id: 'online',
        glyph: 'online',
        title: onlineAheadLineOf({ commits: facts.onlineCommits }),
        detail:
          facts.unpushed > 0
            ? `You have ${countNoun({ count: facts.unpushed, one: 'commit' })} of your own to push`
            : null,
        tone: 'warning',
        opens: 'commits',
        steps: steps.filter((step) => step === 'bringIn'),
      });

const threadsRowOf = ({ facts, unresolved }: MergeBoxParams): MergeBoxRow | null =>
  facts.isHeldByThreads
    ? listRowOf({
        id: 'threads',
        glyph: 'comments',
        title: `${REVIEW_SOURCE_LABEL[facts.host]} wants every comment resolved`,
        detail:
          unresolved > 0
            ? `${countNoun({ count: unresolved, one: 'open comment' })} on files`
            : `Still open on ${REVIEW_SOURCE_LABEL[facts.host]}, not on a line`,
        tone: 'warning',
        opens: unresolved > 0 ? 'comments' : 'pr',
      })
    : null;

const conflictsRowOf = ({ facts, steps, conflictPaths }: MergeBoxParams): MergeBoxRow | null => {
  if (facts.isStopOpen) {
    return listRowOf({
      id: 'rebase',
      glyph: 'rebasing',
      title: 'A rebase stopped halfway',
      detail: `Finish or abort it before anything goes to ${facts.base}`,
      tone: 'warning',
      opens: 'commits',
    });
  }
  return facts.hasConflicts
    ? listRowOf({
        id: 'conflicts',
        glyph: 'conflicts',
        title: `${facts.base} changed the same lines`,
        detail: conflictPaths.length === 0 ? null : namedListOf({ items: conflictPaths }),
        tone: WORK_STATE_TONE.conflicts,
        opens: 'commits',
        steps: steps.filter((step) => step === 'resolve'),
      })
    : null;
};

const CHECK_STEPS: ReadonlySet<BranchDueStep> = new Set<BranchDueStep>([
  'pushCheckFix',
  'startCheckFix',
  'fixChecks',
]);

type FailingParams = Pick<MergeBoxParams, 'runs' | 'failingNames'>;

const failingOf = ({ runs, failingNames }: FailingParams) => {
  const failing = checksGroupsOf({ checks: runs ?? [] }).find((group) => group.group === 'failing');
  const failingRuns = failing?.runs ?? [];
  return {
    failingRuns,
    names: failingRuns.length > 0 ? failingRuns.map((run) => run.name) : failingNames,
  };
};

const checksRowOf = ({
  facts,
  steps,
  runs,
  failingNames,
  isChecksUnread,
}: MergeBoxParams): MergeBoxRow | null => {
  if (facts.checks === 'failing' && facts.isAwaitingRun) {
    return listRowOf({
      id: 'checks',
      glyph: 'running',
      title: 'Checks run again',
      detail: 'The fix is online',
      tone: WORK_STATE_TONE['checks-running'],
      opens: 'checks',
    });
  }
  if (facts.checks === 'failing') {
    const { failingRuns, names } = failingOf({ runs, failingNames });
    const [name] = names;
    const isOne = names.length <= 1;
    return listRowOf({
      id: 'checks',
      glyph: 'failing',
      title: isOne
        ? `${name ?? 'A check'} failed`
        : `${countNoun({ count: names.length, one: 'check' })} failed`,
      detail: isOne ? null : names.join(', '),
      tone: WORK_STATE_TONE['checks-failing'],
      opens: 'checks',
      steps: steps.filter((step) => CHECK_STEPS.has(step)),
      verbTarget: isOne ? (name ?? null) : null,
      failingRuns,
    });
  }
  if (facts.checks === 'pending') {
    return listRowOf({
      id: 'checks',
      glyph: 'running',
      title: 'Checks run',
      detail:
        facts.checksDone === null || facts.checksTotal === null
          ? null
          : `${facts.checksDone} of ${facts.checksTotal} done`,
      tone: WORK_STATE_TONE['checks-running'],
      opens: 'checks',
    });
  }
  return facts.checks === 'unknown' || isChecksUnread
    ? listRowOf({
        id: 'checks',
        glyph: 'unknown',
        title: "The checks can't be read",
        detail: `See what ${REVIEW_SOURCE_LABEL[facts.host]} answered`,
        tone: facts.checks === 'unknown' ? 'warning' : 'neutral',
        opens: 'checks',
      })
    : null;
};

const reviewRowOf = ({
  facts,
  steps,
  reviewers,
  canAskAgain,
}: MergeBoxParams): MergeBoxRow | null => {
  if (facts.state === 'draft' || facts.review === 'approved') {
    return null;
  }
  const own = steps.filter((step) => step === 'requestReview');
  if (facts.waitsFor.length > 0) {
    return listRowOf({
      id: 'review',
      glyph: 'waiting',
      title: `${namedListOf({ items: facts.waitsFor })} ${facts.waitsFor.length === 1 ? 'was' : 'were'} asked`,
      detail: facts.review === null ? 'Not required to merge' : 'It can merge once they approve',
      tone: facts.review === null ? 'neutral' : 'success',
      opens: 'comments',
    });
  }
  if (facts.review === 'changes_requested') {
    const who =
      facts.changesBy.length === 0 ? 'A reviewer' : namedListOf({ items: facts.changesBy });
    return facts.comments > 0
      ? null
      : listRowOf({
          id: 'review',
          glyph: 'ask',
          title: `${who} ${facts.changesBy.length > 1 ? 'have' : 'has'} to look again`,
          detail: canAskAgain
            ? 'Every comment is answered'
            : `They see your push on ${REVIEW_SOURCE_LABEL[facts.host]}`,
          tone: 'warning',
          opens: 'comments',
          steps: own,
        });
  }
  if (reviewers.length > 0) {
    return facts.review === 'review_required'
      ? listRowOf({
          id: 'review',
          glyph: 'waiting',
          title: 'No approval yet',
          detail: 'It can merge once somebody approves',
          tone: 'success',
          opens: 'comments',
          steps: own,
        })
      : null;
  }
  return listRowOf({
    id: 'review',
    glyph: 'ask',
    title: 'Nobody has been asked to review it',
    detail: facts.review === 'review_required' ? 'It needs an approval to merge' : null,
    tone: facts.review === 'review_required' ? 'warning' : 'neutral',
    opens: 'comments',
    steps: own,
  });
};

const passingOf = ({
  facts,
  runs,
  reviewers,
  isFitting,
}: MergeBoxParams): ReadonlyArray<string> => {
  const passed = runs === null ? 0 : checksCountsOf({ checks: runs }).passed;
  const approved = reviewers
    .filter((reviewer) => reviewer.state === 'approved')
    .map((reviewer) => reviewer.person.login);
  return [
    facts.checks !== 'pending' && passed > 0
      ? `${countNoun({ count: passed, one: 'check' })} passed`
      : null,
    approved.length > 0
      ? `Approved by ${namedListOf({ items: approved })}`
      : facts.review === 'approved'
        ? 'Approved'
        : null,
    isFitting && !facts.hasConflicts ? `Fits on ${facts.base}` : null,
  ].filter((part) => part !== null);
};

const NOTHING: MergeBox = { rows: [], passing: [] };

const ROWS = [
  workRowOf,
  commentsRowOf,
  threadsRowOf,
  onlineRowOf,
  pushRowOf,
  conflictsRowOf,
  checksRowOf,
  reviewRowOf,
] as const;

type RankParams = {
  readonly row: MergeBoxRow;
  readonly steps: ReadonlyArray<BranchDueStep>;
};

const stepRankOf = ({ row, steps }: RankParams): number => {
  const [step] = row.steps;
  return step === undefined ? steps.length : steps.indexOf(step);
};

export const mergeBoxOf = ({ ...params }: MergeBoxParams): MergeBox => {
  const { facts, steps } = params;
  if (facts.state === 'merged' || facts.state === 'closed') {
    return NOTHING;
  }
  const rows = ROWS.map((build) => build(params))
    .filter((row) => row !== null)
    .map((row, index) => ({ row, index }))
    .sort((left, right) => {
      const byStep = stepRankOf({ row: left.row, steps }) - stepRankOf({ row: right.row, steps });
      return byStep === 0 ? left.index - right.index : byStep;
    })
    .map(({ row }) => row);
  return { rows, passing: passingOf(params) };
};
