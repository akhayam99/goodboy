import type { PullRequestPresentationState } from '../../shared/utils/pullRequestPresentation';
import type { CheckChainState } from '../../store/slices/agents/selectCheckChain';
import type { PullRequestNextStep } from './pullRequestNextStepOf';

export type BranchLifecycleStep = 'openRequest' | Exclude<PullRequestNextStep, null> | null;

export type BranchStepKind =
  | 'answer'
  | 'apply'
  | 'retryPush'
  | 'fixComments'
  | 'suggestRun'
  | 'pushCheckFix'
  | 'bringIn'
  | 'commit'
  | 'push'
  | 'publish'
  | 'startCheckFix'
  | 'fixChecks'
  | 'removeWorktree'
  | 'archiveSession'
  | Exclude<BranchLifecycleStep, null>;

export type BranchStep = BranchStepKind | 'working' | null;

export type BranchDueStep = Exclude<BranchStep, null>;

export type BranchCommentFacts = {
  readonly questionThreadId: string | null;
  readonly waitingFixes: number;
  readonly fixable: number;
  readonly runSuggested: number;
  readonly isFixRunLive: boolean;
};

export type BranchStepComments = {
  readonly facts: BranchCommentFacts;
  readonly readyThreadIds: ReadonlyArray<string>;
  readonly fixableThreadIds: ReadonlyArray<string>;
  readonly runSuggestedThreadIds: ReadonlyArray<string>;
};

export type BranchCheckFacts = {
  readonly isFailing: boolean;
  readonly isAwaitingRun: boolean;
  readonly chain: CheckChainState;
};

export type BranchPushFacts = {
  readonly uncommitted?: number;
  readonly isInFlight: boolean;
  readonly failed: number;
  readonly canPush: boolean;
  readonly canBringIn?: boolean;
  readonly replies: number;
};

export type BranchClosingFacts = {
  readonly canRemove: boolean;
  readonly canArchive: boolean;
};

export const NO_CLOSING_FACTS: BranchClosingFacts = { canRemove: false, canArchive: false };

type Params = {
  readonly state: PullRequestPresentationState;
  readonly lifecycle: BranchLifecycleStep;
  readonly hasConflicts: boolean;
  readonly comments: BranchCommentFacts;
  readonly checks: BranchCheckFacts;
  readonly push: BranchPushFacts;
  readonly closing?: BranchClosingFacts;
};

export const NO_COMMENT_FACTS: BranchCommentFacts = {
  questionThreadId: null,
  waitingFixes: 0,
  fixable: 0,
  runSuggested: 0,
  isFixRunLive: false,
};

const isCheckAgentLive = ({ chain }: Pick<BranchCheckFacts, 'chain'>): boolean =>
  chain === 'analyzing' || chain === 'fixing';

type OpenParams = Omit<Params, 'state'>;

const OPEN_STEP_ORDER = [
  'pushing',
  'answer',
  'working',
  'apply',
  'retryPush',
  'fixComments',
  'suggestRun',
  'pushCheckFix',
  'bringIn',
  'commit',
  'push',
  'publish',
  'resolve',
  'fixChecks',
] as const;

type OpenStepKey = (typeof OPEN_STEP_ORDER)[number];

type PushParams = Pick<OpenParams, 'push'>;

const hasUncommitted = ({ push }: PushParams): boolean => (push.uncommitted ?? 0) > 0;

const OPEN_STEP_DUE: Readonly<Record<OpenStepKey, (params: OpenParams) => boolean>> = {
  pushing: ({ push }) => push.isInFlight,
  answer: ({ comments }) => comments.questionThreadId !== null,
  working: ({ comments, checks }) => comments.isFixRunLive || isCheckAgentLive(checks),
  apply: ({ comments }) => comments.waitingFixes > 0,
  retryPush: ({ push }) => push.failed > 0,
  fixComments: ({ comments }) => comments.fixable > 0,
  suggestRun: ({ comments }) => comments.runSuggested > 0,
  pushCheckFix: ({ checks }) => checks.isFailing && checks.chain === 'fixed-local',
  bringIn: ({ push }) => push.canBringIn === true,
  commit: ({ push }) => hasUncommitted({ push }),
  push: ({ push }) => push.canPush && push.canBringIn !== true,
  publish: ({ push }) => push.replies > 0,
  resolve: ({ hasConflicts, lifecycle }) => hasConflicts && lifecycle === 'resolve',
  fixChecks: ({ checks }) => checks.isFailing && !checks.isAwaitingRun,
};

