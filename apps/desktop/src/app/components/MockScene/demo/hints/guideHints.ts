import type { AppStore } from '../../../../../store/store';
import { APPROVAL_PREFIX } from '../director/approvalPrefix';
import { IMPLEMENTER_ID } from '../../scenes/u24/autoSceneSeed';
import { STORY_ROOT_ID, STORY_SESSION_ID } from '../../scenes/story/storyWorld';
import { always } from './always';
import type { BlockParams, DemoHint } from './demoHintTypes';
import { hasElement } from './hasElement';
import { isOtherControl } from './isOtherControl';
import { reviewPlanAnchorOf } from './reviewPlanAnchorOf';

type StateParams = {
  readonly state: AppStore;
};

type RootParams = {
  readonly root: Document;
};

type OwnParams = {
  readonly root: Document;
  readonly own: string;
};

const PLAN_OPEN = 'button[data-testid="plan-row-open"]';
const SEND = '[data-testid="plan-bar-send"]';
const APPROVE = '[data-testid="auto-plan-toolbar"] button[data-variant="primary"]';

const commentsOf = ({ state }: StateParams) => state.artifactComments[STORY_SESSION_ID] ?? [];

const addressedOf = ({ state }: StateParams): number =>
  commentsOf({ state }).filter((comment) => comment.status === 'addressed').length;

const draftsOf = ({ state }: StateParams): number =>
  commentsOf({ state }).filter((comment) => comment.status === 'draft').length;

const approvalsOf = ({ state }: StateParams): number =>
  (state.transcripts[STORY_ROOT_ID] ?? []).filter(
    (event) => event.kind === 'user_text' && event.text.startsWith(APPROVAL_PREFIX),
  ).length;

const isPlanOpen = ({ state }: StateParams): boolean => state.drawer?.kind === 'artifact-document';

const hasCoordinated = ({ state }: StateParams): boolean => {
  const delegations = (state.autoTreeViews[STORY_SESSION_ID] ?? []).flatMap(
    (view) => view.delegations,
  );
  return (
    approvalsOf({ state }) > 0 &&
    state.agentTurnState[STORY_ROOT_ID]?.kind === 'idle' &&
    delegations.some(
      (delegation) => delegation.childAgentId === IMPLEMENTER_ID && delegation.state === 'settled',
    )
  );
};

const reopenOf = ({ root }: RootParams): string | null =>
  hasElement({ root, selector: PLAN_OPEN }) ? PLAN_OPEN : reviewPlanAnchorOf({ root });

const anchorOrRecovery = ({ root, own }: OwnParams): string | null =>
  hasElement({ root, selector: own }) ? own : reopenOf({ root });

const PLAN_RECOVERY = {
  instruction:
    "Press the plan's title, or **Review plan** in **Needs you**, to open it again and go on.",
} as const satisfies DemoHint['recovery'];

const isOtherThanPlanRow = ({ target }: BlockParams): boolean =>
  target.closest(PLAN_OPEN) === null && isOtherControl({ target });

export const GUIDE_HINTS: ReadonlyArray<DemoHint> = [
  {
    id: 'plan-open',
    instruction: 'Press **Review plan** in **Needs you** to read what it will change.',
    limitMs: 8000,
    beat: 0,
    isBlocked: isOtherControl,
    anchor: ({ root }) => reviewPlanAnchorOf({ root }),
    revealWhen: ({ root, state }) =>
      reviewPlanAnchorOf({ root }) !== null || isPlanOpen({ state }) || addressedOf({ state }) > 0,
    doneWhen: ({ state }) => isPlanOpen({ state }) || addressedOf({ state }) > 0,
  },
  {
    id: 'plan-send',
    instruction: 'Press **Send to planner** to send the comment on the test line to Codex.',
    working: [{ text: 'Codex is revising the plan', when: always }],
    limitMs: 8000,
    beat: 0,
    isBlocked: isOtherThanPlanRow,
    press: SEND,
    anchor: SEND,
    recoveryAnchor: ({ root, state }) => (draftsOf({ state }) > 0 ? reopenOf({ root }) : null),
    recovery: PLAN_RECOVERY,
    revealWhen: ({ root, state }) =>
      hasElement({ root, selector: SEND }) ||
      (draftsOf({ state }) > 0 && reopenOf({ root }) !== null) ||
      addressedOf({ state }) > 0,
    doneWhen: ({ state }) => addressedOf({ state }) > 0,
  },
  {
    id: 'plan-approve',
    instruction: 'Press **Approve and build** to run the plan you have reviewed.',
    working: [{ text: 'Two agents build the plan', when: always }],
    limitMs: 8000,
    beat: 0,
    isBlocked: isOtherThanPlanRow,
    press: APPROVE,
    anchor: APPROVE,
    recoveryAnchor: ({ root, state }) => (approvalsOf({ state }) === 0 ? reopenOf({ root }) : null),
    recovery: PLAN_RECOVERY,
    revealWhen: ({ root, state }) =>
      approvalsOf({ state }) > 0 ||
      (addressedOf({ state }) > 0 && anchorOrRecovery({ root, own: APPROVE }) !== null),
    doneWhen: hasCoordinated,
  },
];
