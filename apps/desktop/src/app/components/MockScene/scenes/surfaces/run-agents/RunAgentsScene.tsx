import type { PullRequestState } from '@goodboy/types';
import { sessionPlace } from '../../../../../../store/slices/navigation/place';
import type { SessionGithubState } from '../../../../../../store/types';
import { AUTO_SESSION, type AutoSceneData } from '../../u24/autoSceneSeed';
import { RunPageScene } from '../run-page/RunPageScene';
import { RUN_AGENTS_DATA, type RunAgentsVariant, type RunSpec } from './runAgentsData';
import {
  runAgentsPatchOf,
  runAgentsQuestionsOf,
  runAgentsSceneOf,
  runAgentsSpansOf,
} from './runAgentsSceneOf';

type Props = {
  readonly variant: RunAgentsVariant;
  readonly theme?: 'dark' | 'light';
  readonly at?: 'agents' | 'activity' | 'overview';
};

type RunParams = {
  readonly run: RunSpec;
};

type ExtendParams = {
  readonly scene: AutoSceneData;
};

const requestOf = ({ run }: RunParams): PullRequestState | null =>
  run.request === null
    ? null
    : {
        number: run.request.number,
        title: run.title,
        url: `https://github.com/harborline/payments-api/pull/${run.request.number}`,
        state: run.request.state,
        isDraft: run.request.state === 'draft',
        mergeable: true,
        checks: null,
        baseBranch: 'main',
        headBranch: 'hl/fix-duplicate-credit',
        reviewDecision: null,
        body: '',
        updatedAt: AUTO_SESSION.updatedAt,
      };

const githubOf = ({ run }: RunParams): SessionGithubState => ({
  pr: requestOf({ run }),
  linkedIssues: [],
  fetchedAt: null,
  failedAt: null,
  loading: false,
  error: null,
  detail: null,
  detailFetchedAt: null,
  detailLoading: false,
  detailError: null,
});

const propsOf = ({ run }: RunParams) => ({
  extend: ({ scene }: ExtendParams) => runAgentsSceneOf({ run, scene }),
  openQuestions: runAgentsQuestionsOf({ run }),
  turnSpans: runAgentsSpansOf({ run }),
  patch: {
    ...runAgentsPatchOf({ run }),
    sessionGithub: { [AUTO_SESSION.id]: githubOf({ run }) },
    sessionNextStepOutcomes: { [AUTO_SESSION.id]: [] },
    sessionLiveWork: { [AUTO_SESSION.id]: [] },
    workEvents: { [AUTO_SESSION.id]: [] },
    loadWorkEvents: async () => undefined,
  },
});

const PROPS = {
  finished: propsOf({ run: RUN_AGENTS_DATA.finished }),
  running: propsOf({ run: RUN_AGENTS_DATA.running }),
  waiting: propsOf({ run: RUN_AGENTS_DATA.waiting }),
  small: propsOf({ run: RUN_AGENTS_DATA.small }),
  forty: propsOf({ run: RUN_AGENTS_DATA.forty }),
} as const satisfies Readonly<Record<RunAgentsVariant, ReturnType<typeof propsOf>>>;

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
