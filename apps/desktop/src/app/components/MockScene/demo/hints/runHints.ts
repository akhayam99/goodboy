import type { AppStore } from '../../../../../store/store';
import type { AutoArtifactLedgerRow } from '@goodboy/db';
import { STORY_CHANGE, STORY_QUESTION } from '../../scenes/story/storyContent';
import { STORY_SESSION_ID } from '../../scenes/story/storySessionId';
import { STORY_ROOT_ID } from '../../scenes/story/storyWorld';
import { always } from './always';
import type { DemoHint } from './demoHintTypes';
import { hasElement } from './hasElement';
import { isAnyControl } from './isAnyControl';

type StateParams = {
  readonly state: AppStore;
};

type PlanParams = StateParams & {
  readonly revision: number;
};

type RoleParams = StateParams & {
  readonly role: string;
};

const CARD = '[data-decision]';
const MAIN = `${CARD} [data-demo-anchor="decision-main"]`;
const ANSWER = '[data-plain-question] [data-answer="1"]';
const SEND = '[data-demo-anchor="composer-send"]:not([disabled])';

const treeOf = ({ state }: StateParams) => state.autoTreeViews[STORY_SESSION_ID]?.[0] ?? null;

const planOf = ({ state }: StateParams): AutoArtifactLedgerRow | null =>
  treeOf({ state })?.artifacts[0] ?? null;

const isLeadIdle = ({ state }: StateParams): boolean =>
  state.agentTurnState[STORY_ROOT_ID]?.kind === 'idle';

const doesPlanWait = ({ state, revision }: PlanParams): boolean => {
  const plan = planOf({ state });
  return (
    plan?.revision === revision &&
    plan.artifact.approvalState === 'needs_approval' &&
    (treeOf({ state })?.sentChange ?? null) === null &&
    isLeadIdle({ state })
  );
};

const draftOf = ({ state }: StateParams): string => state.agentDraft[STORY_ROOT_ID] ?? '';

const hasOpenQuestion = ({ state }: StateParams): boolean =>
  (state.sessionOpenQuestions[STORY_SESSION_ID] ?? []).length > 0;

const hasRole = ({ state, role }: RoleParams): boolean =>
  (treeOf({ state })?.delegations ?? []).some((delegation) => delegation.role === role);

const hasMoved = ({ state }: StateParams): boolean =>
  (treeOf({ state })?.delegations ?? []).some(
    ({ routing }) => Array.isArray(routing['failovers']) && routing['failovers'].length > 0,
  );

export const RUN_HINTS: ReadonlyArray<DemoHint> = [
  {
    id: 'answer',
    instruction: `The Lead has a question. Press **${STORY_QUESTION.recommended}**.`,
    working: [
      { text: 'A Planner writes the plan', when: always },
      { text: 'Read the plan', when: ({ state }) => planOf({ state }) !== null },
      { text: 'Writing a change for you', when: ({ state }) => draftOf({ state }) !== '' },
    ],
    limitMs: 8000,
    beat: 0,
    anchor: ANSWER,
    isEnterPress: true,
    isBlocked: isAnyControl,
    revealWhen: ({ root, state }) =>
      (hasOpenQuestion({ state }) && hasElement({ root, selector: ANSWER })) ||
      planOf({ state }) !== null,
    doneWhen: ({ state }) =>
      (doesPlanWait({ state, revision: 1 }) && draftOf({ state }) === STORY_CHANGE) ||
      (planOf({ state })?.revision ?? 0) > 1,
  },
  {
    id: 'change-plan',
    instruction: 'One test is missing. Press **Send** to ask for it.',
    working: [
      { text: 'Plan 1 waits, the Lead reads you', when: always },
      {
        text: 'The Planner changes the plan',
        when: ({ state }) =>
          planOf({ state })?.artifact.openReviseDelegationId != null ||
          (planOf({ state })?.revision ?? 0) > 1,
      },
    ],
    limitMs: 8000,
    beat: 0,
    anchor: SEND,
    isBlocked: () => true,
    revealWhen: ({ root, state }) =>
      (draftOf({ state }) === STORY_CHANGE && hasElement({ root, selector: SEND })) ||
      (planOf({ state })?.revision ?? 0) > 1,
    doneWhen: ({ state }) =>
      doesPlanWait({ state, revision: 2 }) ||
      planOf({ state })?.artifact.approvalState === 'approved',
  },
  {
    id: 'approve-plan',
    instruction: 'Your test is in plan 2. Press **Approve and build**.',
    working: [
      { text: 'Two agents work side by side', when: always },
      { text: 'One reached its limit, another goes on', when: hasMoved },
      {
        text: 'A Tester runs your test too',
        when: ({ state }) => hasRole({ state, role: 'tester' }),
      },
    ],
    limitMs: 10_000,
    beat: 0,
    anchor: MAIN,
    isEnterPress: true,
    isBlocked: isAnyControl,
    revealWhen: ({ root, state }) =>
      (doesPlanWait({ state, revision: 2 }) && hasElement({ root, selector: MAIN })) ||
      planOf({ state })?.artifact.approvalState === 'approved',
    doneWhen: ({ state }) =>
      (treeOf({ state })?.grantAsks ?? []).length > 0 && isLeadIdle({ state }),
  },
];
