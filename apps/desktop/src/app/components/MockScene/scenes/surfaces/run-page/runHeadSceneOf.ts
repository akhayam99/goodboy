import { AUTO_ROOT_ID, IMPLEMENTER_ID, type AutoSceneData } from '../../u24/autoSceneSeed';
import { runTraceSceneOf } from './runTraceSceneOf';

type Params = {
  readonly scene: AutoSceneData;
};

export const HEAD_BRANCH = 'cascadia/ledger-rounding-fix-for-payments-api';

export const HEAD_MODEL = 'claude-opus-5-5';

export const LONG_HEAD_TITLE =
  'Find why the ledger-core retry posts a second credit in payments-api, prove it with a failing test, fix it once for every caller, and tell the notify-relay team which alerts they can now turn off for good';

type HeadParams = Params & {
  readonly title: string | null;
};

const withHeadFacts = ({ scene, title }: HeadParams): AutoSceneData => ({
  ...scene,
  agents: scene.agents.map((agent) => {
    if (agent.id === AUTO_ROOT_ID) {
      return { ...agent, modelOverride: HEAD_MODEL, ...(title === null ? {} : { name: title }) };
    }
    return agent.id === IMPLEMENTER_ID ? { ...agent, branch: HEAD_BRANCH } : agent;
  }),
});

export const agentHeadSceneOf = ({ scene }: Params): AutoSceneData =>
  withHeadFacts({ scene: runTraceSceneOf({ scene }), title: null });

export const leadHeadSceneOf = ({ scene }: Params): AutoSceneData =>
  withHeadFacts({ scene, title: null });

export const longHeadSceneOf = ({ scene }: Params): AutoSceneData =>
  withHeadFacts({ scene, title: LONG_HEAD_TITLE });
