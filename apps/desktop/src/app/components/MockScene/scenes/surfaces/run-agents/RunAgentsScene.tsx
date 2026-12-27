import { sessionPlace } from '../../../../../../store/slices/navigation/place';
import { AUTO_SESSION } from '../../u24/autoSceneSeed';
import { RunPageScene } from '../run-page/RunPageScene';
import { RUN_AGENTS_DATA, type RunAgentsVariant } from './runAgentsData';
import { runAgentsPropsOf } from './runAgentsPropsOf';

type Props = {
  readonly variant: RunAgentsVariant;
  readonly theme?: 'dark' | 'light';
  readonly at?: 'agents' | 'activity' | 'overview';
};

const PROPS = {
  finished: runAgentsPropsOf({ run: RUN_AGENTS_DATA.finished }),
  running: runAgentsPropsOf({ run: RUN_AGENTS_DATA.running }),
  waiting: runAgentsPropsOf({ run: RUN_AGENTS_DATA.waiting }),
  small: runAgentsPropsOf({ run: RUN_AGENTS_DATA.small }),
  forty: runAgentsPropsOf({ run: RUN_AGENTS_DATA.forty }),
} as const satisfies Readonly<Record<RunAgentsVariant, ReturnType<typeof runAgentsPropsOf>>>;

const AGENTS_VIEW = { openKey: null };

const PLACE = {
  activity: sessionPlace({ sessionId: AUTO_SESSION.id, lens: 'activity' }),
  overview: sessionPlace({ sessionId: AUTO_SESSION.id }),
} as const;

export const RunAgentsScene = ({ variant, theme = 'dark', at = 'agents' }: Props) => (
  <RunPageScene
    state={RUN_AGENTS_DATA[variant].isLive ? 'working' : 'done'}
    theme={theme}
    {...(at === 'agents' ? { runView: AGENTS_VIEW } : { place: PLACE[at] })}
    {...PROPS[variant]}
  />
);
