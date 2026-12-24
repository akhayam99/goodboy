import { AUTO_ROOT_ID, IMPLEMENTER_ID } from '../../u24/autoSceneSeed';
import { RunPageScene } from './RunPageScene';
import { agentHeadSceneOf, leadHeadSceneOf, longHeadSceneOf } from './runHeadSceneOf';

type Props = {
  readonly head: 'lead' | 'agent' | 'long';
  readonly paneWidth: 1200 | 800 | 420;
  readonly theme?: 'dark' | 'light';
};

const EXTEND = {
  lead: leadHeadSceneOf,
  agent: agentHeadSceneOf,
  long: longHeadSceneOf,
} as const satisfies Readonly<Record<Props['head'], typeof leadHeadSceneOf>>;

export const RunHeadScene = ({ head, paneWidth, theme = 'dark' }: Props) => (
  <RunPageScene
    state="working"
    theme={theme}
    extend={EXTEND[head]}
    shownAgentId={head === 'agent' ? IMPLEMENTER_ID : AUTO_ROOT_ID}
    paneWidth={paneWidth}
  />
);