const OPEN_STEP_OF: Readonly<Record<OpenStepKey, (params: OpenParams) => BranchStep>> = {
  pushing: () => 'push',
  answer: () => 'answer',
  working: () => 'working',
  apply: () => 'apply',
  retryPush: () => 'retryPush',
  fixComments: () => 'fixComments',
  suggestRun: () => 'suggestRun',
  pushCheckFix: () => 'pushCheckFix',
  bringIn: () => 'bringIn',
  commit: () => 'commit',
  push: () => 'push',
  publish: () => 'publish',
  resolve: () => 'resolve',
  fixChecks: ({ checks }) => (checks.chain === 'proposal' ? 'startCheckFix' : 'fixChecks'),
};

type ListParams = {
  readonly steps: ReadonlyArray<BranchStep>;
};

const dueStepsOf = ({ steps }: ListParams): ReadonlyArray<BranchDueStep> =>
  steps.filter(
    (step, index): step is BranchDueStep => step !== null && steps.indexOf(step) === index,
  );

const openStepsOf = ({
  lifecycle,
  hasConflicts,
  comments,
  checks,
  push,
}: OpenParams): ReadonlyArray<BranchDueStep> => {
  const facts = { lifecycle, hasConflicts, comments, checks, push };
  const due = OPEN_STEP_ORDER.filter((key) => OPEN_STEP_DUE[key](facts));
  return dueStepsOf({ steps: [...due.map((key) => OPEN_STEP_OF[key](facts)), lifecycle] });
};

const startStepsOf = ({
  lifecycle,
  comments,
  checks,
  push,
}: OpenParams): ReadonlyArray<BranchDueStep> =>
  dueStepsOf({
    steps: [
      comments.questionThreadId !== null ? 'answer' : null,
      comments.isFixRunLive || isCheckAgentLive(checks) ? 'working' : null,
      comments.waitingFixes > 0 ? 'apply' : null,
      comments.fixable > 0 ? 'fixComments' : null,
      comments.runSuggested > 0 ? 'suggestRun' : null,
      hasUncommitted({ push }) ? 'commit' : null,
      lifecycle,
    ],
  });

const queuedStepsOf = ({ push }: Pick<OpenParams, 'push'>): ReadonlyArray<BranchDueStep> =>
  dueStepsOf({
    steps: [
      push.isInFlight ? 'push' : null,
      push.failed > 0 ? 'retryPush' : null,
      push.canPush ? 'push' : null,
      push.replies > 0 ? 'publish' : null,
    ],
  });

type MergedParams = {
  readonly closing: BranchClosingFacts;
};

const mergedStepsOf = ({ closing }: MergedParams): ReadonlyArray<BranchDueStep> =>
  dueStepsOf({
    steps: [
      closing.canRemove ? 'removeWorktree' : null,
      closing.canArchive ? 'archiveSession' : null,
    ],
  });

export const branchStepsOf = ({
  state,
  lifecycle,
  hasConflicts,
  comments,
  checks,
  push,
  closing = NO_CLOSING_FACTS,
}: Params): ReadonlyArray<BranchDueStep> => {
  switch (state) {
    case 'none':
      return startStepsOf({ lifecycle, hasConflicts, comments, checks, push });
    case 'merged':
      return mergedStepsOf({ closing });
    case 'queued':
      return queuedStepsOf({ push });
    case 'closed':
      return dueStepsOf({ steps: [lifecycle] });
    case 'draft':
    case 'open':
    case 'approved':
      return openStepsOf({ lifecycle, hasConflicts, comments, checks, push });
    default: {
      const unexpected: never = state;
      return unexpected;
    }
  }
};
