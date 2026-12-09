import { AUTO_ROOT_ID, type AutoSceneData } from '../../u24/autoSceneSeed';

type Params = {
  readonly scene: AutoSceneData;
};

export const LEAD_HEAD_BRANCH = 'cascadia/ledger-rounding-fix-for-payments-api';

export const LEAD_HEAD_MODEL = 'claude-opus-5-5';

export const leadHeadFactsOf = ({ scene }: Params): AutoSceneData => ({
  ...scene,
  agents: scene.agents.map((agent) =>
    agent.id === AUTO_ROOT_ID
      ? { ...agent, branch: LEAD_HEAD_BRANCH, modelOverride: LEAD_HEAD_MODEL }
      : agent,
  ),
});
