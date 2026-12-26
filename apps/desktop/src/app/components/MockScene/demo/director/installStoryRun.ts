import type { TurnEvent } from '@goodboy/types';
import { nowIso } from '../../../../../store/slices/project-mounts/nowIso';
import type { AppStore } from '../../../../../store/store';
import { storyProvidersOf } from '../../scenes/story/storyProvidersOf';
import { STORY_SESSION_ID } from '../../scenes/story/storySessionId';
import { STORY_PLAN_ID, STORY_ROOT_ID } from '../../scenes/story/storyWorld';
import { appendTurnEvents } from './appendTurnEvents';
import { APPROVAL_PREFIX } from './approvalPrefix';
import { capCues } from './capCues';
import type { DemoCue, DirectorStore } from './directorTypes';
import { installDemoWorld } from './installDemoWorld';
import { markStoryAsk } from './markStoryAsk';
import { patchAutoView } from './patchAutoView';
import { patchStoryPlan } from './patchStoryPlan';
import { scheduleCues } from './scheduleCues';
import { storyChangePlanCues } from './storyChangePlanCues';
import { storyRunIdOf } from './storyRunIdOf';
import { storyTreeOf } from './storyTreeOf';
import { storyWorkCues } from './storyWorkCues';

type Params = {
  readonly store: DirectorStore;
};

type SayParams = Params & {
  readonly text: string;
};

type PlayParams = Params & {
  readonly cues: ReadonlyArray<DemoCue>;
};

const sayToLead = ({ store, text }: SayParams): void => {
  const at = nowIso({});
  const event: TurnEvent = {
    kind: 'operator_text',
    runId: storyRunIdOf({ label: 'you' }),
    text,
    at,
  };
  appendTurnEvents({ store, agentId: STORY_ROOT_ID, events: [event] });
  markStoryAsk({ store, at });
  store.getState().setAgentDraft(STORY_ROOT_ID, '');
};

const play = ({ store, cues }: PlayParams): void => {
  scheduleCues({ store, cues: capCues({ cues }), now: () => nowIso({}), agentId: STORY_ROOT_ID });
};

export const installStoryRun = ({ store }: Params): void => {
  installDemoWorld({ store });
  const simulatedSend = store.getState().sendTurn;
  const sendTurn = (async (input) => {
    const plan = storyTreeOf({ store })?.artifacts[0];
    if (
      input.sessionId !== STORY_SESSION_ID ||
      input.agentId !== STORY_ROOT_ID ||
      plan?.artifact.approvalState !== 'needs_approval' ||
      (plan.revision > 1 && !input.content.startsWith(APPROVAL_PREFIX))
    ) {
      return simulatedSend(input);
    }
    const { first, next } = storyProvidersOf({ state: store.getState() });
    sayToLead({ store, text: input.content });
    input.onStarted?.();
    if (input.content.startsWith(APPROVAL_PREFIX)) {
      patchStoryPlan({
        store,
        patch: { approvalState: 'approved', approvedRevision: plan.revision },
      });
      play({ store, cues: storyWorkCues({ first, next }) });
      return { blockedOverBudget: false };
    }
    patchAutoView({
      store,
      sessionId: STORY_SESSION_ID,
      patch: ({ view }) => ({
        ...view,
        sentChange: { artifactId: STORY_PLAN_ID, revision: 1, isChange: false },
      }),
    });
    play({ store, cues: storyChangePlanCues({ provider: first }) });
    return { blockedOverBudget: false };
  }) satisfies AppStore['sendTurn'];
  store.setState({ sendTurn });
};
